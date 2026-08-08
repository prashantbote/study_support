import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select

from app.core.deps import DB, CurrentUser, get_owned_session
from app.db.base import utcnow
from app.db.models import Answer, ExamAttempt, MockExam, PrepSession, Question, SyllabusTopic
from app.schemas.exam import (
    AnswerResultOut,
    AttemptOut,
    ExamCreateIn,
    ExamOut,
    QuestionOut,
    SubmitIn,
)
from app.workers.celery_app import celery_app

router = APIRouter(tags=["exams"])


@router.post(
    "/sessions/{session_id}/exams", response_model=ExamOut, status_code=status.HTTP_201_CREATED
)
async def create_exam(
    payload: ExamCreateIn, db: DB, session: PrepSession = Depends(get_owned_session)
) -> ExamOut:
    title = "Full mock " + ("interview" if session.mode == "interview" else "exam")
    if payload.topic_id:
        topic = await db.get(SyllabusTopic, payload.topic_id)
        if topic is None or topic.session_id != session.id:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Invalid topic")
        title = f"Mock: {topic.title}"
    exam = MockExam(
        session_id=session.id,
        topic_id=payload.topic_id,
        title=title,
        exam_type=payload.exam_type,
        difficulty=payload.difficulty,
        num_questions=payload.num_questions,
        duration_minutes=payload.duration_minutes,
        status="generating",
    )
    db.add(exam)
    await db.commit()
    await db.refresh(exam)
    celery_app.send_task("generate_exam", args=[str(exam.id)])
    return ExamOut.model_validate(exam)


@router.get("/sessions/{session_id}/exams", response_model=list[ExamOut])
async def list_exams(db: DB, session: PrepSession = Depends(get_owned_session)) -> list[ExamOut]:
    exams = await db.scalars(
        select(MockExam).where(MockExam.session_id == session.id).order_by(MockExam.created_at.desc())
    )
    return [ExamOut.model_validate(e) for e in exams]


async def _get_owned_exam(exam_id: uuid.UUID, user_id: uuid.UUID, db) -> MockExam:
    exam = await db.get(MockExam, exam_id)
    if exam is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Exam not found")
    session = await db.get(PrepSession, exam.session_id)
    if session is None or session.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Exam not found")
    return exam


@router.get("/exams/{exam_id}", response_model=ExamOut)
async def get_exam(exam_id: uuid.UUID, user: CurrentUser, db: DB) -> ExamOut:
    exam = await _get_owned_exam(exam_id, user.id, db)
    return ExamOut.model_validate(exam)


@router.get("/exams/{exam_id}/questions", response_model=list[QuestionOut])
async def get_exam_questions(exam_id: uuid.UUID, user: CurrentUser, db: DB) -> list[QuestionOut]:
    exam = await _get_owned_exam(exam_id, user.id, db)
    if exam.status != "ready":
        raise HTTPException(status.HTTP_409_CONFLICT, "Exam is not ready yet")
    questions = await db.scalars(
        select(Question).where(Question.exam_id == exam.id).order_by(Question.order_index)
    )
    return [QuestionOut.model_validate(q) for q in questions]


@router.post(
    "/exams/{exam_id}/attempts", response_model=AttemptOut, status_code=status.HTTP_201_CREATED
)
async def start_attempt(exam_id: uuid.UUID, user: CurrentUser, db: DB) -> AttemptOut:
    exam = await _get_owned_exam(exam_id, user.id, db)
    if exam.status != "ready":
        raise HTTPException(status.HTTP_409_CONFLICT, "Exam is not ready yet")
    attempt = ExamAttempt(exam_id=exam.id, user_id=user.id, started_at=utcnow())
    db.add(attempt)
    await db.commit()
    await db.refresh(attempt)
    return AttemptOut.model_validate(attempt)


@router.post("/attempts/{attempt_id}/submit", response_model=AttemptOut)
async def submit_attempt(
    attempt_id: uuid.UUID, payload: SubmitIn, user: CurrentUser, db: DB
) -> AttemptOut:
    attempt = await db.get(ExamAttempt, attempt_id)
    if attempt is None or attempt.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Attempt not found")
    if attempt.status != "in_progress":
        raise HTTPException(status.HTTP_409_CONFLICT, "Attempt already submitted")
    question_ids = set(
        (await db.scalars(select(Question.id).where(Question.exam_id == attempt.exam_id))).all()
    )
    for answer in payload.answers:
        if answer.question_id not in question_ids:
            continue
        db.add(
            Answer(
                attempt_id=attempt.id,
                question_id=answer.question_id,
                response=answer.response,
            )
        )
    attempt.status = "grading"
    attempt.submitted_at = utcnow()
    await db.commit()
    await db.refresh(attempt)
    celery_app.send_task("grade_attempt", args=[str(attempt.id)])
    return AttemptOut.model_validate(attempt)


@router.get("/attempts/{attempt_id}", response_model=AttemptOut)
async def get_attempt(attempt_id: uuid.UUID, user: CurrentUser, db: DB) -> AttemptOut:
    attempt = await db.get(ExamAttempt, attempt_id)
    if attempt is None or attempt.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Attempt not found")
    out = AttemptOut.model_validate(attempt)
    if attempt.status == "graded":
        rows = (
            await db.execute(
                select(Answer, Question)
                .join(Question, Question.id == Answer.question_id)
                .where(Answer.attempt_id == attempt.id)
                .order_by(Question.order_index)
            )
        ).all()
        out.results = [
            AnswerResultOut(
                question_id=q.id,
                prompt=q.prompt,
                qtype=q.qtype,
                options=q.options,
                response=a.response,
                correct_answer=q.correct_answer,
                explanation=q.explanation,
                score=a.score,
                points=q.points,
                feedback=a.feedback,
            )
            for a, q in rows
        ]
    return out
