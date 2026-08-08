import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class DocumentRegisterIn(BaseModel):
    filename: str = Field(min_length=1, max_length=512)
    mime_type: str | None = None
    size_bytes: int | None = Field(default=None, ge=0)


class PresignOut(BaseModel):
    document_id: uuid.UUID
    upload_url: str


class DocumentOut(BaseModel):
    id: uuid.UUID
    filename: str
    mime_type: str | None
    size_bytes: int | None
    num_pages: int | None
    num_chunks: int | None
    status: str
    error: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
