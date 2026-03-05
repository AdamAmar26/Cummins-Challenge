import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from dotenv import load_dotenv

load_dotenv()

# ─── Database URL ─────────────────────────────────────────────────────────────
# Supabase PostgreSQL (preferred) — set DATABASE_URL to the Supabase
# "Transaction mode" connection string from the Supabase dashboard.
# Falls back to SQLite for local dev without a Supabase project.
#
# Supabase format:
#   postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres
# Direct Postgres (IPv4):
#   postgresql+psycopg2://postgres:[password]@db.[ref].supabase.co:5432/postgres
DATABASE_URL = os.getenv("DATABASE_URL", "")

if DATABASE_URL:
    # asyncpg / psycopg2 require no SQLite connect_args
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,     # validate connections before use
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
