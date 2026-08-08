import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDMixin, utcnow


class SyllabusTopic(Base, UUIDMixin):
    __tablename__ = "syllabus_topics"

    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("prep_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    parent_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("syllabus_topics.id", ondelete="CASCADE")
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    summary: Mapped[str | None] = mapped_column(Text)
    difficulty: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)
    est_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    source_chunk_ids: Mapped[list | None] = mapped_column(JSONB)


class PlanDay(Base, UUIDMixin):
    __tablename__ = "plan_days"

    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("prep_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    day_index: Mapped[int] = mapped_column(Integer, nullable=False)  # 1-based
    date: Mapped[date] = mapped_column(Date, nullable=False)
    total_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    focus: Mapped[str | None] = mapped_column(Text)  # short LLM-written theme for the day

    __table_args__ = (UniqueConstraint("session_id", "day_index", name="uq_plan_days_session_day"),)


class PlanTask(Base, UUIDMixin):
    __tablename__ = "plan_tasks"

    day_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("plan_days.id", ondelete="CASCADE"), index=True, nullable=False
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("prep_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    topic_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("syllabus_topics.id", ondelete="SET NULL")
    )
    type: Mapped[str] = mapped_column(String(20), nullable=False)  # read | practice | revise | mock
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    minutes: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class StudyNote(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "study_notes"

    task_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("plan_tasks.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("prep_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    topic_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("syllabus_topics.id", ondelete="SET NULL")
    )
    content_md: Mapped[str | None] = mapped_column(Text)
    # [{"n": 1, "document": "...", "page": 3, "chunk_id": "..."}]
    citations: Mapped[list | None] = mapped_column(JSONB)
    web_links: Mapped[list | None] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    error: Mapped[str | None] = mapped_column(Text)


class TopicMastery(Base, UUIDMixin):
    __tablename__ = "topic_mastery"

    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("prep_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    topic_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("syllabus_topics.id", ondelete="CASCADE"), nullable=False
    )
    score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)  # 0-100
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    __table_args__ = (UniqueConstraint("session_id", "topic_id", name="uq_topic_mastery_session_topic"),)
