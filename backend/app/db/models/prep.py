import uuid
from datetime import date

from sqlalchemy import Date, Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDMixin


class PrepSession(Base, UUIDMixin, TimestampMixin):
    """A study/prep 'project': one exam or one interview the student prepares for."""

    __tablename__ = "prep_sessions"

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    mode: Mapped[str] = mapped_column(String(20), nullable=False)  # exam | interview
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    subject: Mapped[str | None] = mapped_column(String(200))  # subject or target role
    # exam: pass | medium | top ; interview: junior | mid | senior
    target_level: Mapped[str] = mapped_column(String(20), nullable=False)
    daily_hours: Mapped[float] = mapped_column(Float, nullable=False)
    days_remaining: Mapped[int] = mapped_column(Integer, nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    source_mode: Mapped[str] = mapped_column(String(20), nullable=False)  # docs_only | docs_plus_web
    # created -> ingesting -> extracting_syllabus -> planning -> ready | error
    status: Mapped[str] = mapped_column(String(30), default="created", nullable=False)
    status_detail: Mapped[str | None] = mapped_column(Text)


class WebSource(Base, UUIDMixin, TimestampMixin):
    """Cached external web results (Tavily) attached to a prep session."""

    __tablename__ = "web_sources"

    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("prep_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    topic_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("syllabus_topics.id", ondelete="SET NULL")
    )
    url: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str | None] = mapped_column(Text)
    snippet: Mapped[str | None] = mapped_column(Text)
    query: Mapped[str | None] = mapped_column(Text)
    extra: Mapped[dict | None] = mapped_column(JSONB)
