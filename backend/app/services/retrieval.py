"""Hybrid retrieval: pgvector cosine + Postgres full-text, fused with RRF.

Implemented synchronously (embedding is CPU-bound anyway); async callers use
asyncio.to_thread so there is a single implementation shared by workers and API.
"""

import uuid
from dataclasses import dataclass

from sqlalchemy import text as sql_text

from app.db.session import SyncSessionLocal
from app.services.embeddings import embed_query

RRF_K = 60


@dataclass
class RetrievedChunk:
    chunk_id: str
    document_id: str
    document_name: str
    content: str
    page: int | None
    heading: str | None
    score: float


def hybrid_search(
    session_id: uuid.UUID,
    query: str,
    top_k: int = 8,
    fetch_k: int = 30,
) -> list[RetrievedChunk]:
    query_vec = embed_query(query)
    vec_literal = "[" + ",".join(f"{v:.6f}" for v in query_vec) + "]"

    with SyncSessionLocal() as db:
        vector_rows = db.execute(
            sql_text(
                """
                SELECT c.id, c.document_id, c.content, c.page, c.heading, d.filename
                FROM chunks c
                JOIN documents d ON d.id = c.document_id
                WHERE c.session_id = :session_id
                ORDER BY c.embedding <=> CAST(:qvec AS vector)
                LIMIT :fetch_k
                """
            ),
            {"session_id": str(session_id), "qvec": vec_literal, "fetch_k": fetch_k},
        ).fetchall()

        text_rows = db.execute(
            sql_text(
                """
                SELECT c.id, c.document_id, c.content, c.page, c.heading, d.filename
                FROM chunks c
                JOIN documents d ON d.id = c.document_id
                WHERE c.session_id = :session_id
                  AND c.tsv @@ plainto_tsquery('english', :query)
                ORDER BY ts_rank(c.tsv, plainto_tsquery('english', :query)) DESC
                LIMIT :fetch_k
                """
            ),
            {"session_id": str(session_id), "query": query, "fetch_k": fetch_k},
        ).fetchall()

    # Reciprocal Rank Fusion across the two ranked lists.
    scores: dict[str, float] = {}
    row_by_id: dict[str, tuple] = {}
    for rank, row in enumerate(vector_rows):
        cid = str(row[0])
        scores[cid] = scores.get(cid, 0.0) + 1.0 / (RRF_K + rank + 1)
        row_by_id[cid] = row
    for rank, row in enumerate(text_rows):
        cid = str(row[0])
        scores[cid] = scores.get(cid, 0.0) + 1.0 / (RRF_K + rank + 1)
        row_by_id.setdefault(cid, row)

    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)[:top_k]
    results: list[RetrievedChunk] = []
    for cid, score in ranked:
        row = row_by_id[cid]
        results.append(
            RetrievedChunk(
                chunk_id=cid,
                document_id=str(row[1]),
                document_name=row[5],
                content=row[2],
                page=row[3],
                heading=row[4],
                score=score,
            )
        )
    return results


def build_context_blocks(chunks: list[RetrievedChunk], max_chars: int = 9000) -> tuple[str, list[dict]]:
    """Formats chunks as numbered excerpts and returns (text, citations)."""
    blocks: list[str] = []
    citations: list[dict] = []
    total = 0
    for i, chunk in enumerate(chunks, start=1):
        content = chunk.content[: max(500, max_chars // max(len(chunks), 1))]
        location = f", page {chunk.page}" if chunk.page else ""
        block = f"[{i}] (from \"{chunk.document_name}\"{location})\n{content}"
        if total + len(block) > max_chars:
            break
        blocks.append(block)
        total += len(block)
        citations.append(
            {
                "n": i,
                "document": chunk.document_name,
                "page": chunk.page,
                "chunk_id": chunk.chunk_id,
                "heading": chunk.heading,
            }
        )
    return "\n\n".join(blocks), citations
