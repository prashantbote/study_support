import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class ChatCreateIn(BaseModel):
    title: str | None = None


class ChatOut(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    title: str
    created_at: datetime

    model_config = {"from_attributes": True}


class MessageOut(BaseModel):
    id: uuid.UUID
    role: str
    content: str
    citations: list | None
    web_sources: list | None
    created_at: datetime

    model_config = {"from_attributes": True}


class AskIn(BaseModel):
    content: str = Field(min_length=1, max_length=8000)
