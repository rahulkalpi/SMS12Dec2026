"""Request/response shapes (like DTOs). Pydantic validates every request body."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, ValidationInfo, field_validator, model_validator

Role = Literal["admin", "teacher", "student"]
TIME_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"


class _Trimmed(BaseModel):
    """Base model that strips whitespace and turns empty strings into None."""

    @field_validator("*", mode="before")
    @classmethod
    def _blank_to_none(cls, v, info: ValidationInfo):
        if isinstance(v, str):
            if "password" in info.field_name:  # never alter password characters
                return v if v.strip() else None
            v = v.strip()
            return v or None
        return v


# ------------------------------------------------------------------ auth
class UserCreate(_Trimmed):
    username: str = Field(min_length=3, max_length=100)
    full_name: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=6)
    role: Role = "admin"


class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: str
    is_active: bool

    model_config = {"from_attributes": True}


class UserUpdate(_Trimmed):
    full_name: str = Field(min_length=1, max_length=200)
    role: Role
    is_active: bool = True
    password: str | None = Field(default=None, min_length=6)


class LoginRequest(BaseModel):
    username: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6)


# ----------------------------------------------------------- master data
class AcademicYearIn(_Trimmed):
    name: str = Field(max_length=20)
    start_date: date
    end_date: date
    is_current: bool = False

    @model_validator(mode="after")
    def _dates(self):
        if self.end_date <= self.start_date:
            raise ValueError("End date must be after start date")
        return self


class ClassIn(_Trimmed):
    name: str = Field(max_length=50)
    section: str = Field(default="A", max_length=10)
    room: str | None = Field(default=None, max_length=20)
    class_teacher_id: int | None = None


class SubjectIn(_Trimmed):
    code: str = Field(max_length=20)
    name: str = Field(max_length=100)


class ClassSubjectIn(BaseModel):
    class_id: int
    subject_id: int
    teacher_id: int | None = None


class TimetableIn(BaseModel):
    class_id: int
    day_of_week: int = Field(ge=1, le=6)
    period: int = Field(ge=1, le=12)
    start_time: str = Field(pattern=TIME_PATTERN)
    end_time: str = Field(pattern=TIME_PATTERN)
    subject_id: int
    teacher_id: int | None = None

    @model_validator(mode="after")
    def _times(self):
        if self.end_time <= self.start_time:
            raise ValueError("End time must be after start time")
        return self


class FeeStructureIn(_Trimmed):
    academic_year_id: int
    class_id: int
    fee_type: str = Field(max_length=50)
    amount: float = Field(gt=0)
    due_date: date
    description: str | None = Field(default=None, max_length=300)


class ExamIn(_Trimmed):
    academic_year_id: int
    class_id: int
    name: str = Field(max_length=100)
    start_date: date
    end_date: date
    max_marks: int = Field(default=100, gt=0)
    pass_marks: int = Field(default=33, ge=0)
    is_published: bool = False

    @model_validator(mode="after")
    def _check(self):
        if self.end_date < self.start_date:
            raise ValueError("End date cannot be before start date")
        if self.pass_marks > self.max_marks:
            raise ValueError("Pass marks cannot exceed max marks")
        return self


class AnnouncementIn(_Trimmed):
    title: str = Field(max_length=200)
    body: str = Field(max_length=2000)
    audience: Literal["all", "teacher", "student"] = "all"


# ---------------------------------------------------------------- people
class StudentIn(_Trimmed):
    full_name: str = Field(max_length=200)
    admission_no: str = Field(max_length=30)
    class_id: int | None = None
    roll_no: int | None = None
    dob: date | None = None
    gender: str | None = Field(default=None, max_length=10)
    blood_group: str | None = Field(default=None, max_length=5)
    email: str | None = Field(default=None, max_length=150)
    phone: str | None = Field(default=None, max_length=20)
    address: str | None = Field(default=None, max_length=300)
    guardian_name: str | None = Field(default=None, max_length=150)
    guardian_relation: str | None = Field(default=None, max_length=30)
    guardian_phone: str | None = Field(default=None, max_length=20)
    admission_date: date | None = None
    # Login account. Username defaults to the admission number.
    username: str | None = Field(default=None, max_length=100)
    password: str | None = Field(default=None, min_length=6)
    is_active: bool = True


class TeacherIn(_Trimmed):
    full_name: str = Field(max_length=200)
    employee_no: str = Field(max_length=30)
    email: str | None = Field(default=None, max_length=150)
    phone: str | None = Field(default=None, max_length=20)
    gender: str | None = Field(default=None, max_length=10)
    qualification: str | None = Field(default=None, max_length=150)
    joining_date: date | None = None
    address: str | None = Field(default=None, max_length=300)
    # Login account. Username defaults to the employee number.
    username: str | None = Field(default=None, max_length=100)
    password: str | None = Field(default=None, min_length=6)
    is_active: bool = True


class StudentProfileUpdate(_Trimmed):
    email: str | None = Field(default=None, max_length=150)
    phone: str | None = Field(default=None, max_length=20)
    address: str | None = Field(default=None, max_length=300)
    blood_group: str | None = Field(default=None, max_length=5)
    guardian_name: str | None = Field(default=None, max_length=150)
    guardian_relation: str | None = Field(default=None, max_length=30)
    guardian_phone: str | None = Field(default=None, max_length=20)


class TeacherProfileUpdate(_Trimmed):
    email: str | None = Field(default=None, max_length=150)
    phone: str | None = Field(default=None, max_length=20)
    qualification: str | None = Field(default=None, max_length=150)
    address: str | None = Field(default=None, max_length=300)


# ------------------------------------------------------------------ fees
class PaymentRecordIn(_Trimmed):
    """Admin records an offline payment (cash / cheque / bank transfer)."""

    student_id: int
    fee_structure_id: int
    amount: float = Field(gt=0)
    method: Literal["Cash", "Cheque", "BankTransfer", "Card", "UPI", "NetBanking"] = "Cash"
    reference: str | None = Field(default=None, max_length=50)


class StudentPayIn(BaseModel):
    """Student pays online (simulated payment gateway)."""

    fee_structure_id: int
    amount: float = Field(gt=0)
    method: Literal["Card", "UPI", "NetBanking"]


# ----------------------------------------------------- attendance/marks
class AttendanceRecord(_Trimmed):
    student_id: int
    status: Literal["Present", "Absent", "Late", "Leave"]
    remarks: str | None = Field(default=None, max_length=200)


class AttendanceSaveIn(BaseModel):
    class_id: int
    date: date
    records: list[AttendanceRecord]


class MarkRecord(_Trimmed):
    student_id: int
    marks_obtained: float | None = Field(default=None, ge=0)
    is_absent: bool = False
    remarks: str | None = Field(default=None, max_length=200)


class MarksSaveIn(BaseModel):
    exam_id: int
    subject_id: int
    records: list[MarkRecord]


class AssignmentIn(_Trimmed):
    class_id: int
    subject_id: int
    title: str = Field(max_length=200)
    description: str | None = Field(default=None, max_length=1000)
    due_date: date
