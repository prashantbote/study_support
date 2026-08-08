import uuid
from datetime import date, datetime

from pydantic import BaseModel


class TopicOut(BaseModel):
    id: uuid.UUID
    parent_id: uuid.UUID | None
    title: str
    summary: str | None
    difficulty: str
    est_minutes: int
    order_index: int

    model_config = {"from_attributes": True}


class TaskOut(BaseModel):
    id: uuid.UUID
    day_id: uuid.UUID
    topic_id: uuid.UUID | None
    type: str
    title: str
    description: str | None
    minutes: int
    order_index: int
    status: str
    completed_at: datetime | None

    model_config = {"from_attributes": True}


class DayOut(BaseModel):
    id: uuid.UUID
    day_index: int
    date: date
    total_minutes: int
    focus: str | None
    tasks: list[TaskOut] = []

    model_config = {"from_attributes": True}


class TaskUpdateIn(BaseModel):
    status: str | None = None
    day_id: uuid.UUID | None = None


class NoteOut(BaseModel):
    id: uuid.UUID
    task_id: uuid.UUID
    topic_id: uuid.UUID | None
    content_md: str | None
    citations: list | None
    web_links: list | None
    status: str
    error: str | None

    model_config = {"from_attributes": True}


class MasteryOut(BaseModel):
    topic_id: uuid.UUID
    topic_title: str
    score: float
    attempts: int
