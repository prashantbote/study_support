import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select

from app.core.deps import DB, CurrentUser, get_owned_session
from app.db.base import utcnow
from app.db.models import PlanDay, PlanTask, PrepSession, StudyNote, SyllabusTopic
from app.schemas.plan import DayOut, NoteOut, TaskOut, TaskUpdateIn, TopicOut
from app.workers.celery_app import celery_app

router = APIRouter(tags=["plan"])


@router.get("/sessions/{session_id}/syllabus", response_model=list[TopicOut])
async def get_syllabus(db: DB, session: PrepSession = Depends(get_owned_session)) -> list[TopicOut]:
    topics = await db.scalars(
        select(SyllabusTopic)
        .where(SyllabusTopic.session_id == session.id)
        .order_by(SyllabusTopic.order_index)
    )
    return [TopicOut.model_validate(t) for t in topics]


@router.get("/sessions/{session_id}/plan", response_model=list[DayOut])
async def get_plan(db: DB, session: PrepSession = Depends(get_owned_session)) -> list[DayOut]:
    days = (
        await db.scalars(
            select(PlanDay).where(PlanDay.session_id == session.id).order_by(PlanDay.day_index)
        )
    ).all()
    tasks = (
        await db.scalars(
            select(PlanTask)
            .where(PlanTask.session_id == session.id)
            .order_by(PlanTask.order_index)
        )
    ).all()
    tasks_by_day: dict[uuid.UUID, list[TaskOut]] = {}
    for task in tasks:
        tasks_by_day.setdefault(task.day_id, []).append(TaskOut.model_validate(task))
    result = []
    for day in days:
        out = DayOut.model_validate(day)
        out.tasks = tasks_by_day.get(day.id, [])
        result.append(out)
    return result


async def _get_owned_task(task_id: uuid.UUID, user_id: uuid.UUID, db) -> PlanTask:
    task = await db.get(PlanTask, task_id)
    if task is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Task not found")
    session = await db.get(PrepSession, task.session_id)
    if session is None or session.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Task not found")
    return task


@router.patch("/tasks/{task_id}", response_model=TaskOut)
async def update_task(task_id: uuid.UUID, payload: TaskUpdateIn, user: CurrentUser, db: DB) -> TaskOut:
    task = await _get_owned_task(task_id, user.id, db)
    if payload.status is not None:
        if payload.status not in ("pending", "in_progress", "completed"):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Invalid status")
        task.status = payload.status
        task.completed_at = utcnow() if payload.status == "completed" else None
    if payload.day_id is not None:
        day = await db.get(PlanDay, payload.day_id)
        if day is None or day.session_id != task.session_id:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Invalid target day")
        task.day_id = day.id
    await db.commit()
    await db.refresh(task)
    return TaskOut.model_validate(task)


@router.get("/tasks/{task_id}/note", response_model=NoteOut | None)
async def get_note(task_id: uuid.UUID, user: CurrentUser, db: DB) -> NoteOut | None:
    await _get_owned_task(task_id, user.id, db)
    note = await db.scalar(select(StudyNote).where(StudyNote.task_id == task_id))
    return NoteOut.model_validate(note) if note else None


@router.post("/tasks/{task_id}/note", response_model=NoteOut)
async def request_note(task_id: uuid.UUID, user: CurrentUser, db: DB) -> NoteOut:
    """Get-or-generate: enqueues note generation if none exists (or it failed)."""
    task = await _get_owned_task(task_id, user.id, db)
    note = await db.scalar(select(StudyNote).where(StudyNote.task_id == task_id))
    if note is None:
        note = StudyNote(
            task_id=task_id,
            session_id=task.session_id,
            topic_id=task.topic_id,
            status="pending",
        )
        db.add(note)
        await db.commit()
        await db.refresh(note)
        celery_app.send_task("generate_note", args=[str(task_id)])
    elif note.status == "error":
        note.status = "pending"
        note.error = None
        await db.commit()
        await db.refresh(note)
        celery_app.send_task("generate_note", args=[str(task_id)])
    return NoteOut.model_validate(note)
