import asyncio
import json
import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select

from app.core.deps import DB, CurrentUser, get_owned_session
from app.db.models import ChatMessage, ChatSession, PrepSession
from app.db.session import AsyncSessionLocal
from app.llm.groq_client import stream_chat
from app.llm.prompts import build_chat_messages
from app.schemas.chat import AskIn, ChatCreateIn, ChatOut, MessageOut
from app.services.retrieval import build_context_blocks, hybrid_search
from app.services.websearch import format_web_blocks, search_and_cache

logger = logging.getLogger(__name__)

router = APIRouter(tags=["chat"])

HISTORY_MESSAGES = 8


@router.post(
    "/sessions/{session_id}/chats", response_model=ChatOut, status_code=status.HTTP_201_CREATED
)
async def create_chat(
    payload: ChatCreateIn,
    user: CurrentUser,
    db: DB,
    session: PrepSession = Depends(get_owned_session),
) -> ChatOut:
    chat = ChatSession(
        session_id=session.id, user_id=user.id, title=(payload.title or "New chat")[:200]
    )
    db.add(chat)
    await db.commit()
    await db.refresh(chat)
    return ChatOut.model_validate(chat)


@router.get("/sessions/{session_id}/chats", response_model=list[ChatOut])
async def list_chats(
    user: CurrentUser, db: DB, session: PrepSession = Depends(get_owned_session)
) -> list[ChatOut]:
    chats = await db.scalars(
        select(ChatSession)
        .where(ChatSession.session_id == session.id, ChatSession.user_id == user.id)
        .order_by(ChatSession.created_at.desc())
    )
    return [ChatOut.model_validate(c) for c in chats]


async def _get_owned_chat(chat_id: uuid.UUID, user_id: uuid.UUID, db) -> ChatSession:
    chat = await db.get(ChatSession, chat_id)
    if chat is None or chat.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Chat not found")
    return chat


@router.get("/chats/{chat_id}/messages", response_model=list[MessageOut])
async def get_messages(chat_id: uuid.UUID, user: CurrentUser, db: DB) -> list[MessageOut]:
    await _get_owned_chat(chat_id, user.id, db)
    messages = await db.scalars(
        select(ChatMessage)
        .where(ChatMessage.chat_session_id == chat_id)
        .order_by(ChatMessage.created_at)
    )
    return [MessageOut.model_validate(m) for m in messages]


def _sse(event: str | None, data: dict) -> str:
    prefix = f"event: {event}\n" if event else ""
    return f"{prefix}data: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.post("/chats/{chat_id}/messages")
async def send_message(chat_id: uuid.UUID, payload: AskIn, user: CurrentUser, db: DB):
    """Streams the tutor's answer as Server-Sent Events."""
    chat = await _get_owned_chat(chat_id, user.id, db)
    prep = await db.get(PrepSession, chat.session_id)

    history_rows = (
        await db.scalars(
            select(ChatMessage)
            .where(ChatMessage.chat_session_id == chat_id)
            .order_by(ChatMessage.created_at.desc())
            .limit(HISTORY_MESSAGES)
        )
    ).all()
    history = [{"role": m.role, "content": m.content} for m in reversed(history_rows)]

    # Persist the user's message immediately.
    user_msg = ChatMessage(chat_session_id=chat_id, role="user", content=payload.content)
    db.add(user_msg)
    if chat.title == "New chat":
        chat.title = payload.content[:80]
    await db.commit()

    prep_id, prep_mode, prep_title, source_mode = (
        prep.id,
        prep.mode,
        prep.title,
        prep.source_mode,
    )
    question = payload.content

    async def event_stream():
        try:
            chunks = await asyncio.to_thread(hybrid_search, prep_id, question, 6)
            context_blocks, citations = build_context_blocks(chunks, max_chars=7000)

            web_results: list[dict] = []
            web_blocks: str | None = None
            if source_mode == "docs_plus_web":
                web_results = await asyncio.to_thread(search_and_cache, prep_id, question, None, 3)
                if web_results:
                    web_blocks = format_web_blocks(web_results)

            yield _sse("sources", {"citations": citations, "web_sources": web_results})

            messages = build_chat_messages(
                prep_mode, prep_title, context_blocks or "(no relevant excerpts found)",
                web_blocks, history, question,
            )
            full_answer = ""
            async for token in stream_chat(messages, tier="smart", max_tokens=2000):
                full_answer += token
                yield _sse(None, {"t": token})

            async with AsyncSessionLocal() as save_db:
                assistant_msg = ChatMessage(
                    chat_session_id=chat_id,
                    role="assistant",
                    content=full_answer,
                    citations=citations or None,
                    web_sources=web_results or None,
                )
                save_db.add(assistant_msg)
                await save_db.commit()
                await save_db.refresh(assistant_msg)
                yield _sse("done", {"message_id": str(assistant_msg.id)})
        except Exception as e:
            logger.exception("Chat streaming failed")
            yield _sse("error", {"detail": str(e)[:500]})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
