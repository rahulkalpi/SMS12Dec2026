import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import declarative_base, sessionmaker

# Load settings from API/.env (like appsettings.json / user secrets in .NET)
load_dotenv(Path(__file__).resolve().parent / ".env")


def _require(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Missing required setting {name} in API/.env")
    return value


# SQL Server via ODBC. URL.create escapes special characters in the password
# (e.g. '@'), which would break a hand-built connection string.
SQLALCHEMY_DATABASE_URL = URL.create(
    "mssql+pyodbc",
    username=_require("DB_USER"),
    password=_require("DB_PASSWORD"),
    host=_require("DB_SERVER"),
    database=_require("DB_NAME"),
    query={
        "driver": os.getenv("DB_DRIVER", "ODBC Driver 17 for SQL Server"),
        "TrustServerCertificate": "yes",
        # Allow a new query while another result set is still open
        "MARS_Connection": "yes",
    },
)

# pool_recycle replaces connections older than 30 min (avoids stale sockets).
# No pool_pre_ping: it costs an extra network round-trip on every request.
engine = create_engine(SQLALCHEMY_DATABASE_URL, pool_recycle=1800, pool_size=10, max_overflow=10)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """FastAPI dependency: one DB session per request, always closed after."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
