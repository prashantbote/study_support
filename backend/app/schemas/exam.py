import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ExamCreateIn(BaseModel):
    topic_id: uuid.UUID | None = None
    exam_type: Literal["mcq", "mixed", "written", "interview"] = "mixed"
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    num_questions: int = Field(default=10, ge=3, le=25)
    duration_minutes: int = Field(default=30, ge=5, le=180)


class QuestionOut(BaseModel):
    """Question as shown while taking an exam - no answer/explanation."""

    id: uuid.UUID
    qtype: str
    prompt: str
    options: list | None
    difficulty: str
    points: float
    order_index: int

    model_config = {"from_attributes": True}


class ExamOut(BaseModel):
    id: uuid.UUID
    topic_id: uuid.UUID | None
    title: str
    exam_type: str
    difficulty: str
    num_questions: int
    duration_minutes: int
    status: str
    error: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class AnswerIn(BaseModel):
    question_id: uuid.UUID
    response: str


class SubmitIn(BaseModel):
    answers: list[AnswerIn]


class AnswerResultOut(BaseModel):
    question_id: uuid.UUID
    prompt: str
    qtype: str
    options: list | None
    response: str | None
    correct_answer: str | None
    explanation: str | None
    score: float | None
    points: float
    feedback: str | None


class AttemptOut(BaseModel):
    id: uuid.UUID
    exam_id: uuid.UUID
    started_at: datetime
    submitted_at: datetime | None
    score: float | None
    max_score: float
    status: str
    results: list[AnswerResultOut] | None = None

    model_config = {"from_attributes": True}
