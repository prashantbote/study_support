"""Groq wrapper: model routing, shared rate limiting, retries, structured output."""

import json
import logging
from typing import AsyncIterator, Literal, TypeVar

from groq import APIStatusError, AsyncGroq, Groq, RateLimitError
from pydantic import BaseModel, ValidationError
from tenacity import (
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from app.core.config import settings
from app.llm.ratelimit import (
    acquire_async,
    acquire_sync,
    cap_max_tokens,
    estimate_tokens,
    settle_sync,
)

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)

# If the configured smart model is decommissioned or unavailable, fall back.
SMART_FALLBACKS = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"]

_sync_client: Groq | None = None
_async_client: AsyncGroq | None = None


def _sync() -> Groq:
    global _sync_client
    if _sync_client is None:
        _sync_client = Groq(api_key=settings.groq_api_key)
    return _sync_client


def _async() -> AsyncGroq:
    global _async_client
    if _async_client is None:
        _async_client = AsyncGroq(api_key=settings.groq_api_key)
    return _async_client


def _model_for(tier: Literal["fast", "smart"]) -> str:
    return settings.groq_fast_model if tier == "fast" else settings.groq_smart_model


@retry(
    retry=retry_if_exception_type(RateLimitError),
    wait=wait_exponential(multiplier=2, min=2, max=60),
    stop=stop_after_attempt(6),
)
def _create_completion(model: str, messages: list[dict], max_tokens: int, temperature: float, json_mode: bool):
    kwargs: dict = {
        "model": model,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    if json_mode:
        kwargs["response_format"] = {"type": "json_object"}
    return _sync().chat.completions.create(**kwargs)


def complete(
    messages: list[dict],
    *,
    tier: Literal["fast", "smart"] = "fast",
    max_tokens: int = 2048,
    temperature: float = 0.4,
    json_mode: bool = False,
) -> str:
    """Synchronous completion used by Celery workers."""
    prompt_text = "".join(m.get("content", "") for m in messages)
    prompt_tokens = estimate_tokens(prompt_text)
    models = [_model_for(tier)] + (SMART_FALLBACKS if tier == "smart" else SMART_FALLBACKS[1:])
    last_error: Exception | None = None
    for model in models:
        allowed = cap_max_tokens(model, prompt_tokens, max_tokens)
        try:
            reservation = acquire_sync(model, prompt_tokens + allowed)
            resp = _create_completion(model, messages, allowed, temperature, json_mode)
            settle_sync(reservation, getattr(resp.usage, "total_tokens", None))
            return resp.choices[0].message.content or ""
        except APIStatusError as e:
            # Model decommissioned / not found / bad request for this model -> try fallback.
            logger.warning("Groq model %s failed with %s, trying fallback", model, e.status_code)
            last_error = e
        except TimeoutError as e:
            logger.warning("Groq model %s is rate-limit saturated: %s, trying fallback", model, e)
            last_error = e
    raise RuntimeError(f"All Groq models failed: {last_error}")


def complete_structured(
    messages: list[dict],
    schema: type[T],
    *,
    tier: Literal["fast", "smart"] = "fast",
    max_tokens: int = 4096,
    temperature: float = 0.3,
) -> T:
    """JSON-mode completion validated against a Pydantic schema, with one repair retry."""
    schema_hint = json.dumps(schema.model_json_schema(), indent=None)
    sys_extra = (
        "\n\nYou MUST reply with a single valid JSON object matching this JSON schema "
        f"(no markdown, no prose):\n{schema_hint}"
    )
    msgs = [dict(m) for m in messages]
    if msgs and msgs[0]["role"] == "system":
        msgs[0]["content"] += sys_extra
    else:
        msgs.insert(0, {"role": "system", "content": sys_extra.strip()})

    raw = complete(msgs, tier=tier, max_tokens=max_tokens, temperature=temperature, json_mode=True)
    try:
        return schema.model_validate_json(raw)
    except ValidationError as first_error:
        repair_msgs = msgs + [
            {"role": "assistant", "content": raw},
            {
                "role": "user",
                "content": (
                    "Your JSON did not validate against the schema. Errors:\n"
                    f"{first_error}\n\nReply again with ONLY the corrected JSON object."
                ),
            },
        ]
        raw2 = complete(repair_msgs, tier=tier, max_tokens=max_tokens, temperature=0.1, json_mode=True)
        return schema.model_validate_json(raw2)


async def stream_chat(
    messages: list[dict],
    *,
    tier: Literal["fast", "smart"] = "smart",
    max_tokens: int = 2048,
    temperature: float = 0.5,
) -> AsyncIterator[str]:
    """Async token stream used by the chat endpoint."""
    prompt_text = "".join(m.get("content", "") for m in messages)
    prompt_tokens = estimate_tokens(prompt_text)
    models = [_model_for(tier)] + (SMART_FALLBACKS if tier == "smart" else SMART_FALLBACKS[1:])
    last_error: Exception | None = None
    for model in models:
        allowed = cap_max_tokens(model, prompt_tokens, max_tokens)
        try:
            await acquire_async(model, prompt_tokens + allowed)
            stream = await _async().chat.completions.create(
                model=model,
                messages=messages,
                max_tokens=allowed,
                temperature=temperature,
                stream=True,
            )
            async for chunk in stream:
                delta = chunk.choices[0].delta.content if chunk.choices else None
                if delta:
                    yield delta
            return
        except (APIStatusError, TimeoutError) as e:
            logger.warning("Groq stream on %s failed: %s, trying fallback", model, e)
            last_error = e
    raise RuntimeError(f"All Groq models failed for streaming: {last_error}")
