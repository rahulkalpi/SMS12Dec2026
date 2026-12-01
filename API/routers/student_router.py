"""Student portal: home, academics, exams, results, attendance, materials, fees, profile."""

import calendar
import secrets
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from auth import get_current_student
from database import get_db
from helpers import (
    DAY_NAMES,
    attendance_summary,
    class_ranks,
    commit_or_409,
    exam_result,
    get_or_404,
    ranks_for_exams,
    results_for_student,
    ser_announcement,
    ser_assignment,
    ser_class,
    ser_exam,
    ser_material,
    ser_payment,
    ser_student,
    ser_timetable,
    student_fees,
    teacher_name,
)

router = APIRouter(prefix="/api/student", tags=["Student"])


def _need_class(student: models.Student):
    if student.class_id is None:
        raise HTTPException(status_code=400, detail="You are not assigned to a class yet. Contact the school office.")


def _published_exams(db: Session, student: models.Student):
    return (
        db.query(models.Exam)
        .filter(models.Exam.class_id == student.class_id, models.Exam.is_published == True)
        .order_by(models.Exam.start_date.desc())
        .all()
    )


# ===================================================================== home
@router.get("/home")
def home(student: models.Student = Depends(get_current_student), db: Session = Depends(get_db)):
    today = date.today()
    fees = student_fees(db, student)
    due = [f for f in fees if f["status"] != "Paid"]
    timetable = (
        db.query(models.TimetableEntry)
        .filter_by(class_id=student.class_id, day_of_week=today.isoweekday())
        .order_by(models.TimetableEntry.period)
        .all()
        if student.class_id else []
    )
    assignments = (
        db.query(models.Assignment)
        .filter(models.Assignment.class_id == student.class_id, models.Assignment.due_date >= today)
        .order_by(models.Assignment.due_date)
        .limit(5)
        .all()
        if student.class_id else []
    )
    upcoming_exams = (
        db.query(models.Exam)
        .filter(models.Exam.class_id == student.class_id, models.Exam.end_date >= today)
        .order_by(models.Exam.start_date)
        .limit(3)
        .all()
        if student.class_id else []
    )
    latest = None
    published = _published_exams(db, student) if student.class_id else []
    if published:
        r = exam_result(db, published[0], student.id)
        latest = {"exam_name": published[0].name, "percentage": r["percentage"], "grade": r["grade"], "result": r["result"]}
    announcements = (
        db.query(models.Announcement)
        .filter(models.Announcement.audience.in_(["all", "student"]))
        .order_by(models.Announcement.created_at.desc())
        .limit(4)
        .all()
    )
    return {
        "profile": ser_student(student),
        "attendance": attendance_summary(db, student.id),
        "fees": {
            "total_due": sum(f["balance"] for f in due),
            "overdue": sum(f["balance"] for f in due if f["status"] == "Overdue"),
            "next_due": min((f["due_date"] for f in due), default=None),
        },
        "latest_result": latest,
        "today": DAY_NAMES.get(today.isoweekday(), "Sunday"),
        "todays_timetable": [ser_timetable(e) for e in timetable],
        "assignments": [ser_assignment(a) for a in assignments],
        "upcoming_exams": [ser_exam(e) for e in upcoming_exams],
        "announcements": [ser_announcement(a) for a in announcements],
    }


# ================================================================ academics
@router.get("/academics")
def academics(student: models.Student = Depends(get_current_student), db: Session = Depends(get_db)):
    _need_class(student)
    c = student.school_class
    subjects = db.query(models.ClassSubject).filter_by(class_id=c.id).all()
    timetable = (
        db.query(models.TimetableEntry)
        .filter_by(class_id=c.id)
        .order_by(models.TimetableEntry.day_of_week, models.TimetableEntry.period)
        .all()
    )
    assignments = (
        db.query(models.Assignment)
        .filter_by(class_id=c.id)
        .order_by(models.Assignment.due_date.desc())
        .all()
    )
    return {
        "class": ser_class(c),
        "roll_no": student.roll_no,
        "subjects": sorted(
            [
                {"id": cs.subject_id, "code": cs.subject.code, "name": cs.subject.name, "teacher_name": teacher_name(cs.teacher)}
                for cs in subjects
            ],
            key=lambda s: s["name"],
        ),
        "timetable": [ser_timetable(e) for e in timetable],
        "assignments": [ser_assignment(a) for a in assignments],
    }


# ==================================================================== exams
@router.get("/exams")
def exams(student: models.Student = Depends(get_current_student), db: Session = Depends(get_db)):
    """All exams for my class (schedule). Marks are only shown once published."""
    _need_class(student)
    items = db.query(models.Exam).filter_by(class_id=student.class_id).order_by(models.Exam.start_date.desc())
    return [ser_exam(e) for e in items]


@router.get("/exams/{exam_id}/report")
def exam_report(exam_id: int, student: models.Student = Depends(get_current_student), db: Session = Depends(get_db)):
    exam = get_or_404(db, models.Exam, exam_id, "Exam")
    if exam.class_id != student.class_id:
        raise HTTPException(status_code=404, detail="Exam not found")
    if not exam.is_published:
        raise HTTPException(status_code=400, detail="Results for this exam are not published yet")
    result = exam_result(db, exam, student.id)
    result["rank"] = class_ranks(db, exam).get(student.id)
    result["class_size"] = db.query(models.Student).filter_by(class_id=exam.class_id).count()
    return result


@router.get("/results")
def results(student: models.Student = Depends(get_current_student), db: Session = Depends(get_db)):
    """Summary of every published exam, for a progress overview."""
    _need_class(student)
    exams = _published_exams(db, student)
    all_results = results_for_student(db, exams, student.id)
    all_ranks = ranks_for_exams(db, [e.id for e in exams])
    rows = []
    for exam in exams:
        r = all_results[exam.id]
        rows.append(
            {
                "exam": ser_exam(exam),
                "total_obtained": r["total_obtained"],
                "total_max": r["total_max"],
                "percentage": r["percentage"],
                "grade": r["grade"],
                "result": r["result"],
                "rank": all_ranks.get(exam.id, {}).get(student.id),
                "subjects": [
                    {"subject_name": s["subject_name"], "marks_obtained": s["marks_obtained"], "max_marks": s["max_marks"], "grade": s["grade"]}
                    for s in r["subjects"]
                ],
            }
        )
    pcts = [r["percentage"] for r in rows if r["percentage"] is not None]
    return {
        "rows": rows,
        "average_percentage": round(sum(pcts) / len(pcts), 2) if pcts else None,
        "best_percentage": max(pcts) if pcts else None,
    }


# =============================================================== attendance
@router.get("/attendance")
def attendance(
    month: str | None = None,  # "YYYY-MM"
    student: models.Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    today = date.today()
    try:
        year, mon = (int(x) for x in month.split("-")) if month else (today.year, today.month)
        start = date(year, mon, 1)
    except ValueError:
        raise HTTPException(status_code=400, detail="Month must look like 2026-11")
    end = date(year, mon, calendar.monthrange(year, mon)[1])
    records = (
        db.query(models.Attendance)
        .filter(models.Attendance.student_id == student.id, models.Attendance.date.between(start, end))
        .order_by(models.Attendance.date)
        .all()
    )
    return {
        "month": f"{year:04d}-{mon:02d}",
        "month_summary": attendance_summary(db, student.id, start, end),
        "overall_summary": attendance_summary(db, student.id),
        "records": [{"date": a.date, "status": a.status, "remarks": a.remarks} for a in records],
    }


# ================================================================ materials
@router.get("/materials")
def materials(
    subject_id: int | None = None,
    student: models.Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    _need_class(student)
    q = db.query(models.StudyMaterial).filter_by(class_id=student.class_id)
    if subject_id:
        q = q.filter_by(subject_id=subject_id)
    return [ser_material(m) for m in q.order_by(models.StudyMaterial.created_at.desc()).all()]


# ===================================================================== fees
@router.get("/fees")
def fees(student: models.Student = Depends(get_current_student), db: Session = Depends(get_db)):
    items = student_fees(db, student)
    payments = (
        db.query(models.FeePayment)
        .filter_by(student_id=student.id)
        .order_by(models.FeePayment.paid_at.desc())
        .all()
    )
    return {
        "items": items,
        "summary": {
            "total": sum(f["amount"] for f in items),
            "paid": sum(f["paid"] for f in items),
            "balance": sum(f["balance"] for f in items),
            "overdue": sum(f["balance"] for f in items if f["status"] == "Overdue"),
        },
        "payments": [ser_payment(p) for p in payments],
    }


@router.post("/fees/pay", status_code=201)
def pay_fee(
    data: schemas.StudentPayIn,
    student: models.Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    """Simulated online payment: always succeeds and returns a receipt.

    Replace this with a real gateway (Razorpay / Stripe / PayU) before going live:
    create an order there, confirm the gateway's callback, then record the payment.
    """
    fee = next((f for f in student_fees(db, student) if f["fee_structure_id"] == data.fee_structure_id), None)
    if fee is None:
        raise HTTPException(status_code=400, detail="This fee does not apply to you")
    if fee["balance"] <= 0:
        raise HTTPException(status_code=400, detail="This fee is already paid")
    if data.amount > fee["balance"] + 0.001:
        raise HTTPException(status_code=400, detail=f"Amount exceeds the balance due ({fee['balance']:.2f})")
    payment = models.FeePayment(
        student_id=student.id,
        fee_structure_id=data.fee_structure_id,
        amount=round(data.amount, 2),
        method=data.method,
        reference=f"TXN-{datetime.now():%Y%m%d%H%M%S}-{secrets.token_hex(3).upper()}",
        recorded_by=student.user_id,
    )
    db.add(payment)
    commit_or_409(db, "Payment could not be recorded")
    db.refresh(payment)
    return {**ser_payment(payment), "status": "Success"}


# ================================================================== profile
@router.get("/profile")
def get_profile(student: models.Student = Depends(get_current_student)):
    return ser_student(student)


@router.put("/profile")
def update_profile(
    data: schemas.StudentProfileUpdate,
    student: models.Student = Depends(get_current_student),
    db: Session = Depends(get_db),
):
    """Students may update contact and guardian details only (not name/class/roll no)."""
    for k, v in data.model_dump().items():
        setattr(student, k, v)
    db.commit()
    db.refresh(student)
    return ser_student(student)
