"""Day-by-day study plan generation from the syllabus."""

import uuid
from datetime import timedelta

from sqlalchemy import select

from app.db.models import PlanDay, PlanTask, PrepSession, SyllabusTopic
from app.db.session import SyncSessionLocal
from app.llm.groq_client import complete_structured
from app.llm.prompts import build_plan_messages
from app.llm.schemas import PlanOut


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
    plan = complete_structured(
        build_plan_messages(mode, title, level, daily_hours, days_remaining, "\n".join(syllabus_lines)),
        PlanOut,
        tier="smart",
        max_tokens=8000,
    )

    with SyncSessionLocal() as db:
        # Replace any previous plan.
        db.query(PlanTask).filter(PlanTask.session_id == session_id).delete()
        db.query(PlanDay).filter(PlanDay.session_id == session_id).delete()

        seen_days: set[int] = set()
        created = 0
        for day_gen in sorted(plan.days, key=lambda d: d.day_index):
            if day_gen.day_index in seen_days or day_gen.day_index > days_remaining:
                continue
            seen_days.add(day_gen.day_index)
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
