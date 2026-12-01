"""Shared helpers: lookups, serializers, grade and fee calculations."""

from datetime import date
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import models

DAY_NAMES = {1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday"}


# ---------------------------------------------------------------- db utils
def get_or_404(db: Session, model, obj_id: int, label: str | None = None):
    obj = db.get(model, obj_id)
    if obj is None:
        raise HTTPException(status_code=404, detail=f"{label or model.__name__} not found")
    return obj


def commit_or_409(db: Session, message: str = "This record conflicts with existing data"):
    """Commit, turning unique/foreign-key violations into a readable 409 error."""
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        text = str(exc.orig).lower()
        if "unique" in text or "duplicate" in text:
            raise HTTPException(status_code=409, detail=f"{message}: a duplicate value already exists")
        if "reference" in text or "foreign key" in text:
            raise HTTPException(status_code=409, detail="This record is in use by other data and cannot be removed")
        raise HTTPException(status_code=409, detail=message)


def current_year(db: Session) -> models.AcademicYear | None:
    year = db.query(models.AcademicYear).filter(models.AcademicYear.is_current == True).first()
    if year is None:
        year = db.query(models.AcademicYear).order_by(models.AcademicYear.start_date.desc()).first()
    return year


def num(value) -> float | None:
    if value is None:
        return None
    return float(value) if isinstance(value, Decimal) else value


# ------------------------------------------------------------- serializers
def class_label(c: models.SchoolClass | None) -> str | None:
    return f"{c.name} - {c.section}" if c else None


def teacher_name(t: models.Teacher | None) -> str | None:
    return t.user.full_name if t and t.user else None


def class_counts(db: Session) -> dict[int, int]:
    """class_id -> number of students, in one query."""
    return dict(
        db.query(models.Student.class_id, func.count(models.Student.id))
        .group_by(models.Student.class_id)
        .all()
    )


def ser_class(c: models.SchoolClass, counts: dict[int, int] | None = None) -> dict:
    data = {
        "id": c.id,
        "name": c.name,
        "section": c.section,
        "label": class_label(c),
        "room": c.room,
        "class_teacher_id": c.class_teacher_id,
        "class_teacher_name": teacher_name(c.class_teacher),
    }
    if counts is not None:
        data["student_count"] = counts.get(c.id, 0)
    return data


def ser_student(s: models.Student) -> dict:
    return {
        "id": s.id,
        "user_id": s.user_id,
        "full_name": s.user.full_name,
        "username": s.user.username,
        "is_active": s.user.is_active,
        "admission_no": s.admission_no,
        "class_id": s.class_id,
        "class_label": class_label(s.school_class),
        "roll_no": s.roll_no,
        "dob": s.dob,
        "gender": s.gender,
        "blood_group": s.blood_group,
        "email": s.email,
        "phone": s.phone,
        "address": s.address,
        "guardian_name": s.guardian_name,
        "guardian_relation": s.guardian_relation,
        "guardian_phone": s.guardian_phone,
        "admission_date": s.admission_date,
    }


def ser_teacher(t: models.Teacher) -> dict:
    return {
        "id": t.id,
        "user_id": t.user_id,
        "full_name": t.user.full_name,
        "username": t.user.username,
        "is_active": t.user.is_active,
        "employee_no": t.employee_no,
        "email": t.email,
        "phone": t.phone,
        "gender": t.gender,
        "qualification": t.qualification,
        "joining_date": t.joining_date,
        "address": t.address,
    }


def ser_timetable(e: models.TimetableEntry) -> dict:
    return {
        "id": e.id,
        "class_id": e.class_id,
        "class_label": class_label(e.school_class),
        "day_of_week": e.day_of_week,
        "day_name": DAY_NAMES.get(e.day_of_week),
        "period": e.period,
        "start_time": e.start_time,
        "end_time": e.end_time,
        "subject_id": e.subject_id,
        "subject_name": e.subject.name if e.subject else None,
        "teacher_id": e.teacher_id,
        "teacher_name": teacher_name(e.teacher),
    }


def ser_material(m: models.StudyMaterial) -> dict:
    return {
        "id": m.id,
        "class_id": m.class_id,
        "class_label": class_label(m.school_class),
        "subject_id": m.subject_id,
        "subject_name": m.subject.name if m.subject else None,
        "title": m.title,
        "description": m.description,
        "file_name": m.file_name,
        "has_file": bool(m.stored_name),
        "link_url": m.link_url,
        "uploaded_by": m.uploader.full_name if m.uploader else None,
        "created_at": m.created_at,
    }


def ser_assignment(a: models.Assignment) -> dict:
    return {
        "id": a.id,
        "class_id": a.class_id,
        "class_label": class_label(a.school_class),
        "subject_id": a.subject_id,
        "subject_name": a.subject.name if a.subject else None,
        "title": a.title,
        "description": a.description,
        "due_date": a.due_date,
        "created_by": a.creator.full_name if a.creator else None,
        "created_at": a.created_at,
    }


def ser_announcement(a: models.Announcement) -> dict:
    return {
        "id": a.id,
        "title": a.title,
        "body": a.body,
        "audience": a.audience,
        "created_by": a.creator.full_name if a.creator else None,
        "created_at": a.created_at,
    }


def ser_exam(e: models.Exam) -> dict:
    return {
        "id": e.id,
        "academic_year_id": e.academic_year_id,
        "academic_year": e.academic_year.name if e.academic_year else None,
        "class_id": e.class_id,
        "class_label": class_label(e.school_class),
        "name": e.name,
        "start_date": e.start_date,
        "end_date": e.end_date,
        "max_marks": e.max_marks,
        "pass_marks": e.pass_marks,
        "is_published": e.is_published,
    }


def ser_payment(p: models.FeePayment) -> dict:
    return {
        "id": p.id,
        "student_id": p.student_id,
        "student_name": p.student.user.full_name if p.student else None,
        "admission_no": p.student.admission_no if p.student else None,
        "class_label": class_label(p.student.school_class) if p.student else None,
        "fee_structure_id": p.fee_structure_id,
        "fee_type": p.fee_structure.fee_type if p.fee_structure else None,
        "amount": num(p.amount),
        "method": p.method,
        "reference": p.reference,
        "paid_at": p.paid_at,
    }


# ------------------------------------------------------------------ grades
def grade_for(percentage: float | None) -> str:
    if percentage is None:
        return "-"
    for limit, grade in ((90, "A+"), (80, "A"), (70, "B+"), (60, "B"), (50, "C"), (40, "D")):
        if percentage >= limit:
            return grade
    return "E"


def _class_subjects(db: Session, class_id: int) -> list[models.ClassSubject]:
    rows = db.query(models.ClassSubject).filter(models.ClassSubject.class_id == class_id).all()
    return sorted(rows, key=lambda cs: cs.subject.name)


def _build_result(exam: models.Exam, class_subjects, marks: dict) -> dict:
    """marks: subject_id -> Mark for one student."""
    subjects, total, entered, passed_all = [], 0.0, 0, True
    for cs in class_subjects:
        m = marks.get(cs.subject_id)
        obtained = num(m.marks_obtained) if m else None
        absent = bool(m and m.is_absent)
        if obtained is not None and not absent:
            total += obtained
        if m is not None:
            entered += 1
        passed = (not absent) and obtained is not None and obtained >= exam.pass_marks
        if m is not None and not passed:
            passed_all = False
        pct = (obtained / exam.max_marks * 100) if obtained is not None and not absent else None
        subjects.append(
            {
                "subject_id": cs.subject_id,
                "subject_name": cs.subject.name,
                "subject_code": cs.subject.code,
                "max_marks": exam.max_marks,
                "pass_marks": exam.pass_marks,
                "marks_obtained": obtained,
                "is_absent": absent,
                "grade": "AB" if absent else grade_for(pct),
                "passed": passed if m is not None else None,
                "remarks": m.remarks if m else None,
            }
        )
    max_total = exam.max_marks * len(class_subjects)
    percentage = round(total / max_total * 100, 2) if max_total and entered else None
    complete = entered == len(class_subjects) and entered > 0
    return {
        "exam": ser_exam(exam),
        "subjects": subjects,
        "total_obtained": total if entered else None,
        "total_max": max_total,
        "percentage": percentage,
        "grade": grade_for(percentage) if complete else "-",
        "result": ("Pass" if passed_all else "Fail") if complete else "Pending",
    }


def exam_result(db: Session, exam: models.Exam, student_id: int) -> dict:
    """Subject-wise marks plus totals for one student in one exam (2 queries)."""
    marks = {
        m.subject_id: m
        for m in db.query(models.Mark).filter(models.Mark.exam_id == exam.id, models.Mark.student_id == student_id)
    }
    return _build_result(exam, _class_subjects(db, exam.class_id), marks)


def exam_results_bulk(db: Session, exam: models.Exam, student_ids: list[int]) -> dict[int, dict]:
    """student_id -> result for the given students in one exam (2 queries)."""
    by_student: dict[int, dict] = {sid: {} for sid in student_ids}
    for m in db.query(models.Mark).filter(models.Mark.exam_id == exam.id):
        if m.student_id in by_student:
            by_student[m.student_id][m.subject_id] = m
    class_subjects = _class_subjects(db, exam.class_id)
    return {sid: _build_result(exam, class_subjects, marks) for sid, marks in by_student.items()}


def results_for_student(db: Session, exams: list[models.Exam], student_id: int) -> dict[int, dict]:
    """exam_id -> result for one student across several exams of the same class (2 queries)."""
    if not exams:
        return {}
    marks: dict[int, dict] = {}
    for m in db.query(models.Mark).filter(
        models.Mark.student_id == student_id, models.Mark.exam_id.in_([e.id for e in exams])
    ):
        marks.setdefault(m.exam_id, {})[m.subject_id] = m
    class_subjects = _class_subjects(db, exams[0].class_id)
    return {e.id: _build_result(e, class_subjects, marks.get(e.id, {})) for e in exams}


def ranks_for_exams(db: Session, exam_ids: list[int]) -> dict[int, dict[int, int]]:
    """exam_id -> {student_id -> rank by total marks}, in one query."""
    if not exam_ids:
        return {}
    rows = (
        db.query(models.Mark.exam_id, models.Mark.student_id, func.sum(models.Mark.marks_obtained))
        .filter(models.Mark.exam_id.in_(exam_ids))
        .group_by(models.Mark.exam_id, models.Mark.student_id)
        .all()
    )
    per_exam: dict[int, list] = {}
    for exam_id, student_id, total in rows:
        per_exam.setdefault(exam_id, []).append((student_id, num(total) or 0))
    result = {}
    for exam_id, items in per_exam.items():
        items.sort(key=lambda r: r[1], reverse=True)
        ranks, last_total, last_rank = {}, None, 0
        for idx, (student_id, total) in enumerate(items, start=1):
            if total != last_total:
                last_rank, last_total = idx, total
            ranks[student_id] = last_rank
        result[exam_id] = ranks
    return result


def class_ranks(db: Session, exam: models.Exam) -> dict[int, int]:
    """student_id -> rank in class for an exam (by total marks)."""
    return ranks_for_exams(db, [exam.id]).get(exam.id, {})


# -------------------------------------------------------------------- fees
def _fee_rows(structures, paid_by_structure: dict, today: date) -> list[dict]:
    result = []
    for fs in structures:
        amount = num(fs.amount)
        paid = num(paid_by_structure.get(fs.id)) or 0.0
        balance = round(amount - paid, 2)
        if balance <= 0:
            status = "Paid"
        elif paid > 0:
            status = "Partial"
        elif fs.due_date < today:
            status = "Overdue"
        else:
            status = "Due"
        result.append(
            {
                "fee_structure_id": fs.id,
                "fee_type": fs.fee_type,
                "description": fs.description,
                "academic_year": fs.academic_year.name if fs.academic_year else None,
                "amount": amount,
                "paid": paid,
                "balance": max(balance, 0),
                "due_date": fs.due_date,
                "status": status,
            }
        )
    return result


def student_fees(db: Session, student: models.Student) -> list[dict]:
    """Every fee that applies to the student's class with paid / balance / status (2 queries)."""
    if student.class_id is None:
        return []
    structures = (
        db.query(models.FeeStructure)
        .filter(models.FeeStructure.class_id == student.class_id)
        .order_by(models.FeeStructure.due_date)
        .all()
    )
    paid_rows = dict(
        db.query(models.FeePayment.fee_structure_id, func.sum(models.FeePayment.amount))
        .filter(models.FeePayment.student_id == student.id)
        .group_by(models.FeePayment.fee_structure_id)
        .all()
    )
    return _fee_rows(structures, paid_rows, date.today())


def fees_bulk(db: Session, students: list[models.Student]) -> dict[int, list[dict]]:
    """student_id -> fee rows for many students (2 queries)."""
    structures_by_class: dict[int, list] = {}
    for fs in db.query(models.FeeStructure).order_by(models.FeeStructure.due_date):
        structures_by_class.setdefault(fs.class_id, []).append(fs)
    paid: dict[int, dict] = {}
    for sid, fsid, total in (
        db.query(models.FeePayment.student_id, models.FeePayment.fee_structure_id, func.sum(models.FeePayment.amount))
        .group_by(models.FeePayment.student_id, models.FeePayment.fee_structure_id)
        .all()
    ):
        paid.setdefault(sid, {})[fsid] = total
    today = date.today()
    return {
        s.id: _fee_rows(structures_by_class.get(s.class_id, []), paid.get(s.id, {}), today) for s in students
    }


# -------------------------------------------------------------- attendance
def _summary(counts: dict) -> dict:
    total = sum(counts.values())
    attended = counts.get("Present", 0) + counts.get("Late", 0)
    return {
        "total_days": total,
        "present": counts.get("Present", 0),
        "absent": counts.get("Absent", 0),
        "late": counts.get("Late", 0),
        "leave": counts.get("Leave", 0),
        "percentage": round(attended / total * 100, 1) if total else None,
    }


def attendance_summary(db: Session, student_id: int, start: date | None = None, end: date | None = None) -> dict:
    q = db.query(models.Attendance.status, func.count(models.Attendance.id)).filter(
        models.Attendance.student_id == student_id
    )
    if start:
        q = q.filter(models.Attendance.date >= start)
    if end:
        q = q.filter(models.Attendance.date <= end)
    return _summary(dict(q.group_by(models.Attendance.status).all()))


def attendance_bulk(db: Session, student_ids: list[int]) -> dict[int, dict]:
    """student_id -> overall attendance summary, in one query."""
    if not student_ids:
        return {}
    counts: dict[int, dict] = {sid: {} for sid in student_ids}
    for sid, status, n in (
        db.query(models.Attendance.student_id, models.Attendance.status, func.count(models.Attendance.id))
        .filter(models.Attendance.student_id.in_(student_ids))
        .group_by(models.Attendance.student_id, models.Attendance.status)
        .all()
    ):
        counts[sid][status] = n
    return {sid: _summary(c) for sid, c in counts.items()}
