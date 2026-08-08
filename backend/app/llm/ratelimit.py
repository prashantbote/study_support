"""Redis-backed fixed-window limiter for Groq free-tier RPM/TPM budgets.

Both the API process (async, streaming chat) and Celery workers (sync) share
the same Redis keys, so the whole app stays under one global budget per model.
"""

import asyncio
import time

import redis as redis_sync
import redis.asyncio as redis_async

from app.core.config import settings

_sync_client: redis_sync.Redis | None = None
_async_client: redis_async.Redis | None = None


def _get_sync() -> redis_sync.Redis:
    global _sync_client
    if _sync_client is None:
        _sync_client = redis_sync.Redis.from_url(settings.redis_url)
    return _sync_client


def _get_async() -> redis_async.Redis:
    global _async_client
    if _async_client is None:
        _async_client = redis_async.Redis.from_url(settings.redis_url)
    return _async_client


def _keys(model: str) -> tuple[str, str, int]:
    window = int(time.time() // 60)
    return f"groq:rpm:{model}:{window}", f"groq:tpm:{model}:{window}", window


def _seconds_until_next_window() -> float:
    return 60.0 - (time.time() % 60) + 0.5


def acquire_sync(model: str, est_tokens: int, timeout: float = 300.0) -> None:
    """Block until there is RPM+TPM budget for one request. Sync (workers)."""
    r = _get_sync()
    deadline = time.time() + timeout
    while time.time() < deadline:
        rpm_key, tpm_key, _ = _keys(model)
        pipe = r.pipeline()
        pipe.incr(rpm_key)
        pipe.expire(rpm_key, 120)
        pipe.incrby(tpm_key, est_tokens)
        pipe.expire(tpm_key, 120)
        rpm, _, tpm, _ = pipe.execute()
        if rpm <= settings.groq_rpm_limit and tpm <= settings.groq_tpm_limit:
            return
        # Undo our reservation and wait for the next window.
        pipe = r.pipeline()
        pipe.decr(rpm_key)
        pipe.decrby(tpm_key, est_tokens)
        pipe.execute()
        time.sleep(min(_seconds_until_next_window(), max(deadline - time.time(), 0)))
    raise TimeoutError(f"Timed out waiting for Groq rate-limit budget ({model})")


async def acquire_async(model: str, est_tokens: int, timeout: float = 120.0) -> None:
    """Async variant used by the streaming chat endpoint."""
    r = _get_async()
    deadline = time.time() + timeout
    while time.time() < deadline:
        rpm_key, tpm_key, _ = _keys(model)
        pipe = r.pipeline()
        pipe.incr(rpm_key)
        pipe.expire(rpm_key, 120)
        pipe.incrby(tpm_key, est_tokens)
        pipe.expire(tpm_key, 120)
        rpm, _, tpm, _ = await pipe.execute()
        if rpm <= settings.groq_rpm_limit and tpm <= settings.groq_tpm_limit:
            return
        pipe = r.pipeline()
        pipe.decr(rpm_key)
        pipe.decrby(tpm_key, est_tokens)
        await pipe.execute()
        await asyncio.sleep(min(_seconds_until_next_window(), max(deadline - time.time(), 0)))
    raise TimeoutError(f"Timed out waiting for Groq rate-limit budget ({model})")


def estimate_tokens(text: str, max_output_tokens: int = 0) -> int:
    return len(text) // 4 + max_output_tokens
