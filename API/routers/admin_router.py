"""Admin-only endpoints: master data, students, teachers, fees, exams, reports."""

import secrets
from datetime import date, datetime, timedelta
from typing import Callable

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import case, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models
import schemas
from auth import hash_password, require_admin
from database import get_db
from helpers import (
    attendance_bulk,
    attendance_summary,
    class_counts,
    class_ranks,
    commit_or_409,
    current_year,
    exam_results_bulk,
    fees_bulk,
    get_or_404,
    num,
    ser_announcement,
    ser_class,
    ser_exam,
    ser_payment,
    ser_student,
    ser_teacher,
    ser_timetable,
    student_fees,
    teacher_name,
)

router = APIRouter(prefix="/api/admin", tags=["Admin"], dependencies=[Depends(require_admin)])


# ============================================================ generic CRUD
def register_crud(
    path: str,
    model,
    schema,
    serialize: Callable,
    order_by,
    label: str,
    filters: tuple[str, ...] = (),
    before_save: Callable | None = None,
    extra_fields: Callable | None = None,
):
    """Adds list / create / update / delete endpoints for a simple table.

    filters: query-string names that filter the list (e.g. ?class_id=3).
    before_save(db, obj): hook to enforce rules before committing.
    extra_fields(user): values set on create that are not in the schema.
    """

    def list_items(request: Request, db: Session = Depends(get_db)):
        q = db.query(model)
        for name in filters:
            value = request.query_params.get(name)
            if value not in (None, ""):
                q = q.filter(getattr(model, name) == int(value))
        return [serialize(o) for o in q.order_by(*order_by).all()]

    def create_item(
        data: schema, db: Session = Depends(get_db), user: models.User = Depends(require_admin)
    ):
        obj = model(**data.model_dump(), **(extra_fields(user) if extra_fields else {}))
        db.add(obj)
        if before_save:
            before_save(db, obj)
        commit_or_409(db, f"Could not save {label.lower()}")
        db.refresh(obj)
        return serialize(obj)

    def update_item(item_id: int, data: schema, db: Session = Depends(get_db)):
        obj = get_or_404(db, model, item_id, label)
        for key, value in data.model_dump().items():
            setattr(obj, key, value)
        if before_save:
            before_save(db, obj)
        commit_or_409(db, f"Could not save {label.lower()}")
        db.refresh(obj)
        return serialize(obj)

    def delete_item(item_id: int, db: Session = Depends(get_db)):
        obj = get_or_404(db, model, item_id, label)
        db.delete(obj)
        commit_or_409(db)
        return {"ok": True}

    tag = [label + "s"]
    router.add_api_route(path, list_items, methods=["GET"], tags=tag)
    router.add_api_route(path, create_item, methods=["POST"], status_code=201, tags=tag)
    router.add_api_route(path + "/{item_id}", update_item, methods=["PUT"], tags=tag)
    router.add_api_route(path + "/{item_id}", delete_item, methods=["DELETE"], tags=tag)


def _plain(obj) -> dict:
    return {c.name: getattr(obj, c.name) for c in obj.__table__.columns}


def _only_one_current_year(db: Session, year: models.AcademicYear):
    if year.is_current:
        db.flush()
        db.query(models.AcademicYear).filter(models.AcademicYear.id != year.id).update(
            {models.AcademicYear.is_current: False}
        )


def _class_subject_out(cs: models.ClassSubject) -> dict:
    return {
        **_plain(cs),
        "class_label": f"{cs.school_class.name} - {cs.school_class.section}",
        "subject_name": cs.subject.name,
        "subject_code": cs.subject.code,
        "teacher_name": teacher_name(cs.teacher),
    }


def _fee_structure_out(fs: models.FeeStructure) -> dict:
    return {
        **_plain(fs),
        "amount": num(fs.amount),
        "academic_year": fs.academic_year.name,
        "class_label": f"{fs.school_class.name} - {fs.school_class.section}",
    }


register_crud(
    "/academic-years", models.AcademicYear, schemas.AcademicYearIn, _plain,
    (models.AcademicYear.start_date.desc(),), "Academic Year",
    before_save=_only_one_current_year,
)
register_crud(
    "/classes", models.SchoolClass, schemas.ClassIn, lambda c: ser_class(c),
    (models.SchoolClass.name, models.SchoolClass.section), "Class",
)
register_crud(
    "/subjects", models.Subject, schemas.SubjectIn, _plain, (models.Subject.name,), "Subject",
)
register_crud(
    "/class-subjects", models.ClassSubject, schemas.ClassSubjectIn, _class_subject_out,
    (models.ClassSubject.class_id, models.ClassSubject.subject_id), "Subject Allocation",
    filters=("class_id", "teacher_id"),
)
register_crud(
    "/timetable", models.TimetableEntry, schemas.TimetableIn, ser_timetable,
    (models.TimetableEntry.day_of_week, models.TimetableEntry.period), "Timetable Entry",
    filters=("class_id", "teacher_id"),
)
register_crud(
    "/fee-structures", models.FeeStructure, schemas.FeeStructureIn, _fee_structure_out,
    (models.FeeStructure.due_date,), "Fee Structure",
    filters=("class_id", "academic_year_id"),
)
register_crud(
    "/exams", models.Exam, schemas.ExamIn, ser_exam,
    (models.Exam.start_date.desc(),), "Exam",
    filters=("class_id", "academic_year_id"),
)
register_crud(
    "/announcements", models.Announcement, schemas.AnnouncementIn, ser_announcement,
    (models.Announcement.created_at.desc(),), "Announcement",
    extra_fields=lambda user: {"created_by": user.id},
)


# ================================================================ classes
@router.get("/classes-detailed", tags=["Classes"])
def classes_with_counts(db: Session = Depends(get_db)):
    classes = db.query(models.SchoolClass).order_by(models.SchoolClass.name, models.SchoolClass.section)
    counts = class_counts(db)
    return [ser_class(c, counts) for c in classes]


# =============================================================== people
def _upsert_login(db: Session, user: models.User | None, data, role: str, default_username: str):
    """Create or update the SMSUsers row behind a student/teacher."""
    username = data.username or default_username
    clash = db.query(models.User).filter(models.User.username == username)
    if user is not None:
        clash = clash.filter(models.User.id != user.id)
    if clash.first():
        raise HTTPException(status_code=409, detail=f"Username '{username}' is already taken")

    if user is None:
        if not data.password:
            raise HTTPException(status_code=400, detail="Password is required for a new login")
        user = models.User(role=role)
        db.add(user)
    user.username = username
    user.full_name = data.full_name
    user.is_active = data.is_active
    if data.password:
        user.hashed_password = hash_password(data.password)
    db.flush()
    return user


STUDENT_FIELDS = (
    "admission_no", "class_id", "roll_no", "dob", "gender", "blood_group", "email", "phone",
    "address", "guardian_name", "guardian_relation", "guardian_phone", "admission_date",
)
TEACHER_FIELDS = (
    "employee_no", "email", "phone", "gender", "qualification", "joining_date", "address",
)


@router.get("/students", tags=["Students"])
def list_students(class_id: int | None = None, search: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Student).join(models.User)
    if class_id:
        q = q.filter(models.Student.class_id == class_id)
    if search:
        like = f"%{search}%"
        q = q.filter(models.User.full_name.ilike(like) | models.Student.admission_no.ilike(like))
    return [ser_student(s) for s in q.order_by(models.Student.class_id, models.Student.roll_no).all()]


@router.get("/students/{student_id}", tags=["Students"])
def get_student(student_id: int, db: Session = Depends(get_db)):
    s = get_or_404(db, models.Student, student_id, "Student")
    return {**ser_student(s), "fees": student_fees(db, s), "attendance": attendance_summary(db, s.id)}


@router.post("/students", status_code=201, tags=["Students"])
def create_student(data: schemas.StudentIn, db: Session = Depends(get_db)):
    if db.query(models.Student).filter(models.Student.admission_no == data.admission_no).first():
        raise HTTPException(status_code=409, detail="Admission number already exists")
    user = _upsert_login(db, None, data, "student", data.admission_no)
    student = models.Student(user_id=user.id, **{f: getattr(data, f) for f in STUDENT_FIELDS})
    db.add(student)
    commit_or_409(db, "Could not save student")
    db.refresh(student)
    return ser_student(student)


@router.put("/students/{student_id}", tags=["Students"])
def update_student(student_id: int, data: schemas.StudentIn, db: Session = Depends(get_db)):
    student = get_or_404(db, models.Student, student_id, "Student")
    dup = db.query(models.Student).filter(
        models.Student.admission_no == data.admission_no, models.Student.id != student_id
    )
    if dup.first():
        raise HTTPException(status_code=409, detail="Admission number already exists")
    _upsert_login(db, student.user, data, "student", data.admission_no)
    for f in STUDENT_FIELDS:
        setattr(student, f, getattr(data, f))
    commit_or_409(db, "Could not save student")
    db.refresh(student)
    return ser_student(student)


@router.delete("/students/{student_id}", tags=["Students"])
def delete_student(student_id: int, db: Session = Depends(get_db)):
    student = get_or_404(db, models.Student, student_id, "Student")
    if db.query(models.FeePayment).filter(models.FeePayment.student_id == student_id).first():
        raise HTTPException(
            status_code=409,
            detail="This student has fee payments on record. Mark the student inactive instead of deleting.",
        )
    db.query(models.Attendance).filter(models.Attendance.student_id == student_id).delete()
    db.query(models.Mark).filter(models.Mark.student_id == student_id).delete()
    user = student.user
    db.delete(student)
    db.flush()
    db.delete(user)
    commit_or_409(db)
    return {"ok": True}


@router.get("/teachers", tags=["Teachers"])
def list_teachers(db: Session = Depends(get_db)):
    teachers = db.query(models.Teacher).join(models.User).order_by(models.User.full_name).all()
    return [ser_teacher(t) for t in teachers]


@router.post("/teachers", status_code=201, tags=["Teachers"])
def create_teacher(data: schemas.TeacherIn, db: Session = Depends(get_db)):
    if db.query(models.Teacher).filter(models.Teacher.employee_no == data.employee_no).first():
        raise HTTPException(status_code=409, detail="Employee number already exists")
    user = _upsert_login(db, None, data, "teacher", data.employee_no)
    teacher = models.Teacher(user_id=user.id, **{f: getattr(data, f) for f in TEACHER_FIELDS})
    db.add(teacher)
    commit_or_409(db, "Could not save teacher")
    db.refresh(teacher)
    return ser_teacher(teacher)


@router.put("/teachers/{teacher_id}", tags=["Teachers"])
def update_teacher(teacher_id: int, data: schemas.TeacherIn, db: Session = Depends(get_db)):
    teacher = get_or_404(db, models.Teacher, teacher_id, "Teacher")
    dup = db.query(models.Teacher).filter(
        models.Teacher.employee_no == data.employee_no, models.Teacher.id != teacher_id
    )
    if dup.first():
        raise HTTPException(status_code=409, detail="Employee number already exists")
    _upsert_login(db, teacher.user, data, "teacher", data.employee_no)
    for f in TEACHER_FIELDS:
        setattr(teacher, f, getattr(data, f))
    commit_or_409(db, "Could not save teacher")
    db.refresh(teacher)
    return ser_teacher(teacher)


@router.delete("/teachers/{teacher_id}", tags=["Teachers"])
def delete_teacher(teacher_id: int, db: Session = Depends(get_db)):
    """Removes the teacher profile and unassigns them everywhere.

    The login is deleted too, unless the teacher authored records (attendance,
    marks, materials...) — then the login is kept but deactivated for history.
    """
    teacher = get_or_404(db, models.Teacher, teacher_id, "Teacher")
    user, user_id = teacher.user, teacher.user_id
    db.query(models.SchoolClass).filter(models.SchoolClass.class_teacher_id == teacher_id).update(
        {models.SchoolClass.class_teacher_id: None}
    )
    db.query(models.ClassSubject).filter(models.ClassSubject.teacher_id == teacher_id).update(
        {models.ClassSubject.teacher_id: None}
    )
    db.query(models.TimetableEntry).filter(models.TimetableEntry.teacher_id == teacher_id).update(
        {models.TimetableEntry.teacher_id: None}
    )
    db.delete(teacher)
    db.flush()
    try:
        with db.begin_nested():
            db.delete(user)
    except IntegrityError:
        db.get(models.User, user_id).is_active = False
    commit_or_409(db)
    return {"ok": True}


# ================================================================== fees
@router.get("/payments", tags=["Fees"])
def list_payments(
    class_id: int | None = None,
    student_id: int | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(models.FeePayment).join(models.Student)
    if class_id:
        q = q.filter(models.Student.class_id == class_id)
    if student_id:
        q = q.filter(models.FeePayment.student_id == student_id)
    if from_date:
        q = q.filter(models.FeePayment.paid_at >= datetime.combine(from_date, datetime.min.time()))
    if to_date:
        q = q.filter(models.FeePayment.paid_at < datetime.combine(to_date + timedelta(days=1), datetime.min.time()))
    return [ser_payment(p) for p in q.order_by(models.FeePayment.paid_at.desc()).all()]


@router.post("/payments", status_code=201, tags=["Fees"])
def record_payment(
    data: schemas.PaymentRecordIn,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_admin),
):
    student = get_or_404(db, models.Student, data.student_id, "Student")
    fee = next((f for f in student_fees(db, student) if f["fee_structure_id"] == data.fee_structure_id), None)
    if fee is None:
        raise HTTPException(status_code=400, detail="This fee does not apply to the student's class")
    if data.amount > fee["balance"] + 0.001:
        raise HTTPException(status_code=400, detail=f"Amount exceeds the balance due ({fee['balance']:.2f})")
    payment = models.FeePayment(
        student_id=student.id,
        fee_structure_id=data.fee_structure_id,
        amount=data.amount,
        method=data.method,
        reference=data.reference or f"OFF-{datetime.now():%Y%m%d}-{secrets.token_hex(3).upper()}",
        recorded_by=admin.id,
    )
    db.add(payment)
    commit_or_409(db, "Could not record payment (reference may be in use)")
    db.refresh(payment)
    return ser_payment(payment)


@router.get("/fees/dues", tags=["Fees"])
def fee_dues(class_id: int | None = None, db: Session = Depends(get_db)):
    """Per-student fee totals: amount, paid, balance."""
    q = db.query(models.Student).join(models.User)
    if class_id:
        q = q.filter(models.Student.class_id == class_id)
    students = q.order_by(models.Student.class_id, models.Student.roll_no).all()
    all_fees = fees_bulk(db, students)
    rows = []
    for s in students:
        fees = all_fees[s.id]
        rows.append(
            {
                "student_id": s.id,
                "full_name": s.user.full_name,
                "admission_no": s.admission_no,
                "class_label": f"{s.school_class.name} - {s.school_class.section}" if s.school_class else None,
                "total": sum(f["amount"] for f in fees),
                "paid": sum(f["paid"] for f in fees),
                "balance": sum(f["balance"] for f in fees),
                "overdue": sum(f["balance"] for f in fees if f["status"] == "Overdue"),
            }
        )
    return rows


# ================================================================= exams
@router.get("/exams/{exam_id}/results", tags=["Exams"])
def exam_results(exam_id: int, db: Session = Depends(get_db)):
    exam = get_or_404(db, models.Exam, exam_id, "Exam")
    ranks = class_ranks(db, exam)
    students = (
        db.query(models.Student)
        .filter(models.Student.class_id == exam.class_id)
        .order_by(models.Student.roll_no)
        .all()
    )
    results = exam_results_bulk(db, exam, [s.id for s in students])
    rows = []
    for s in students:
        r = results[s.id]
        rows.append(
            {
                "student_id": s.id,
                "full_name": s.user.full_name,
                "roll_no": s.roll_no,
                "subjects": r["subjects"],
                "total_obtained": r["total_obtained"],
                "total_max": r["total_max"],
                "percentage": r["percentage"],
                "grade": r["grade"],
                "result": r["result"],
                "rank": ranks.get(s.id),
            }
        )
    return {"exam": ser_exam(exam), "rows": rows}


@router.post("/exams/{exam_id}/publish", tags=["Exams"])
def set_published(exam_id: int, published: bool = True, db: Session = Depends(get_db)):
    exam = get_or_404(db, models.Exam, exam_id, "Exam")
    exam.is_published = published
    db.commit()
    return ser_exam(exam)


# ============================================================ attendance
@router.get("/attendance", tags=["Attendance"])
def attendance_report(class_id: int, day: date | None = None, db: Session = Depends(get_db)):
    """Daily attendance for a class, plus each student's overall percentage."""
    day = day or date.today()
    students = (
        db.query(models.Student).filter(models.Student.class_id == class_id).order_by(models.Student.roll_no).all()
    )
    marks = {
        a.student_id: a
        for a in db.query(models.Attendance).filter(
            models.Attendance.class_id == class_id, models.Attendance.date == day
        )
    }
    overall = attendance_bulk(db, [s.id for s in students])
    rows = []
    for s in students:
        a = marks.get(s.id)
        rows.append(
            {
                "student_id": s.id,
                "full_name": s.user.full_name,
                "roll_no": s.roll_no,
                "status": a.status if a else None,
                "remarks": a.remarks if a else None,
                "overall": overall[s.id]["percentage"],
            }
        )
    return {"date": day, "rows": rows}


# ============================================================= dashboard
@router.get("/dashboard", tags=["Dashboard"])
def dashboard(db: Session = Depends(get_db)):
    today = date.today()
    month_start = today.replace(day=1)
    year = current_year(db)

    counts = class_counts(db)
    classes = db.query(models.SchoolClass).order_by(models.SchoolClass.name, models.SchoolClass.section).all()
    total_students = sum(counts.values())
    total_teachers = db.query(func.count(models.Teacher.id)).scalar()
    total_classes = len(classes)

    month_start_dt = datetime.combine(month_start, datetime.min.time())
    collected_total, collected_month = (
        num(v) or 0.0
        for v in db.query(
            func.coalesce(func.sum(models.FeePayment.amount), 0),
            func.coalesce(
                func.sum(case((models.FeePayment.paid_at >= month_start_dt, models.FeePayment.amount), else_=0)), 0
            ),
        ).one()
    )

    # Expected = each fee structure x number of students in that class
    expected = sum(
        num(amount) * counts.get(class_id, 0)
        for class_id, amount in db.query(models.FeeStructure.class_id, models.FeeStructure.amount)
    )
    outstanding = max(expected - (collected_total or 0), 0)

    today_counts = dict(
        db.query(models.Attendance.status, func.count(models.Attendance.id))
        .filter(models.Attendance.date == today)
        .group_by(models.Attendance.status)
        .all()
    )
    marked = sum(today_counts.values())
    attended = today_counts.get("Present", 0) + today_counts.get("Late", 0)

    upcoming = (
        db.query(models.Exam).filter(models.Exam.end_date >= today).order_by(models.Exam.start_date).limit(5).all()
    )
    recent_payments = db.query(models.FeePayment).order_by(models.FeePayment.paid_at.desc()).limit(6).all()
    announcements = db.query(models.Announcement).order_by(models.Announcement.created_at.desc()).limit(4).all()

    return {
        "academic_year": year.name if year else None,
        "stats": {
            "students": total_students,
            "teachers": total_teachers,
            "classes": total_classes,
            "collected_month": collected_month,
            "collected_total": collected_total,
            "outstanding": outstanding,
            "attendance_today": round(attended / marked * 100, 1) if marked else None,
            "attendance_marked": marked,
        },
        "today_attendance": {
            "present": today_counts.get("Present", 0),
            "absent": today_counts.get("Absent", 0),
            "late": today_counts.get("Late", 0),
            "leave": today_counts.get("Leave", 0),
            "not_marked": max(total_students - marked, 0),
        },
        "class_strength": [ser_class(c, counts) for c in classes],
        "upcoming_exams": [ser_exam(e) for e in upcoming],
        "recent_payments": [ser_payment(p) for p in recent_payments],
        "announcements": [ser_announcement(a) for a in announcements],
    }
