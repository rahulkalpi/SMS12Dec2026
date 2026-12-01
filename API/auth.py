import os
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import bcrypt
from sqlalchemy.orm import Session

import models
from database import get_db

# Loaded from API/.env (database.py calls load_dotenv on import)
SECRET_KEY = os.environ["JWT_SECRET_KEY"]
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

bearer_scheme = HTTPBearer()


def _password_bytes(password: str) -> bytes:
    # bcrypt only uses the first 72 bytes. bcrypt 4.x truncated silently,
    # bcrypt 5.x raises instead — truncate here so both behave the same.
    return password.encode("utf-8")[:72]


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_password_bytes(password), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(_password_bytes(plain_password), hashed_password.encode("utf-8"))
    except ValueError:  # malformed hash in the DB → treat as a failed login
        return False


def create_access_token(username: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {"sub": username, "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> models.User:
    """Dependency that protects an endpoint — like [Authorize] in ASP.NET.

    Reads the 'Authorization: Bearer <token>' header, validates the JWT,
    and loads the matching user from the database.
    """
    credentials_error = HTTPException(
        status_code=401,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
    except jwt.PyJWTError:
        raise credentials_error

    user = db.query(models.User).filter(models.User.username == username).first()
    if user is None or not user.is_active:
        raise credentials_error
    return user


def require_admin(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    """Dependency for admin-only endpoints — like [Authorize(Roles = "admin")]."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user


def require_teacher(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    if current_user.role != "teacher":
        raise HTTPException(status_code=403, detail="Teacher access required")
    return current_user


def require_student(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Student access required")
    return current_user


def get_current_teacher(
    current_user: models.User = Depends(require_teacher),
    db: Session = Depends(get_db),
) -> models.Teacher:
    """The teacher profile linked to the logged-in user."""
    teacher = db.query(models.Teacher).filter(models.Teacher.user_id == current_user.id).first()
    if teacher is None:
        raise HTTPException(
            status_code=404, detail="No teacher profile is linked to this login. Ask the admin."
        )
    return teacher


def get_current_student(
    current_user: models.User = Depends(require_student),
    db: Session = Depends(get_db),
) -> models.Student:
    """The student profile linked to the logged-in user."""
    student = db.query(models.Student).filter(models.Student.user_id == current_user.id).first()
    if student is None:
        raise HTTPException(
            status_code=404, detail="No student profile is linked to this login. Ask the admin."
        )
    return student
