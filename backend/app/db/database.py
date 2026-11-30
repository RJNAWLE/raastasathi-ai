"""Database engine and session management with automatic SQLite fallback."""

import logging
from typing import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import BASE_DIR, get_settings

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """SQLAlchemy declarative base."""


def _build_engine():
    settings = get_settings()
    url = settings.database_url.strip() or f"sqlite:///{(BASE_DIR / 'raastasathi_local.db').as_posix()}"
    if not url.startswith("sqlite"):
        try:
            eng = create_engine(url, pool_pre_ping=True, future=True)
            with eng.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Connected to primary database.")
            return eng, "postgresql"
        except Exception as exc:
            logger.warning("Primary database unavailable (%s). Falling back to SQLite.", exc)
            fallback_url = f"sqlite:///{(BASE_DIR / 'raastasathi_local.db').as_posix()}"
            eng = create_engine(fallback_url, connect_args={"check_same_thread": False}, future=True)
            return eng, "sqlite_fallback"

    eng = create_engine(url, connect_args={"check_same_thread": False}, future=True)
    return eng, "sqlite"


engine, database_backend = _build_engine()
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, class_=Session)


def init_db() -> None:
    """Create database tables if they do not exist."""
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a DB session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
