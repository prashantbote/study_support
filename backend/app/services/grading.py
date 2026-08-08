"""Attempt grading: auto for MCQ, LLM-graded for free text; updates topic mastery
and appends revision tasks for weak topics."""

import logging
import re
import uuid
from datetime import date

from sqlalchemy import select

from app.db.base import utcnow
from app.db.models import (
    Answer,
    ExamAttempt,
    MockExam,
    PlanDay,
    PlanTask,
    Question,
    SyllabusTopic,
    TopicMastery,
)
from app.db.session import SyncSessionLocal
from app.llm.groq_client import complete_structured
from app.llm.prompts import build_grading_messages
from app.llm.schemas import GradeOut

logger = logging.getLogger(__name__)

WEAK_TOPIC_THRESHOLD = 50.0
REVISION_TASK_MINUTES = 30


def _normalize(text: str) -> str:
    return re.sub(r"\W+", " ", (text or "").strip().lower()).strip()


def grade_attempt(attempt_id: uuid.UUID) -> None:
    with SyncSessionLocal() as db:
        attempt = db.get(ExamAttempt, attempt_id)
        if attempt is None:
            raise ValueError("Attempt not found")
        exam = db.get(MockExam, attempt.exam_id)
        session_id = exam.session_id
        answers = db.scalars(select(Answer).where(Answer.attempt_id == attempt_id)).all()
        questions = {
            q.id: q for q in db.scalars(select(Question).where(Question.exam_id == exam.id)).all()
        }

        total_score = 0.0
        max_score = sum(q.points for q in questions.values())
        topic_pcts: dict[uuid.UUID, list[float]] = {}

        for answer in answers:
            question = questions.get(answer.question_id)
            if question is None:
                continue
            if question.qtype == "mcq":
                correct = _normalize(answer.response) == _normalize(question.correct_answer or "")
                answer.score = question.points if correct else 0.0
                answer.feedback = (
                    "Correct!" if correct else f"The correct answer is: {question.correct_answer}"
                )
            else:
                try:
                    grade = complete_structured(
                        build_grading_messages(
                            question.prompt,
                            question.correct_answer or "",
                            answer.response or "",
                            question.qtype,
                        ),
                        GradeOut,
                        tier="fast",
                        max_tokens=400,
                    )
                    answer.score = round(question.points * grade.score_pct / 100.0, 2)
                    answer.feedback = grade.feedback
                except Exception as e:
                    logger.warning("LLM grading failed for answer %s: %s", answer.id, e)
                    answer.score = 0.0
                    answer.feedback = "Automatic grading failed for this answer."
            total_score += answer.score or 0.0
            if question.topic_id:
                pct = (answer.score or 0.0) / question.points * 100.0
                topic_pcts.setdefault(question.topic_id, []).append(pct)

        attempt.score = round(total_score, 2)
        attempt.max_score = max_score
        attempt.submitted_at = attempt.submitted_at or utcnow()
        attempt.status = "graded"
        db.commit()

    _update_mastery_and_reschedule(session_id, topic_pcts)


def _update_mastery_and_reschedule(
    session_id: uuid.UUID, topic_pcts: dict[uuid.UUID, list[float]]
) -> None:
    weak_topics: list[uuid.UUID] = []
    with SyncSessionLocal() as db:
        for topic_id, pcts in topic_pcts.items():
            pct = sum(pcts) / len(pcts)
            mastery = (
                db.query(TopicMastery)
                .filter(TopicMastery.session_id == session_id, TopicMastery.topic_id == topic_id)
                .first()
            )
            if mastery is None:
                mastery = TopicMastery(session_id=session_id, topic_id=topic_id, score=pct, attempts=1)
                db.add(mastery)
            else:
                mastery.score = round(
                    (mastery.score * mastery.attempts + pct) / (mastery.attempts + 1), 1
                )
                mastery.attempts += 1
            if mastery.score < WEAK_TOPIC_THRESHOLD:
                weak_topics.append(topic_id)
        db.commit()

        # Feed weak topics back into the plan: add a revise task on the lightest upcoming day.
        if not weak_topics:
            return
        future_days = db.scalars(
            select(PlanDay)
            .where(PlanDay.session_id == session_id, PlanDay.date >= date.today())
            .order_by(PlanDay.date)
        ).all()
        if not future_days:
            return
        for topic_id in weak_topics:
            existing = (
                db.query(PlanTask)
                .filter(
                    PlanTask.session_id == session_id,
                    PlanTask.topic_id == topic_id,
                    PlanTask.type == "revise",
                    PlanTask.status == "pending",
                )
                .first()
            )
            if existing:
                continue
            topic = db.get(SyllabusTopic, topic_id)
            if topic is None:
                continue
            lightest = min(
                future_days,
                key=lambda d: sum(
                    t.minutes
                    for t in db.scalars(select(PlanTask).where(PlanTask.day_id == d.id)).all()
                ),
            )
            order = len(db.scalars(select(PlanTask).where(PlanTask.day_id == lightest.id)).all())
            db.add(
                PlanTask(
                    day_id=lightest.id,
                    session_id=session_id,
                    topic_id=topic_id,
                    type="revise",
                    title=f"Revise weak topic: {topic.title}"[:300],
                    description="Added automatically because your mock exam score on this topic was low.",
                    minutes=REVISION_TASK_MINUTES,
                    order_index=order,
                )
            )
        db.commit()
