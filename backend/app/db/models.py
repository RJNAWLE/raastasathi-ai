"""SQLAlchemy ORM models for RaastaSathi AI."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class StopRecord(Base):
    """Persisted transport stop record (verified or sample demo, strictly tagged)."""

    __tablename__ = "stops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    stop_id: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name_en: Mapped[str] = mapped_column(String(200))
    name_mr: Mapped[str] = mapped_column(String(200))
    name_hi: Mapped[str] = mapped_column(String(200), default="")
    area_en: Mapped[str] = mapped_column(String(200), default="")
    area_mr: Mapped[str] = mapped_column(String(200), default="")
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    aliases_json: Mapped[str] = mapped_column(Text, default="[]")
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    data_source: Mapped[str] = mapped_column(String(40), default="SAMPLE_DEMO")


class RouteRecord(Base):
    """Persisted transport route record (verified or sample demo, strictly tagged)."""

    __tablename__ = "routes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    route_id: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    display_code: Mapped[str] = mapped_column(String(60))
    name_en: Mapped[str] = mapped_column(String(250))
    name_mr: Mapped[str] = mapped_column(String(250))
    name_hi: Mapped[str] = mapped_column(String(250), default="")
    stops_json: Mapped[str] = mapped_column(Text)
    bidirectional: Mapped[bool] = mapped_column(Boolean, default=True)
    avg_segment_minutes: Mapped[int] = mapped_column(Integer, default=7)
    verified_fare_inr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    data_source: Mapped[str] = mapped_column(String(40), default="SAMPLE_DEMO")


class QueryLog(Base):
    """Non-PII telemetry log for journey queries and data integrity audits."""

    __tablename__ = "query_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    language: Mapped[str] = mapped_column(String(16), default="mr-IN")
    intent: Mapped[str] = mapped_column(String(40), default="unknown")
    origin_stop_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    destination_stop_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    data_source_used: Mapped[str] = mapped_column(String(40), default="SAMPLE_DEMO")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
