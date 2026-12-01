"""Teacher endpoints: classes, attendance, marks, study material, assignments."""

import uuid
from datetime import date
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session

import models
import schemas
from auth import get_current_teacher
from database import get_db
from helpers import (
    DAY_NAMES,
    class_counts,
    class_label,
    commit_or_409,
    get_or_404,
    num,
    ser_announcement,
    ser_assignment,
    ser_class,
    ser_exam,
    ser_material,
    ser_teacher,
    ser_timetable,
)

router = APIRouter(prefix="/api/teacher", tags=["Teacher"])

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
ALLOWED_EXTENSIONS = {
    ".pdf", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx", ".txt",
    ".jpg", ".jpeg", ".png", ".zip", ".mp4",
}


# ------------------------------------------------------------- access rules
def my_class_subjects(db: Session, teacher: models.Teacher) -> list[models.ClassSubject]:
    return db.query(models.ClassSubject).filter(models.ClassSubject.teacher_id == teacher.id).all()


def my_class_ids(db: Session, teacher: models.Teacher) -> set[int]:
    ids = {cs.class_id for cs in my_class_subjects(db, teacher)}
    ids |= {
        c.id
        for c in db.query(models.SchoolClass).filter(models.SchoolClass.class_teacher_id == teacher.id)
    }
    return ids


def ensure_class(db: Session, teacher: models.Teacher, class_id: int):
    if class_id not in my_class_ids(db, teacher):
        raise HTTPException(status_code=403, detail="You are not assigned to this class")


def ensure_subject(db: Session, teacher: models.Teacher, class_id: int, subject_id: int):
    """Teacher must teach this subject in the class, or be its class teacher."""
    school_class = get_or_404(db, models.SchoolClass, class_id, "Class")
    if school_class.class_teacher_id == teacher.id:
        exists = db.query(models.ClassSubject).filter_by(class_id=class_id, subject_id=subject_id).first()
        if exists:
            return
    teaches = (
        db.query(models.ClassSubject)
        .filter_by(class_id=class_id, subject_id=subject_id, teacher_id=teacher.id)
        .first()
    )
    if not teaches:
        raise HTTPException(status_code=403, detail="You do not teach this subject in this class")


def class_students(db: Session, class_id: int) -> list[models.Student]:
    return (
        db.query(models.Student)
        .join(models.User)
        .filter(models.Student.class_id == class_id, models.User.is_active == True)
        .order_by(models.Student.roll_no)
        .all()
    )


# ================================================================ dashboard
@router.get("/dashboard")
def dashboard(teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    today = date.today()
    weekday = today.isoweekday()
    my_subjects = my_class_subjects(db, teacher)
    homeroom = db.query(models.SchoolClass).filter(models.SchoolClass.class_teacher_id == teacher.id).all()
    class_ids = {cs.class_id for cs in my_subjects} | {c.id for c in homeroom}
    counts = class_counts(db)

    todays = (
        db.query(models.TimetableEntry)
        .filter(models.TimetableEntry.teacher_id == teacher.id, models.TimetableEntry.day_of_week == weekday)
        .order_by(models.TimetableEntry.period)
        .all()
    )

    marked_today = (
        {cid for (cid,) in db.query(models.Attendance.class_id).filter(
            models.Attendance.date == today, models.Attendance.class_id.in_([c.id for c in homeroom])
        ).distinct()}
        if homeroom else set()
    )
    attendance_pending = [class_label(c) for c in homeroom if c.id not in marked_today]

    # Exams in my classes where my subjects still have students without marks
    pending_marks = []
    exams = (
        db.query(models.Exam)
        .filter(models.Exam.class_id.in_(class_ids), models.Exam.is_published == False, models.Exam.start_date <= today)
        .all() if class_ids else []
    )
    if exams:
        entered_counts = {
            (exam_id, subject_id): n
            for exam_id, subject_id, n in db.query(models.Mark.exam_id, models.Mark.subject_id, func.count(models.Mark.id))
            .filter(models.Mark.exam_id.in_([e.id for e in exams]))
            .group_by(models.Mark.exam_id, models.Mark.subject_id)
            .all()
        }
        for exam in exams:
            n_students = counts.get(exam.class_id, 0)
            for cs in my_subjects:
                if cs.class_id != exam.class_id:
                    continue
                entered = entered_counts.get((exam.id, cs.subject_id), 0)
                if entered < n_students:
                    pending_marks.append(
                        {
                            "exam_id": exam.id,
                            "exam_name": exam.name,
                            "class_label": class_label(exam.school_class),
                            "subject_id": cs.subject_id,
                            "subject_name": cs.subject.name,
                            "entered": entered,
                            "total": n_students,
                        }
                    )

    materials = db.query(func.count(models.StudyMaterial.id)).filter_by(uploaded_by=teacher.user_id).scalar()
    announcements = (
        db.query(models.Announcement)
        .filter(models.Announcement.audience.in_(["all", "teacher"]))
        .order_by(models.Announcement.created_at.desc())
        .limit(4)
        .all()
    )
    return {
        "stats": {
            "classes": len(class_ids),
            "students": sum(counts.get(cid, 0) for cid in class_ids),
            "periods_today": len(todays),
            "materials": materials,
        },
        "today": DAY_NAMES.get(weekday, "Sunday"),
        "todays_timetable": [ser_timetable(e) for e in todays],
        "attendance_pending": attendance_pending,
        "pending_marks": pending_marks,
        "announcements": [ser_announcement(a) for a in announcements],
    }


# ================================================================== classes
@router.get("/classes")
def my_classes(teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    class_ids = my_class_ids(db, teacher)
    if not class_ids:
        return []
    classes = db.query(models.SchoolClass).filter(models.SchoolClass.id.in_(class_ids)).all()
    all_subjects = db.query(models.ClassSubject).filter(models.ClassSubject.class_id.in_(class_ids)).all()
    counts = class_counts(db)
    result = []
    for c in classes:
        is_class_teacher = c.class_teacher_id == teacher.id
        subjects = [
            cs for cs in all_subjects
            if cs.class_id == c.id and (is_class_teacher or cs.teacher_id == teacher.id)
        ]
        result.append(
            {
                **ser_class(c, counts),
                "is_class_teacher": is_class_teacher,
                "subjects": sorted(
                    [{"id": cs.subject_id, "name": cs.subject.name, "mine": cs.teacher_id == teacher.id} for cs in subjects],
                    key=lambda s: s["name"],
                ),
            }
        )
    return sorted(result, key=lambda r: r["label"])


@router.get("/classes/{class_id}/students")
def students_of_class(
    class_id: int, teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)
):
    ensure_class(db, teacher, class_id)
    return [
        {
            "id": s.id,
            "full_name": s.user.full_name,
            "admission_no": s.admission_no,
            "roll_no": s.roll_no,
            "gender": s.gender,
            "phone": s.phone,
            "guardian_name": s.guardian_name,
            "guardian_phone": s.guardian_phone,
        }
        for s in class_students(db, class_id)
    ]


@router.get("/timetable")
def my_timetable(teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    entries = (
        db.query(models.TimetableEntry)
        .filter(models.TimetableEntry.teacher_id == teacher.id)
        .order_by(models.TimetableEntry.day_of_week, models.TimetableEntry.period)
        .all()
    )
    return [ser_timetable(e) for e in entries]


# =============================================================== attendance
@router.get("/attendance")
def get_attendance(
    class_id: int,
    day: date,
    teacher: models.Teacher = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    ensure_class(db, teacher, class_id)
    existing = {a.student_id: a for a in db.query(models.Attendance).filter_by(class_id=class_id, date=day)}
    return {
        "date": day,
        "already_marked": bool(existing),
        "rows": [
            {
                "student_id": s.id,
                "full_name": s.user.full_name,
                "roll_no": s.roll_no,
                "status": existing[s.id].status if s.id in existing else None,
                "remarks": existing[s.id].remarks if s.id in existing else None,
            }
            for s in class_students(db, class_id)
        ],
    }


@router.post("/attendance")
def save_attendance(
    data: schemas.AttendanceSaveIn,
    teacher: models.Teacher = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    ensure_class(db, teacher, data.class_id)
    if data.date > date.today():
        raise HTTPException(status_code=400, detail="Attendance cannot be marked for a future date")
    valid_ids = {s.id for s in class_students(db, data.class_id)}
    existing = {a.student_id: a for a in db.query(models.Attendance).filter_by(class_id=data.class_id, date=data.date)}
    for rec in data.records:
        if rec.student_id not in valid_ids:
            raise HTTPException(status_code=400, detail=f"Student {rec.student_id} is not in this class")
        row = existing.get(rec.student_id)
        if row is None:
            row = models.Attendance(student_id=rec.student_id, class_id=data.class_id, date=data.date)
            db.add(row)
        row.status = rec.status
        row.remarks = rec.remarks
        row.marked_by = teacher.user_id
    commit_or_409(db, "Could not save attendance")
    return {"ok": True, "saved": len(data.records)}


# ==================================================================== marks
@router.get("/exams")
def my_exams(teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    class_ids = my_class_ids(db, teacher)
    if not class_ids:
        return []
    exams = db.query(models.Exam).filter(models.Exam.class_id.in_(class_ids)).order_by(models.Exam.start_date.desc())
    return [ser_exam(e) for e in exams]


@router.get("/marks")
def get_marks(
    exam_id: int,
    subject_id: int,
    teacher: models.Teacher = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    exam = get_or_404(db, models.Exam, exam_id, "Exam")
    ensure_subject(db, teacher, exam.class_id, subject_id)
    existing = {m.student_id: m for m in db.query(models.Mark).filter_by(exam_id=exam_id, subject_id=subject_id)}
    return {
        "exam": ser_exam(exam),
        "rows": [
            {
                "student_id": s.id,
                "full_name": s.user.full_name,
                "roll_no": s.roll_no,
                "marks_obtained": num(existing[s.id].marks_obtained) if s.id in existing else None,
                "is_absent": existing[s.id].is_absent if s.id in existing else False,
                "remarks": existing[s.id].remarks if s.id in existing else None,
            }
            for s in class_students(db, exam.class_id)
        ],
    }


@router.post("/marks")
def save_marks(
    data: schemas.MarksSaveIn,
    teacher: models.Teacher = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    exam = get_or_404(db, models.Exam, data.exam_id, "Exam")
    ensure_subject(db, teacher, exam.class_id, data.subject_id)
    if exam.is_published:
        raise HTTPException(status_code=400, detail="Results are already published. Ask the admin to unpublish first.")
    valid_ids = {s.id for s in class_students(db, exam.class_id)}
    existing = {m.student_id: m for m in db.query(models.Mark).filter_by(exam_id=exam.id, subject_id=data.subject_id)}
    saved = 0
    for rec in data.records:
        if rec.student_id not in valid_ids:
            raise HTTPException(status_code=400, detail=f"Student {rec.student_id} is not in this class")
        if rec.marks_obtained is not None and rec.marks_obtained > exam.max_marks:
            raise HTTPException(status_code=400, detail=f"Marks cannot exceed {exam.max_marks}")
        if rec.marks_obtained is None and not rec.is_absent:
            continue  # left blank: nothing to save yet
        row = existing.get(rec.student_id)
        if row is None:
            row = models.Mark(exam_id=exam.id, student_id=rec.student_id, subject_id=data.subject_id)
            db.add(row)
        row.is_absent = rec.is_absent
        row.marks_obtained = None if rec.is_absent else rec.marks_obtained
        row.remarks = rec.remarks
        row.entered_by = teacher.user_id
        saved += 1
    commit_or_409(db, "Could not save marks")
    return {"ok": True, "saved": saved}


# ========================================================== study material
@router.get("/materials")
def my_materials(teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    items = (
        db.query(models.StudyMaterial)
        .filter(models.StudyMaterial.uploaded_by == teacher.user_id)
        .order_by(models.StudyMaterial.created_at.desc())
        .all()
    )
    return [ser_material(m) for m in items]


@router.post("/materials", status_code=201)
async def upload_material(
    class_id: int = Form(...),
    subject_id: int = Form(...),
    title: str = Form(..., max_length=200),
    description: str | None = Form(None, max_length=500),
    link_url: str | None = Form(None, max_length=500),
    file: UploadFile | None = File(None),
    teacher: models.Teacher = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    ensure_subject(db, teacher, class_id, subject_id)
    has_file = file is not None and file.filename
    if not has_file and not (link_url and link_url.strip()):
        raise HTTPException(status_code=400, detail="Attach a file or provide a link")

    stored_name = original = None
    if has_file:
        ext = Path(file.filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=400, detail=f"File type {ext or '(none)'} is not allowed")
        content = await file.read()
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=400, detail="File is larger than 20 MB")
        UPLOAD_DIR.mkdir(exist_ok=True)
        stored_name = f"{uuid.uuid4().hex}{ext}"
        (UPLOAD_DIR / stored_name).write_bytes(content)
        original = Path(file.filename).name

    material = models.StudyMaterial(
        class_id=class_id,
        subject_id=subject_id,
        title=title.strip(),
        description=(description or "").strip() or None,
        link_url=(link_url or "").strip() or None,
        file_name=original,
        stored_name=stored_name,
        uploaded_by=teacher.user_id,
    )
    db.add(material)
    commit_or_409(db, "Could not save material")
    db.refresh(material)
    return ser_material(material)


@router.delete("/materials/{material_id}")
def delete_material(
    material_id: int, teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)
):
    m = get_or_404(db, models.StudyMaterial, material_id, "Material")
    if m.uploaded_by != teacher.user_id:
        raise HTTPException(status_code=403, detail="You can only delete your own uploads")
    stored = m.stored_name
    db.delete(m)
    db.commit()
    if stored:
        (UPLOAD_DIR / stored).unlink(missing_ok=True)
    return {"ok": True}


# ============================================================= assignments
@router.get("/assignments")
def my_assignments(teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)):
    items = (
        db.query(models.Assignment)
        .filter(models.Assignment.created_by == teacher.user_id)
        .order_by(models.Assignment.due_date.desc())
        .all()
    )
    return [ser_assignment(a) for a in items]


@router.post("/assignments", status_code=201)
def create_assignment(
    data: schemas.AssignmentIn,
    teacher: models.Teacher = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    ensure_subject(db, teacher, data.class_id, data.subject_id)
    a = models.Assignment(**data.model_dump(), created_by=teacher.user_id)
    db.add(a)
    commit_or_409(db, "Could not save assignment")
    db.refresh(a)
    return ser_assignment(a)


@router.put("/assignments/{assignment_id}")
def update_assignment(
    assignment_id: int,
    data: schemas.AssignmentIn,
    teacher: models.Teacher = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    a = get_or_404(db, models.Assignment, assignment_id, "Assignment")
    if a.created_by != teacher.user_id:
        raise HTTPException(status_code=403, detail="You can only edit your own assignments")
    ensure_subject(db, teacher, data.class_id, data.subject_id)
    for k, v in data.model_dump().items():
        setattr(a, k, v)
    commit_or_409(db, "Could not save assignment")
    db.refresh(a)
    return ser_assignment(a)


@router.delete("/assignments/{assignment_id}")
def delete_assignment(
    assignment_id: int, teacher: models.Teacher = Depends(get_current_teacher), db: Session = Depends(get_db)
):
    a = get_or_404(db, models.Assignment, assignment_id, "Assignment")
    if a.created_by != teacher.user_id:
        raise HTTPException(status_code=403, detail="You can only delete your own assignments")
    db.delete(a)
    db.commit()
    return {"ok": True}


# ================================================================= profile
@router.get("/profile")
def get_profile(teacher: models.Teacher = Depends(get_current_teacher)):
    return ser_teacher(teacher)


@router.put("/profile")
def update_profile(
    data: schemas.TeacherProfileUpdate,
    teacher: models.Teacher = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    for k, v in data.model_dump().items():
        setattr(teacher, k, v)
    db.commit()
    db.refresh(teacher)
    return ser_teacher(teacher)
