import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select

from app.core.deps import DB, CurrentUser, get_owned_session
from app.db.models import (
    Document,
    ExamAttempt,
    MockExam,
    PlanDay,
    PlanTask,
    PrepSession,
    SyllabusTopic,
    TopicMastery,
)
from app.schemas.plan import MasteryOut
from app.schemas.session import SessionCreate, SessionOut
from app.workers.celery_app import celery_app

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.post("", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
async def create_session(payload: SessionCreate, user: CurrentUser, db: DB) -> SessionOut:
    valid_levels = {"exam": {"pass", "medium", "top"}, "interview": {"junior", "mid", "senior"}}
    if payload.target_level not in valid_levels[payload.mode]:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            f"target_level must be one of {sorted(valid_levels[payload.mode])} for {payload.mode} mode",
        )
    session = PrepSession(
        user_id=user.id,
        mode=payload.mode,
        title=payload.title.strip(),
        subject=payload.subject,
        target_level=payload.target_level,
        daily_hours=payload.daily_hours,
        days_remaining=payload.days_remaining,
        start_date=date.today(),
        source_mode=payload.source_mode,
        status="created",
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return SessionOut.model_validate(session)


@router.get("", response_model=list[SessionOut])
async def list_sessions(user: CurrentUser, db: DB) -> list[SessionOut]:
    sessions = await db.scalars(
        select(PrepSession)
        .where(PrepSession.user_id == user.id)
        .order_by(PrepSession.created_at.desc())
    )
    return [SessionOut.model_validate(s) for s in sessions]


@router.get("/{session_id}", response_model=SessionOut)
async def get_session(session: PrepSession = Depends(get_owned_session)) -> SessionOut:
    return SessionOut.model_validate(session)


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(db: DB, session: PrepSession = Depends(get_owned_session)) -> None:
    await db.delete(session)
    await db.commit()


@router.post("/{session_id}/generate", response_model=SessionOut)
async def generate(db: DB, session: PrepSession = Depends(get_owned_session)) -> SessionOut:
    """Kick off syllabus extraction + plan generation once materials are uploaded."""
    doc_count = await db.scalar(
        select(func.count(Document.id)).where(
            Document.session_id == session.id,
            Document.status.in_(["uploaded", "processing", "ready"]),
        )
    )
    if not doc_count:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Upload at least one study material first")
    if session.status in ("ingesting", "extracting_syllabus", "planning"):
        return SessionOut.model_validate(session)
    session.status = "ingesting"
    session.status_detail = "Processing your uploaded materials..."
    await db.commit()
    await db.refresh(session)
    celery_app.send_task("generate_syllabus_and_plan", args=[str(session.id)])
    return SessionOut.model_validate(session)


@router.get("/{session_id}/mastery", response_model=list[MasteryOut])
async def get_mastery(db: DB, session: PrepSession = Depends(get_owned_session)) -> list[MasteryOut]:
    rows = (
        await db.execute(
            select(TopicMastery, SyllabusTopic.title)
            .join(SyllabusTopic, SyllabusTopic.id == TopicMastery.topic_id)
            .where(TopicMastery.session_id == session.id)
        )
    ).all()
    return [
        MasteryOut(topic_id=m.topic_id, topic_title=title, score=m.score, attempts=m.attempts)
        for m, title in rows
    ]


@router.get("/{session_id}/progress")
async def get_progress(db: DB, session: PrepSession = Depends(get_owned_session)) -> dict:
    total_tasks = await db.scalar(
        select(func.count(PlanTask.id)).where(PlanTask.session_id == session.id)
    )
    completed_tasks = await db.scalar(
        select(func.count(PlanTask.id)).where(
            PlanTask.session_id == session.id, PlanTask.status == "completed"
        )
    )
    total_minutes = await db.scalar(
        select(func.coalesce(func.sum(PlanTask.minutes), 0)).where(PlanTask.session_id == session.id)
    )
    completed_minutes = await db.scalar(
        select(func.coalesce(func.sum(PlanTask.minutes), 0)).where(
            PlanTask.session_id == session.id, PlanTask.status == "completed"
        )
    )
    days_total = await db.scalar(
        select(func.count(PlanDay.id)).where(PlanDay.session_id == session.id)
    )
    attempts = (
        (
            await db.execute(
                select(ExamAttempt.score, ExamAttempt.max_score, ExamAttempt.submitted_at)
                .join(MockExam, MockExam.id == ExamAttempt.exam_id)
                .where(MockExam.session_id == session.id, ExamAttempt.status == "graded")
                .order_by(ExamAttempt.submitted_at)
            )
        )
        .all()
    )
    exam_history = [
        {
            "score": s,
            "max_score": m,
            "pct": round(s / m * 100, 1) if m else 0,
            "submitted_at": t.isoformat() if t else None,
        }
        for s, m, t in attempts
    ]
    # Per-day completion for streak/heatmap rendering.
    day_rows = (
        await db.execute(
            select(
                PlanDay.day_index,
                PlanDay.date,
                func.count(PlanTask.id),
                func.count(PlanTask.id).filter(PlanTask.status == "completed"),
            )
            .outerjoin(PlanTask, PlanTask.day_id == PlanDay.id)
            .where(PlanDay.session_id == session.id)
            .group_by(PlanDay.id)
            .order_by(PlanDay.day_index)
        )
    ).all()
    return {
        "total_tasks": total_tasks or 0,
        "completed_tasks": completed_tasks or 0,
        "total_minutes": total_minutes or 0,
        "completed_minutes": completed_minutes or 0,
        "days_total": days_total or 0,
        "exam_history": exam_history,
        "days": [
            {"day_index": di, "date": d.isoformat(), "tasks": tc, "completed": cc}
            for di, d, tc, cc in day_rows
        ],
    }
