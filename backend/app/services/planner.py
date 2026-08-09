"""Day-by-day study plan generation from the syllabus."""

import logging
import uuid
from datetime import timedelta

from sqlalchemy import select

from app.db.models import PlanDay, PlanTask, PrepSession, SyllabusTopic
from app.db.session import SyncSessionLocal
from app.llm.groq_client import complete_structured
from app.llm.prompts import build_plan_messages
from app.llm.schemas import PlanDayGen, PlanOut, PlanTaskGen

logger = logging.getLogger(__name__)

# The plan is generated a week at a time: one long response for a 60-day plan
# would both blow the per-minute token budget and get truncated mid-JSON.
PLAN_CHUNK_DAYS = 7
SYLLABUS_CHAR_BUDGET = 3500
MIN_TASK_MINUTES = 20
MAX_TASK_MINUTES = 90
MAX_TASKS_PER_DAY = 5


def generate_plan(session_id: uuid.UUID) -> int:
    """Generates and persists the plan. Returns number of days created."""
    with SyncSessionLocal() as db:
        session = db.get(PrepSession, session_id)
        if session is None:
            raise ValueError("Session not found")
        topics = db.scalars(
            select(SyllabusTopic)
            .where(SyllabusTopic.session_id == session_id)
            .order_by(SyllabusTopic.order_index)
        ).all()
        topic_by_title = {t.title.strip().lower(): t.id for t in topics}
        topic_rows = [(t.title, t.est_minutes or 60) for t in topics]
        syllabus_lines = []
        for t in topics:
            indent = "  - " if t.parent_id else "- "
            syllabus_lines.append(f"{indent}{t.title} | {t.difficulty} | {t.est_minutes} min")
        params = (
            session.mode,
            session.title,
            session.target_level,
            session.daily_hours,
            session.days_remaining,
            session.start_date,
        )

    if not syllabus_lines:
        raise ValueError("No syllabus to plan from")

    mode, title, level, daily_hours, days_remaining, start_date = params
    daily_minutes = max(MIN_TASK_MINUTES, int(daily_hours * 60))
    syllabus_text = "\n".join(syllabus_lines)[:SYLLABUS_CHAR_BUDGET]

    days_by_index: dict[int, PlanDayGen] = {}
    last_error: Exception | None = None

    def collect(day_from: int, day_to: int) -> None:
        """Requests one window and merges whichever days come back."""
        nonlocal last_error
        try:
            chunk = complete_structured(
                build_plan_messages(
                    mode,
                    title,
                    level,
                    daily_hours,
                    days_remaining,
                    syllabus_text,
                    day_from=day_from,
                    day_to=day_to,
                    already_scheduled=_scheduled_topics(days_by_index),
                ),
                PlanOut,
                tier="smart",
                max_tokens=_output_budget(day_to - day_from + 1),
            )
        except Exception as e:
            logger.warning("Plan days %d-%d failed: %s", day_from, day_to, e)
            last_error = e
            return
        for day in chunk.days:
            if day_from <= day.day_index <= day_to and day.tasks:
                days_by_index.setdefault(day.day_index, day)

    for window_start in range(1, days_remaining + 1, PLAN_CHUNK_DAYS):
        window_end = min(window_start + PLAN_CHUNK_DAYS - 1, days_remaining)
        collect(window_start, window_end)
        # A truncated response drops the tail of the window; asking again for just
        # the remainder gives it a full output budget for far fewer days.
        gap = [d for d in range(window_start, window_end + 1) if d not in days_by_index]
        if gap:
            logger.info("Retrying plan days %d-%d", gap[0], window_end)
            collect(gap[0], window_end)

    if not days_by_index:
        raise last_error or ValueError("The model returned no usable plan days")

    # Fill anything the model skipped so the student always gets a complete calendar.
    missing = [i for i in range(1, days_remaining + 1) if i not in days_by_index]
    if missing:
        logger.info("Filling %d plan day(s) the model skipped: %s", len(missing), missing)
        for day in _mechanical_days(missing, topic_rows, daily_minutes, days_remaining):
            days_by_index[day.day_index] = day

    with SyncSessionLocal() as db:
        # Replace any previous plan.
        db.query(PlanTask).filter(PlanTask.session_id == session_id).delete()
        db.query(PlanDay).filter(PlanDay.session_id == session_id).delete()

        created = 0
        for day_gen in sorted(days_by_index.values(), key=lambda d: d.day_index):
            day = PlanDay(
                session_id=session_id,
                day_index=day_gen.day_index,
                date=start_date + timedelta(days=day_gen.day_index - 1),
                total_minutes=sum(t.minutes for t in day_gen.tasks),
                focus=day_gen.focus or None,
            )
            db.add(day)
            db.flush()
            for order, task_gen in enumerate(day_gen.tasks):
                db.add(
                    PlanTask(
                        day_id=day.id,
                        session_id=session_id,
                        topic_id=topic_by_title.get(task_gen.topic.strip().lower()),
                        type=task_gen.type,
                        title=task_gen.title[:300],
                        description=task_gen.description or None,
                        minutes=task_gen.minutes,
                        order_index=order,
                    )
                )
            created += 1
        db.commit()
    return created


def _output_budget(num_days: int) -> int:
    """A day of tasks measures ~360 tokens; leave headroom or the JSON is cut off."""
    return min(4200, 450 * num_days + 900)


def _scheduled_topics(days: dict[int, PlanDayGen], limit: int = 40) -> str:
    """Topic titles already placed, newest last, to stop the model restarting each window."""
    titles: list[str] = []
    for day in sorted(days.values(), key=lambda d: d.day_index):
        for task in day.tasks:
            name = task.topic.strip()
            if name and name not in titles:
                titles.append(name)
    return "\n".join(f"- {t}" for t in titles[-limit:])


def _mechanical_days(
    day_indexes: list[int],
    topics: list[tuple[str, int]],
    daily_minutes: int,
    days_remaining: int,
) -> list[PlanDayGen]:
    """Round-robin fallback used only for days the model failed to produce."""
    if not topics:
        return []
    revision_starts_at = days_remaining * 0.7
    days: list[PlanDayGen] = []
    cursor = 0
    for day_index in day_indexes:
        # The closing stretch of a plan is for consolidation, not new material.
        revise = day_index > revision_starts_at
        tasks: list[PlanTaskGen] = []
        remaining = daily_minutes
        while remaining >= MIN_TASK_MINUTES and len(tasks) < MAX_TASKS_PER_DAY:
            topic_title, est_minutes = topics[cursor % len(topics)]
            cursor += 1
            minutes = max(MIN_TASK_MINUTES, min(est_minutes, remaining, MAX_TASK_MINUTES))
            tasks.append(
                PlanTaskGen(
                    topic=topic_title,
                    type="revise" if revise else "read",
                    title=f"{'Revise' if revise else 'Study'} {topic_title}"[:300],
                    description="",
                    minutes=minutes,
                )
            )
            remaining -= minutes
        days.append(
            PlanDayGen(
                day_index=day_index,
                focus=("Revision: " if revise else "") + (tasks[0].topic if tasks else ""),
                tasks=tasks,
            )
        )
    return days
