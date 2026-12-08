"""PostgreSQL sessions. Startup never creates tables or runs migrations."""
from functools import lru_cache

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Session

from config import get_settings


class Base(DeclarativeBase):
    pass


@lru_cache
def get_engine():
    configured = get_settings().database_url
    if not configured:
        raise RuntimeError("DATABASE_URL is not configured")
    url = make_url(configured.get_secret_value())
    if url.get_backend_name() not in {"postgres", "postgresql"}:
        raise RuntimeError("DATABASE_URL must use PostgreSQL")
    return create_engine(
        url.set(drivername="postgresql+psycopg"), pool_pre_ping=True,
        pool_size=5, max_overflow=5,
        connect_args={"connect_timeout": 3, "options": "-c statement_timeout=5000 -c timezone=UTC"},
    )


def get_db():
    if not get_settings().database_url:
        raise HTTPException(status_code=503, detail="Database is not configured")
    with Session(get_engine()) as session:
        yield session
