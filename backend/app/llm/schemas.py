"""Pydantic models that Groq JSON-mode outputs are validated against."""

from typing import Literal

from pydantic import BaseModel, Field


class TopicNode(BaseModel):
    title: str
    summary: str = ""
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    est_minutes: int = Field(default=60, ge=5, le=2000)
    subtopics: list["TopicNode"] = []


class SyllabusOut(BaseModel):
    topics: list[TopicNode]


class PlanTaskGen(BaseModel):
    topic: str = Field(description="Exact title of one syllabus topic, or empty for general tasks")
    type: Literal["read", "practice", "revise", "mock"]
    title: str
    description: str = ""
    minutes: int = Field(ge=10, le=480)


class PlanDayGen(BaseModel):
    day_index: int = Field(ge=1)
    focus: str = ""
    tasks: list[PlanTaskGen]


class PlanOut(BaseModel):
    days: list[PlanDayGen]


class QuestionGen(BaseModel):
    qtype: Literal["mcq", "short", "long", "coding", "behavioral"]
    prompt: str
    options: list[str] | None = Field(
        default=None, description="Exactly 4 options for mcq, null otherwise"
    )
    correct_answer: str = Field(
        description="For mcq: the exact text of the correct option. Otherwise a model answer."
    )
    explanation: str = ""
    difficulty: Literal["easy", "medium", "hard"] = "medium"


class ExamGenOut(BaseModel):
    questions: list[QuestionGen]


class GradeOut(BaseModel):
    score_pct: float = Field(ge=0, le=100, description="0-100 score for the answer")
    feedback: str = Field(description="Short, encouraging, specific feedback")
