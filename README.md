# SchoolDesk — School Management System

A web application for running a school, with separate portals for three roles:

- **Admin** — students, teachers and user accounts; classes, subjects, subject allocation, timetable and academic years; exams and result publishing; attendance reports; fee structures and fee collection; announcements.
- **Teacher** — dashboard, my classes, timetable, attendance marking, marks entry, study material uploads, assignments, profile.
- **Student** — home, academics (timetable, subjects, assignments), exam report, results, attendance calendar, study material, fee payment, update details.

| Part | Folder | Stack |
| --- | --- | --- |
| API | [`API/`](API) | Python 3.13, FastAPI, SQLAlchemy, SQL Server (pyodbc), JWT auth |
| UI | [`UI/`](UI) | React 19, Vite, React Router, axios, lucide-react icons |

## Prerequisites

- Python 3.13
- Node.js 20 or newer
- [Microsoft ODBC Driver 17 for SQL Server](https://learn.microsoft.com/sql/connect/odbc/download-odbc-driver-for-sql-server)
- A SQL Server database the API can create tables in

## 1. Set up the API

```powershell
cd API
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Fill in `API/.env`:

| Setting | Meaning |
| --- | --- |
| `DB_SERVER` | SQL Server host or IP |
| `DB_NAME` | Database name |
| `DB_USER` / `DB_PASSWORD` | SQL login |
| `DB_DRIVER` | ODBC driver name (default `ODBC Driver 17 for SQL Server`) |
| `JWT_SECRET_KEY` | Long random string used to sign login tokens |

Generate a JWT key with:

```powershell
.\venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

> `.env` holds credentials and is git-ignored. Never commit it.

## 2. Run the API

Always use the venv's Python. The global Python may have an incompatible `bcrypt`.

```powershell
cd API
.\venv\Scripts\python.exe main.py
```

The API runs on http://127.0.0.1:8001 with interactive docs at http://127.0.0.1:8001/docs.
On startup it creates any missing tables. All tables are prefixed **`SMS`** (e.g. `SMSUsers`, `SMSStudents`, `SMSFeePayments`), so they can live safely in a shared database. The API never touches tables without that prefix.

## 3. Load demo data (optional)

```powershell
cd API
.\venv\Scripts\python.exe seed_demo.py
```

This creates an academic year, 3 classes, 6 subjects, 4 teachers, 15 students, a timetable, fees, exams, marks, attendance, study material and announcements. It only runs on an empty school.

| Role | Username | Password |
| --- | --- | --- |
| Admin | `admin` (created if missing) | `Pass@123` |
| Teachers | `T001` … `T004` | `Teacher@123` |
| Students | `ADM2026001` … `ADM2026015` | `Student@123` |

> **Change these passwords** before the system is used for real.
> `seed_demo.py --reset` **deletes all school data and every non-admin login** before re-seeding. Never run it against a database with real records.

## 4. Run the UI

```powershell
cd UI
npm install
npm run dev
```

Open http://localhost:5173. The UI calls the API at `http://127.0.0.1:8001`. To point it elsewhere, create `UI/.env.local` with:

```
VITE_API_URL=http://your-api-host:8001
```

If the UI runs on another origin, add it to `origins` in [`API/main.py`](API/main.py) (CORS).

## Project layout

```
API/
  main.py            app, CORS, router registration
  database.py        SQL Server connection (reads .env)
  models.py          SMS* tables
  schemas.py         request validation
  auth.py            password hashing, JWT, role checks
  helpers.py         serializers, grade/fee/attendance calculations (batched queries)
  routers/           auth, users, common, admin, teacher, student endpoints
  seed_demo.py       demo data loader
UI/src/
  api/axios.js       API client (adds the token, handles expired sessions)
  components/        layout, sidebar navigation, CrudPage, timetable grid, UI kit
  pages/admin|teacher|student|common/
```

## Notes

- **Fee payment is simulated.** `POST /api/student/fees/pay` records a successful payment without charging anything. Connect a real gateway (Razorpay, PayU, Stripe…) before going live.
- **Uploaded study material** is stored on disk in `API/uploads/` (git-ignored) and is not backed up automatically.
- **Performance depends on database latency.** Each query is one network round-trip, so host the API close to the SQL Server. Endpoints batch their queries for this reason; keep new code free of per-row queries.
