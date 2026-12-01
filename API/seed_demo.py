"""Fill the SMS* tables with demo data so every screen has something to show.

Usage (from the API folder, with the venv):
    .\\venv\\Scripts\\python.exe seed_demo.py           # only runs on an empty school
    .\\venv\\Scripts\\python.exe seed_demo.py --reset   # wipes all SMS data except admin logins, then seeds

Demo logins created:
    teachers  T001..T004              password Teacher@123
    students  ADM2026001..ADM2026015  password Student@123
"""

import random
import sys
from datetime import date, datetime, timedelta

import models
from auth import hash_password
from database import SessionLocal, engine

random.seed(42)
TODAY = date.today()


def wipe(db):
    """Delete all SMS data in dependency order, keeping admin users."""
    for model in (
        models.FeePayment, models.Mark, models.Attendance, models.StudyMaterial, models.Assignment,
        models.Announcement, models.Exam, models.FeeStructure, models.TimetableEntry, models.ClassSubject,
        models.Student,
    ):
        db.query(model).delete()
    db.query(models.SchoolClass).update({models.SchoolClass.class_teacher_id: None})
    db.query(models.Teacher).delete()
    db.query(models.SchoolClass).delete()
    db.query(models.Subject).delete()
    db.query(models.AcademicYear).delete()
    db.query(models.User).filter(models.User.role != "admin").delete()
    db.commit()


def school_days(start: date, end: date):
    d = start
    while d <= end:
        if d.isoweekday() <= 6:  # Monday..Saturday
            yield d
        d += timedelta(days=1)


def main():
    models.Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    if "--reset" in sys.argv:
        wipe(db)
    elif db.query(models.SchoolClass).first():
        print("School data already exists. Run with --reset to wipe and re-seed.")
        return

    admin = db.query(models.User).filter_by(role="admin").first()
    if admin is None:
        admin = models.User(username="admin", full_name="Administrator", role="admin",
                            hashed_password=hash_password("Pass@123"))
        db.add(admin)
        db.flush()

    # ---------------------------------------------------------- master data
    year = models.AcademicYear(name="2026-27", start_date=date(2026, 4, 1), end_date=date(2027, 3, 31), is_current=True)
    db.add(year)

    subjects = {
        code: models.Subject(code=code, name=name)
        for code, name in [
            ("ENG", "English"), ("MATH", "Mathematics"), ("SCI", "Science"),
            ("SST", "Social Studies"), ("HIN", "Hindi"), ("COMP", "Computer Science"),
        ]
    }
    db.add_all(subjects.values())

    teacher_data = [
        ("T001", "Anita Sharma", "F", "M.Sc. Mathematics, B.Ed.", ["MATH", "COMP"]),
        ("T002", "Rajesh Kumar", "M", "M.A. English, B.Ed.", ["ENG", "HIN"]),
        ("T003", "Priya Nair", "F", "M.Sc. Physics, B.Ed.", ["SCI"]),
        ("T004", "Vikram Singh", "M", "M.A. History, B.Ed.", ["SST"]),
    ]
    teachers, teaches = {}, {}
    for emp, name, gender, qual, subs in teacher_data:
        user = models.User(username=emp, full_name=name, role="teacher", hashed_password=hash_password("Teacher@123"))
        db.add(user)
        db.flush()
        t = models.Teacher(
            user_id=user.id, employee_no=emp, gender=gender, qualification=qual,
            email=f"{name.split()[0].lower()}@school.edu", phone=f"98100{random.randint(10000, 99999)}",
            joining_date=date(2020 + random.randint(0, 5), random.randint(1, 12), 1),
        )
        db.add(t)
        teachers[emp] = t
        for s in subs:
            teaches[s] = t
    db.flush()

    classes = []
    for i, (name, ct) in enumerate([("Grade 6", "T002"), ("Grade 7", "T001"), ("Grade 8", "T003")]):
        c = models.SchoolClass(name=name, section="A", room=f"R-10{i + 1}", class_teacher_id=teachers[ct].id)
        db.add(c)
        classes.append(c)
    db.flush()

    for c in classes:
        for code, subj in subjects.items():
            db.add(models.ClassSubject(class_id=c.id, subject_id=subj.id, teacher_id=teaches[code].id))

    # Timetable: 6 periods, Monday..Saturday (Saturday 4 periods)
    slots = [("08:30", "09:15"), ("09:15", "10:00"), ("10:15", "11:00"), ("11:00", "11:45"), ("12:30", "13:15"), ("13:15", "14:00")]
    codes = list(subjects)
    for ci, c in enumerate(classes):
        for day in range(1, 7):
            for p, (st, et) in enumerate(slots[: 4 if day == 6 else 6], start=1):
                code = codes[(day + p + ci * 2) % len(codes)]
                db.add(models.TimetableEntry(
                    class_id=c.id, day_of_week=day, period=p, start_time=st, end_time=et,
                    subject_id=subjects[code].id, teacher_id=teaches[code].id,
                ))

    # -------------------------------------------------------------- students
    first = ["Aarav", "Diya", "Vihaan", "Ananya", "Arjun", "Ishita", "Kabir", "Meera", "Rohan", "Saanvi",
             "Aditya", "Kavya", "Reyansh", "Tara", "Neel"]
    last = ["Gupta", "Patel", "Reddy", "Iyer", "Mehta", "Joshi", "Verma", "Das", "Kapoor", "Rao"]
    students, n = [], 0
    for ci, c in enumerate(classes):
        for roll in range(1, 6):
            n += 1
            adm = f"ADM2026{n:03d}"
            fname, lname = first[n - 1], random.choice(last)
            user = models.User(username=adm, full_name=f"{fname} {lname}", role="student",
                               hashed_password=hash_password("Student@123"))
            db.add(user)
            db.flush()
            s = models.Student(
                user_id=user.id, admission_no=adm, class_id=c.id, roll_no=roll,
                dob=date(2015 - ci, random.randint(1, 12), random.randint(1, 28)),
                gender="F" if fname in {"Diya", "Ananya", "Ishita", "Meera", "Saanvi", "Kavya", "Tara"} else "M",
                blood_group=random.choice(["A+", "B+", "O+", "AB+", "O-"]),
                email=f"{fname.lower()}.{lname.lower()}@mail.com", phone=f"99{random.randint(10000000, 99999999)}",
                address=f"{random.randint(1, 200)}, Sector {random.randint(1, 60)}, Noida",
                guardian_name=f"{random.choice(['Suresh', 'Ramesh', 'Mahesh', 'Sunil', 'Anil'])} {lname}",
                guardian_relation="Father", guardian_phone=f"98{random.randint(10000000, 99999999)}",
                admission_date=date(2026, 4, 1),
            )
            db.add(s)
            students.append(s)
    db.flush()

    # ------------------------------------------------------------------ fees
    fee_plan = [
        ("Term 1 Tuition", 18000, date(2026, 4, 30)),
        ("Term 2 Tuition", 18000, date(2026, 10, 31)),
        ("Annual Transport", 9600, date(2026, 12, 15)),
        ("Exam Fee", 2500, date(2027, 1, 15)),
    ]
    structures = {}
    for ci, c in enumerate(classes):
        for fee_type, amount, due in fee_plan:
            fs = models.FeeStructure(academic_year_id=year.id, class_id=c.id, fee_type=fee_type,
                                     amount=amount + ci * 1000 if "Tuition" in fee_type else amount,
                                     due_date=due, description=f"{fee_type} for {year.name}")
            db.add(fs)
            structures[(c.id, fee_type)] = fs
    db.flush()

    ref = 0
    for i, s in enumerate(students):
        t1 = structures[(s.class_id, "Term 1 Tuition")]
        t2 = structures[(s.class_id, "Term 2 Tuition")]
        plan = [(t1, float(t1.amount), datetime(2026, 4, random.randint(5, 28), 11, 0))]
        if i % 3 == 0:
            plan.append((t2, float(t2.amount), datetime(2026, 10, random.randint(2, 29), 12, 30)))
        elif i % 3 == 1:
            plan.append((t2, float(t2.amount) / 2, datetime(2026, 11, random.randint(1, 20), 15, 10)))
        for fs, amt, when in plan:
            ref += 1
            db.add(models.FeePayment(student_id=s.id, fee_structure_id=fs.id, amount=amt,
                                     method=random.choice(["UPI", "Card", "NetBanking", "Cash"]),
                                     reference=f"DEMO-{ref:05d}", paid_at=when, recorded_by=admin.id))

    # ----------------------------------------------------------------- exams
    exam_plan = [
        ("Unit Test 1", date(2026, 7, 14), date(2026, 7, 18), 50, 17, True),
        ("Mid Term", date(2026, 9, 21), date(2026, 9, 30), 100, 33, True),
        ("Unit Test 2", date(2026, 11, 23), date(2026, 11, 27), 50, 17, False),
        ("Final Exam", date(2027, 3, 1), date(2027, 3, 14), 100, 33, False),
    ]
    for c in classes:
        ability = {s.id: random.uniform(0.45, 0.95) for s in students if s.class_id == c.id}
        for name, sd, ed, mx, pm, published in exam_plan:
            exam = models.Exam(academic_year_id=year.id, class_id=c.id, name=name, start_date=sd, end_date=ed,
                               max_marks=mx, pass_marks=pm, is_published=published)
            db.add(exam)
            db.flush()
            if ed > TODAY:
                continue
            for sid, ab in ability.items():
                for code, subj in subjects.items():
                    # Unit Test 2 is mid-way: only some subjects marked so far
                    if not published and code in ("SST", "HIN"):
                        continue
                    absent = random.random() < 0.02
                    score = None if absent else round(min(mx, max(0, random.gauss(ab * mx, mx * 0.08))))
                    db.add(models.Mark(exam_id=exam.id, student_id=sid, subject_id=subj.id,
                                       marks_obtained=score, is_absent=absent, entered_by=teaches[code].user_id))

    # ------------------------------------------------------------ attendance
    start = TODAY - timedelta(days=45)
    for s in students:
        homeroom_teacher = next(t for t in teachers.values() if t.id == next(c.class_teacher_id for c in classes if c.id == s.class_id))
        for d in school_days(start, TODAY - timedelta(days=1)):
            r = random.random()
            status = "Present" if r < 0.86 else "Absent" if r < 0.93 else "Late" if r < 0.97 else "Leave"
            db.add(models.Attendance(student_id=s.id, class_id=s.class_id, date=d, status=status,
                                     marked_by=homeroom_teacher.user_id))

    # ------------------------------------------------- materials & homework
    topics = {
        "MATH": ["Fractions and Decimals - Notes", "Algebra Practice Worksheet"],
        "SCI": ["Light and Shadows - Chapter Summary", "Science Lab Safety Rules"],
        "ENG": ["Grammar: Tenses Cheat Sheet", "Reading Comprehension Set 3"],
        "SST": ["Indian Rivers Map Activity"],
        "COMP": ["Introduction to Scratch Programming"],
    }
    for c in classes:
        for code, titles in topics.items():
            for k, title in enumerate(titles):
                db.add(models.StudyMaterial(
                    class_id=c.id, subject_id=subjects[code].id, title=title,
                    description=f"{subjects[code].name} resource for {c.name}.",
                    link_url=f"https://example.com/materials/{code.lower()}-{k + 1}",
                    uploaded_by=teaches[code].user_id,
                    created_at=datetime.combine(TODAY - timedelta(days=random.randint(1, 40)), datetime.min.time()) + timedelta(hours=10),
                ))
        for code, title, days in [("MATH", "Exercise 4.2 - Questions 1 to 10", 3),
                                  ("ENG", "Essay: My Favourite Festival (200 words)", 5),
                                  ("SCI", "Draw and label the human eye", 7),
                                  ("SST", "Project: Water conservation poster", -4)]:
            db.add(models.Assignment(class_id=c.id, subject_id=subjects[code].id, title=title,
                                     description=f"Submit in class. Subject: {subjects[code].name}.",
                                     due_date=TODAY + timedelta(days=days), created_by=teaches[code].user_id))

    for title, body, aud, days in [
        ("Winter vacation schedule", "School will remain closed from 25 Dec to 5 Jan for winter break.", "all", 2),
        ("Unit Test 2 marks entry", "Please complete Unit Test 2 marks entry by 5 December.", "teacher", 1),
        ("Annual Sports Day", "Sports Day will be held on 12 December. Students must wear house colours.", "student", 4),
    ]:
        db.add(models.Announcement(title=title, body=body, audience=aud, created_by=admin.id,
                                   created_at=datetime.now() - timedelta(days=days)))

    db.commit()
    print(f"Seeded: {len(classes)} classes, {len(teachers)} teachers, {len(students)} students, "
          f"{len(subjects)} subjects, fees, exams, marks, attendance, materials, assignments.")
    db.close()


if __name__ == "__main__":
    main()
