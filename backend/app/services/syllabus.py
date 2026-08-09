"""Syllabus extraction: map-reduce over the ingested corpus into a topic tree."""

import logging
import uuid

from sqlalchemy import select

from app.db.models import Chunk, Document, PrepSession, SyllabusTopic
from app.db.session import SyncSessionLocal
from app.llm.groq_client import complete, complete_structured
from app.llm.prompts import build_chunk_summary_messages, build_syllabus_messages
from app.llm.schemas import SyllabusOut

logger = logging.getLogger(__name__)

MAX_CHUNKS_SAMPLED = 120
BATCH_CHAR_BUDGET = 7000
# The reduce step's prompt and its output share one rate-limit window.
SUMMARY_CHAR_BUDGET = 10000


def generate_syllabus(session_id: uuid.UUID) -> int:
    """Builds and persists the syllabus topic tree. Returns number of topics created."""
    with SyncSessionLocal() as db:
        session = db.get(PrepSession, session_id)
        if session is None:
            raise ValueError("Session not found")
        documents = db.scalars(
            select(Document).where(Document.session_id == session_id, Document.status == "ready")
        ).all()
        doc_names = {d.id: d.filename for d in documents}
        chunks = db.scalars(
            select(Chunk)
            .where(Chunk.session_id == session_id)
            .order_by(Chunk.document_id, Chunk.order_index)
        ).all()
        chunk_data = [(c.document_id, c.heading, c.content) for c in chunks]
        mode, title, subject, level = session.mode, session.title, session.subject, session.target_level

    if not chunk_data:
        raise ValueError("No ingested content to build a syllabus from")

    # Sample evenly if the corpus is large, to stay within LLM budget.
    if len(chunk_data) > MAX_CHUNKS_SAMPLED:
        step = len(chunk_data) / MAX_CHUNKS_SAMPLED
        chunk_data = [chunk_data[int(i * step)] for i in range(MAX_CHUNKS_SAMPLED)]

    # Map: summarize batches of chunks with the fast model.
    summaries: list[str] = []
    batch: list[str] = []
    batch_chars = 0
    batch_doc: str = ""
    for doc_id, heading, content in chunk_data:
        piece = (f"[{heading}] " if heading else "") + content[:1500]
        doc_name = doc_names.get(doc_id, "document")
        if batch and (batch_chars + len(piece) > BATCH_CHAR_BUDGET or doc_name != batch_doc):
            summaries.append(_summarize_batch(batch_doc, batch))
            batch, batch_chars = [], 0
        batch.append(piece)
        batch_chars += len(piece)
        batch_doc = doc_name
    if batch:
        summaries.append(_summarize_batch(batch_doc, batch))

    # Reduce: build the topic tree with the smart model.
    topic_summaries = "\n".join(summaries)[:SUMMARY_CHAR_BUDGET]
    syllabus = complete_structured(
        build_syllabus_messages(mode, title, subject, level, topic_summaries),
        SyllabusOut,
        tier="smart",
        max_tokens=3000,
    )

    # Persist the tree (replacing any previous syllabus for this session).
    count = 0
    with SyncSessionLocal() as db:
        db.query(SyllabusTopic).filter(SyllabusTopic.session_id == session_id).delete()
        for i, node in enumerate(syllabus.topics):
            parent = SyllabusTopic(
                session_id=session_id,
                title=node.title[:300],
                summary=node.summary or None,
                difficulty=node.difficulty,
                est_minutes=node.est_minutes,
                order_index=i,
            )
            db.add(parent)
            db.flush()
            count += 1
            for j, sub in enumerate(node.subtopics):
                db.add(
                    SyllabusTopic(
                        session_id=session_id,
                        parent_id=parent.id,
                        title=sub.title[:300],
                        summary=sub.summary or None,
                        difficulty=sub.difficulty,
                        est_minutes=sub.est_minutes,
                        order_index=j,
                    )
                )
                count += 1
        db.commit()
    return count


def _summarize_batch(document_name: str, pieces: list[str]) -> str:
    text = "\n---\n".join(pieces)
    try:
        return complete(
            build_chunk_summary_messages(document_name, text),
            tier="fast",
            max_tokens=500,
            temperature=0.2,
        )
    except Exception as e:
        logger.warning("Batch summary failed, using raw headings: %s", e)
        return text[:800]
