import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field


class SessionCreate(BaseModel):
    mode: Literal["exam", "interview"]
    title: str = Field(min_length=1, max_length=200)
    subject: str | None = Field(default=None, max_length=200)
    target_level: Literal["pass", "medium", "top", "junior", "mid", "senior"]
    daily_hours: float = Field(gt=0, le=16)
    days_remaining: int = Field(ge=1, le=365)
    source_mode: Literal["docs_only", "docs_plus_web"]


class SessionOut(BaseModel):
    id: uuid.UUID
    mode: str
    title: str
    subject: str | None
    target_level: str
    daily_hours: float
    days_remaining: int
    start_date: date
    source_mode: str
    status: str
    status_detail: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
