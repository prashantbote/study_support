"""Per-task study note generation, grounded in retrieved chunks with citations."""

import uuid

from app.db.models import PlanTask, PrepSession, StudyNote, SyllabusTopic
from app.db.session import SyncSessionLocal
from app.llm.groq_client import complete
from app.llm.prompts import build_notes_messages
from app.services.retrieval import build_context_blocks, hybrid_search
from app.services.websearch import format_web_blocks, search_and_cache


def generate_note(task_id: uuid.UUID) -> None:
    with SyncSessionLocal() as db:
        task = db.get(PlanTask, task_id)
        if task is None:
            raise ValueError("Task not found")
        session = db.get(PrepSession, task.session_id)
        topic = db.get(SyllabusTopic, task.topic_id) if task.topic_id else None
        note = db.query(StudyNote).filter(StudyNote.task_id == task_id).first()
        if note is None:
            note = StudyNote(task_id=task_id, session_id=task.session_id, topic_id=task.topic_id)
            db.add(note)
        note.status = "generating"
        note.error = None
        db.commit()
        note_id = note.id
        topic_title = topic.title if topic else task.title
        topic_summary = (topic.summary or "") if topic else (task.description or "")
        task_title, task_type = task.title, task.type
        session_id = task.session_id
        source_mode, target_level, subject = session.source_mode, session.target_level, session.subject

    try:
        query = f"{topic_title}. {topic_summary}".strip()
        chunks = hybrid_search(session_id, query, top_k=8)
        context_blocks, citations = build_context_blocks(chunks)

        web_links: list[dict] = []
        web_text: str | None = None
        if source_mode == "docs_plus_web":
            search_query = f"{topic_title} {subject or ''} tutorial explained".strip()
            web_links = search_and_cache(session_id, search_query, topic_id=None)
            if web_links:
                web_text = format_web_blocks(web_links)

        if not context_blocks and not web_text:
            raise ValueError("No relevant material found for this topic")

        content = complete(
            build_notes_messages(
                topic_title, task_title, task_type, target_level, context_blocks, web_text
            ),
            tier="smart",
            max_tokens=3000,
            temperature=0.4,
        )

        with SyncSessionLocal() as db:
            note = db.get(StudyNote, note_id)
            note.content_md = content
            note.citations = citations
            note.web_links = web_links or None
            note.status = "ready"
            db.commit()
    except Exception as e:
        with SyncSessionLocal() as db:
            note = db.get(StudyNote, note_id)
            note.status = "error"
            note.error = str(e)[:2000]
            db.commit()
        raise
