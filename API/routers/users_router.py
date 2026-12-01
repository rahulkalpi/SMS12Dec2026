from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from auth import hash_password, require_admin
from database import get_db

# Whole router is admin-only: dependencies here apply to every endpoint in it,
# like putting [Authorize(Roles = "admin")] on the controller class
router = APIRouter(
    prefix="/api/users", tags=["Users"], dependencies=[Depends(require_admin)]
)


@router.get("", response_model=list[schemas.UserOut])
def list_users(db: Session = Depends(get_db)):
    return db.query(models.User).order_by(models.User.id).all()


@router.post("", response_model=schemas.UserOut, status_code=201)
def create_user(user_in: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = (
        db.query(models.User).filter(models.User.username == user_in.username).first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="Username already taken")

    user = models.User(
        username=user_in.username,
        full_name=user_in.full_name,
        hashed_password=hash_password(user_in.password),
        role=user_in.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.put("/{user_id}", response_model=schemas.UserOut)
def update_user(user_id: int, user_in: schemas.UserUpdate, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    user.full_name = user_in.full_name
    user.role = user_in.role
    user.is_active = user_in.is_active
    if user_in.password:  # blank/None means keep the current password
        user.hashed_password = hash_password(user_in.password)

    db.commit()
    db.refresh(user)
    return user
