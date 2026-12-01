"""Endpoints any logged-in user can call: dropdown lookups, announcements, downloads."""

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

import models
from auth import get_current_user
from database import get_db
from helpers import class_label, get_or_404, ser_announcement
from routers.teacher_router import UPLOAD_DIR, my_class_ids

router = APIRouter(prefix="/api/common", tags=["Common"])


@router.get("/lookups")
def lookups(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Small reference lists used to fill dropdowns in the UI."""
    years = db.query(models.AcademicYear).order_by(models.AcademicYear.start_date.desc()).all()
    classes = db.query(models.SchoolClass).order_by(models.SchoolClass.name, models.SchoolClass.section).all()
    subjects = db.query(models.Subject).order_by(models.Subject.name).all()
    data = {
        "academic_years": [{"id": y.id, "name": y.name, "is_current": y.is_current} for y in years],
        "classes": [{"id": c.id, "label": class_label(c)} for c in classes],
        "subjects": [{"id": s.id, "name": s.name, "code": s.code} for s in subjects],
    }
    if user.role == "admin":
        teachers = db.query(models.Teacher).join(models.User).order_by(models.User.full_name).all()
        data["teachers"] = [{"id": t.id, "name": t.user.full_name, "employee_no": t.employee_no} for t in teachers]
    return data


@router.get("/announcements")
def announcements(user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.query(models.Announcement)
    if user.role != "admin":
        q = q.filter(models.Announcement.audience.in_(["all", user.role]))
    return [ser_announcement(a) for a in q.order_by(models.Announcement.created_at.desc()).all()]


@router.get("/materials/{material_id}/download")
def download_material(
    material_id: int, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)
):
    m = get_or_404(db, models.StudyMaterial, material_id, "Material")
    if user.role == "student":
        student = db.query(models.Student).filter_by(user_id=user.id).first()
        if student is None or student.class_id != m.class_id:
            raise HTTPException(status_code=403, detail="This material is not for your class")
    elif user.role == "teacher":
        teacher = db.query(models.Teacher).filter_by(user_id=user.id).first()
        if teacher is None or (m.uploaded_by != user.id and m.class_id not in my_class_ids(db, teacher)):
            raise HTTPException(status_code=403, detail="This material is not for your classes")
    if not m.stored_name or not (UPLOAD_DIR / m.stored_name).exists():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(UPLOAD_DIR / m.stored_name, filename=m.file_name)
