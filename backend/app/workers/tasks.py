"""Celery tasks: ingestion and all LLM generation pipelines."""

import logging
import uuid

from sqlalchemy import func, select

from app.db.models import Chunk, Document, PrepSession
from app.db.session import SyncSessionLocal
from app.services import storage
from app.services.embeddings import embed_texts
from app.services.ingestion import chunk_blocks, parse_file
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


def _set_session_status(session_id: uuid.UUID, status: str, detail: str | None = None) -> None:
    with SyncSessionLocal() as db:
        session = db.get(PrepSession, session_id)
        if session:
            session.status = status
            session.status_detail = detail
            db.commit()


@celery_app.task(name="ingest_document", bind=True, max_retries=2, default_retry_delay=30)
def ingest_document(self, document_id: str) -> None:
    doc_id = uuid.UUID(document_id)
    with SyncSessionLocal() as db:
        doc = db.get(Document, doc_id)
        if doc is None:
            return
        doc.status = "processing"
        db.commit()
        storage_key, filename, mime_type, session_id = (
            doc.storage_key,
            doc.filename,
            doc.mime_type,
            doc.session_id,
        )

    try:
        data = storage.get_object(storage_key)
        blocks, num_pages = parse_file(data, filename, mime_type)
        chunks = chunk_blocks(blocks)
        if not chunks:
            raise ValueError("No readable text found in this file")

        embeddings = embed_texts([c.content for c in chunks])

        with SyncSessionLocal() as db:
            db.query(Chunk).filter(Chunk.document_id == doc_id).delete()
            for chunk, embedding in zip(chunks, embeddings):
                db.add(
                    Chunk(
                        document_id=doc_id,
                        session_id=session_id,
                        content=chunk.content,
                        page=chunk.page,
                        heading=chunk.heading,
                        token_count=chunk.token_count,
                        order_index=chunk.order_index,
                        embedding=embedding,
                    )
                )
            doc = db.get(Document, doc_id)
            doc.status = "ready"
            doc.num_pages = num_pages
            doc.num_chunks = len(chunks)
            doc.error = None
            db.commit()
        logger.info("Ingested %s: %d chunks", filename, len(chunks))
    except Exception as e:
        logger.exception("Ingestion failed for document %s", document_id)
        with SyncSessionLocal() as db:
            doc = db.get(Document, doc_id)
            if doc:
                doc.status = "error"
                doc.error = str(e)[:2000]
                db.commit()
        raise


@celery_app.task(name="generate_syllabus_and_plan", bind=True)
def generate_syllabus_and_plan(self, session_id: str) -> None:
    from app.services.planner import generate_plan
    from app.services.syllabus import generate_syllabus

    sid = uuid.UUID(session_id)

    # Wait for all documents in the session to finish ingesting.
    with SyncSessionLocal() as db:
        pending = db.scalar(
            select(func.count(Document.id)).where(
                Document.session_id == sid, Document.status.in_(["uploaded", "processing"])
            )
        )
    if pending:
        raise self.retry(countdown=10, max_retries=90)

    try:
        _set_session_status(sid, "extracting_syllabus", "Reading your materials and building a syllabus...")
        topic_count = generate_syllabus(sid)
        _set_session_status(sid, "planning", f"Syllabus ready ({topic_count} topics). Building your day-by-day plan...")
        day_count = generate_plan(sid)
        _set_session_status(sid, "ready", f"Plan ready: {day_count} days, {topic_count} topics.")
    except Exception as e:
        logger.exception("Syllabus/plan generation failed for session %s", session_id)
        _set_session_status(sid, "error", str(e)[:2000])
        raise


@celery_app.task(name="generate_note")
def generate_note_task(task_id: str) -> None:
    from app.services.notes import generate_note

    generate_note(uuid.UUID(task_id))


@celery_app.task(name="generate_exam")
def generate_exam_task(exam_id: str) -> None:
    from app.services.exam_gen import generate_exam

    generate_exam(uuid.UUID(exam_id))


@celery_app.task(name="grade_attempt")
def grade_attempt_task(attempt_id: str) -> None:
    from app.services.grading import grade_attempt

    grade_attempt(uuid.UUID(attempt_id))
