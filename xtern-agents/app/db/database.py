import os
import urllib.parse
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from dotenv import load_dotenv

load_dotenv()

# ─── Database URL ────────────────────────────────────────────────────────────
# Priority 1: Individual components (DB_HOST, DB_USER, DB_PASSWORD, DB_PORT, DB_NAME)
#   Use these on Render — the password may contain special chars (@, ;, /)
#   that break URL parsing when embedded in DATABASE_URL directly.
#   This code URL-encodes the password safely in Python.
#
# Priority 2: DATABASE_URL — full connection string (local dev / simple passwords)
#
# Priority 3: SQLite fallback (local dev, no Supabase project)

_db_host     = os.getenv("DB_HOST", "")
_db_user     = os.getenv("DB_USER", "")
_db_password = os.getenv("DB_PASSWORD", "")
_db_port     = os.getenv("DB_PORT", "6543")
_db_name     = os.getenv("DB_NAME", "postgres")

if _db_host and _db_user and _db_password:
    _encoded_pw  = urllib.parse.quote(_db_password, safe="")
    DATABASE_URL = f"postgresql://{_db_user}:{_encoded_pw}@{_db_host}:{_db_port}/{_db_name}"
else:
    DATABASE_URL = os.getenv("DATABASE_URL", "")

if DATABASE_URL:
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
    )
else:
    SQLITE_PATH = os.getenv("SQLITE_PATH", "decision_logs.sqlite3")
    engine = create_engine(
        f"sqlite:///{SQLITE_PATH}",
        connect_args={"check_same_thread": False},
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass
