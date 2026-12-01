"""Database tables. Every table name starts with the "SMS" prefix."""

from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base


# ---------------------------------------------------------------- accounts
class User(Base):
    """Login account for every role (admin / teacher / student)."""

    __tablename__ = "SMSUsers"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(100), unique=True, index=True, nullable=False)
    full_name = Column(String(200), nullable=False)
    hashed_password = Column(String(100), nullable=False)
    role = Column(String(20), nullable=False, default="admin")  # admin / teacher / student
    is_active = Column(Boolean, nullable=False, default=True)


class Teacher(Base):
    __tablename__ = "SMSTeachers"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("SMSUsers.id"), unique=True, nullable=False)
    employee_no = Column(String(30), unique=True, nullable=False)
    email = Column(String(150))
    phone = Column(String(20))
    gender = Column(String(10))
    qualification = Column(String(150))
    joining_date = Column(Date)
    address = Column(String(300))

    user = relationship("User", lazy="joined")


class Student(Base):
    __tablename__ = "SMSStudents"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("SMSUsers.id"), unique=True, nullable=False)
    admission_no = Column(String(30), unique=True, nullable=False)
    class_id = Column(Integer, ForeignKey("SMSClasses.id"))
    roll_no = Column(Integer)
    dob = Column(Date)
    gender = Column(String(10))
    blood_group = Column(String(5))
    email = Column(String(150))
    phone = Column(String(20))
    address = Column(String(300))
    guardian_name = Column(String(150))
    guardian_relation = Column(String(30))
    guardian_phone = Column(String(20))
    admission_date = Column(Date)

    user = relationship("User", lazy="joined")
    school_class = relationship("SchoolClass", lazy="joined")


# ------------------------------------------------------------- master data
class AcademicYear(Base):
    __tablename__ = "SMSAcademicYears"

    id = Column(Integer, primary_key=True)
    name = Column(String(20), unique=True, nullable=False)  # e.g. 2026-27
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    is_current = Column(Boolean, nullable=False, default=False)


class SchoolClass(Base):
    __tablename__ = "SMSClasses"
    __table_args__ = (UniqueConstraint("name", "section", name="UQ_SMSClasses_name_section"),)

    id = Column(Integer, primary_key=True)
    name = Column(String(50), nullable=False)  # e.g. Grade 5
    section = Column(String(10), nullable=False, default="A")
    room = Column(String(20))
    class_teacher_id = Column(Integer, ForeignKey("SMSTeachers.id"))

    class_teacher = relationship("Teacher", lazy="joined")

    @property
    def label(self) -> str:
        return f"{self.name} - {self.section}"


class Subject(Base):
    __tablename__ = "SMSSubjects"

    id = Column(Integer, primary_key=True)
    code = Column(String(20), unique=True, nullable=False)
    name = Column(String(100), nullable=False)


class ClassSubject(Base):
    """Which subjects a class studies and which teacher teaches each one."""

    __tablename__ = "SMSClassSubjects"
    __table_args__ = (UniqueConstraint("class_id", "subject_id", name="UQ_SMSClassSubjects"),)

    id = Column(Integer, primary_key=True)
    class_id = Column(Integer, ForeignKey("SMSClasses.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("SMSSubjects.id"), nullable=False)
    teacher_id = Column(Integer, ForeignKey("SMSTeachers.id"))

    school_class = relationship("SchoolClass", lazy="joined")
    subject = relationship("Subject", lazy="joined")
    teacher = relationship("Teacher", lazy="joined")


class TimetableEntry(Base):
    __tablename__ = "SMSTimetable"
    __table_args__ = (
        UniqueConstraint("class_id", "day_of_week", "period", name="UQ_SMSTimetable_slot"),
    )

    id = Column(Integer, primary_key=True)
    class_id = Column(Integer, ForeignKey("SMSClasses.id"), nullable=False)
    day_of_week = Column(Integer, nullable=False)  # 1 = Monday ... 6 = Saturday
    period = Column(Integer, nullable=False)
    start_time = Column(String(5), nullable=False)  # "09:00"
    end_time = Column(String(5), nullable=False)
    subject_id = Column(Integer, ForeignKey("SMSSubjects.id"), nullable=False)
    teacher_id = Column(Integer, ForeignKey("SMSTeachers.id"))

    school_class = relationship("SchoolClass", lazy="joined")
    subject = relationship("Subject", lazy="joined")
    teacher = relationship("Teacher", lazy="joined")


# ------------------------------------------------------------------- fees
class FeeStructure(Base):
    """A fee that every student of a class must pay (e.g. Term 1 Tuition)."""

    __tablename__ = "SMSFeeStructures"

    id = Column(Integer, primary_key=True)
    academic_year_id = Column(Integer, ForeignKey("SMSAcademicYears.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("SMSClasses.id"), nullable=False)
    fee_type = Column(String(50), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    due_date = Column(Date, nullable=False)
    description = Column(String(300))

    academic_year = relationship("AcademicYear", lazy="joined")
    school_class = relationship("SchoolClass", lazy="joined")


class FeePayment(Base):
    __tablename__ = "SMSFeePayments"

    id = Column(Integer, primary_key=True)
    student_id = Column(Integer, ForeignKey("SMSStudents.id"), nullable=False)
    fee_structure_id = Column(Integer, ForeignKey("SMSFeeStructures.id"), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    method = Column(String(20), nullable=False)  # Card / UPI / NetBanking / Cash / Cheque
    reference = Column(String(50), unique=True, nullable=False)
    paid_at = Column(DateTime, nullable=False, default=datetime.now)
    recorded_by = Column(Integer, ForeignKey("SMSUsers.id"))

    student = relationship("Student", lazy="joined")
    fee_structure = relationship("FeeStructure", lazy="joined")


# ------------------------------------------------------- exams & results
class Exam(Base):
    __tablename__ = "SMSExams"

    id = Column(Integer, primary_key=True)
    academic_year_id = Column(Integer, ForeignKey("SMSAcademicYears.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("SMSClasses.id"), nullable=False)
    name = Column(String(100), nullable=False)  # e.g. Mid Term
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    max_marks = Column(Integer, nullable=False, default=100)  # per subject
    pass_marks = Column(Integer, nullable=False, default=33)  # per subject
    is_published = Column(Boolean, nullable=False, default=False)

    academic_year = relationship("AcademicYear", lazy="joined")
    school_class = relationship("SchoolClass", lazy="joined")


class Mark(Base):
    __tablename__ = "SMSMarks"
    __table_args__ = (
        UniqueConstraint("exam_id", "student_id", "subject_id", name="UQ_SMSMarks"),
    )

    id = Column(Integer, primary_key=True)
    exam_id = Column(Integer, ForeignKey("SMSExams.id"), nullable=False)
    student_id = Column(Integer, ForeignKey("SMSStudents.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("SMSSubjects.id"), nullable=False)
    marks_obtained = Column(Numeric(5, 2))
    is_absent = Column(Boolean, nullable=False, default=False)
    remarks = Column(String(200))
    entered_by = Column(Integer, ForeignKey("SMSUsers.id"))

    subject = relationship("Subject", lazy="joined")


# ------------------------------------------------------------- attendance
class Attendance(Base):
    __tablename__ = "SMSAttendance"
    __table_args__ = (UniqueConstraint("student_id", "date", name="UQ_SMSAttendance"),)

    id = Column(Integer, primary_key=True)
    student_id = Column(Integer, ForeignKey("SMSStudents.id"), nullable=False)
    class_id = Column(Integer, ForeignKey("SMSClasses.id"), nullable=False)
    date = Column(Date, nullable=False, index=True)
    status = Column(String(10), nullable=False)  # Present / Absent / Late / Leave
    remarks = Column(String(200))
    marked_by = Column(Integer, ForeignKey("SMSUsers.id"))


# --------------------------------------------------- learning & notices
class StudyMaterial(Base):
    __tablename__ = "SMSStudyMaterials"

    id = Column(Integer, primary_key=True)
    class_id = Column(Integer, ForeignKey("SMSClasses.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("SMSSubjects.id"), nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(String(500))
    file_name = Column(String(255))  # original name shown to users
    stored_name = Column(String(255))  # name on disk under API/uploads
    link_url = Column(String(500))
    uploaded_by = Column(Integer, ForeignKey("SMSUsers.id"), nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.now)

    school_class = relationship("SchoolClass", lazy="joined")
    subject = relationship("Subject", lazy="joined")
    uploader = relationship("User", lazy="joined")


class Assignment(Base):
    __tablename__ = "SMSAssignments"

    id = Column(Integer, primary_key=True)
    class_id = Column(Integer, ForeignKey("SMSClasses.id"), nullable=False)
    subject_id = Column(Integer, ForeignKey("SMSSubjects.id"), nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(String(1000))
    due_date = Column(Date, nullable=False)
    created_by = Column(Integer, ForeignKey("SMSUsers.id"), nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.now)

    school_class = relationship("SchoolClass", lazy="joined")
    subject = relationship("Subject", lazy="joined")
    creator = relationship("User", lazy="joined")


class Announcement(Base):
    __tablename__ = "SMSAnnouncements"

    id = Column(Integer, primary_key=True)
    title = Column(String(200), nullable=False)
    body = Column(String(2000), nullable=False)
    audience = Column(String(10), nullable=False, default="all")  # all / teacher / student
    created_by = Column(Integer, ForeignKey("SMSUsers.id"), nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.now)

    creator = relationship("User", lazy="joined")
