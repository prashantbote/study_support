"""Redis-backed fixed-window limiter for Groq free-tier RPM/TPM budgets.

Both the API process (async, streaming chat) and Celery workers (sync) share
the same Redis keys, so the whole app stays under one global budget per model.
"""

import asyncio
import logging
import time
from dataclasses import dataclass

import redis as redis_sync
import redis.asyncio as redis_async

from app.core.config import settings

logger = logging.getLogger(__name__)

_sync_client: redis_sync.Redis | None = None
_async_client: redis_async.Redis | None = None

# Groq free-tier per-model budgets, kept slightly under the published limits so
# we back off before Groq itself starts returning 429s. Models that aren't
# listed fall back to the conservative values in settings.
MODEL_LIMITS: dict[str, tuple[int, int]] = {
    "openai/gpt-oss-120b": (28, 7500),
    "openai/gpt-oss-20b": (28, 7500),
    "llama-3.3-70b-versatile": (28, 11000),
    "llama-3.1-8b-instant": (28, 5500),
}

# Never shrink an output budget below this; a smaller answer is not worth making.
MIN_OUTPUT_TOKENS = 512


@dataclass(frozen=True)
class Reservation:
    """Tokens held in one minute window, to be reconciled once usage is known."""

    model: str
    window: int
    tokens: int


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


def limits_for(model: str) -> tuple[int, int]:
    """Requests and tokens this model is allowed per minute."""
    return MODEL_LIMITS.get(model, (settings.groq_rpm_limit, settings.groq_tpm_limit))


def cap_max_tokens(model: str, prompt_tokens: int, max_tokens: int) -> int:
    """Shrinks an output budget so prompt + output can fit in one rate-limit window."""
    _, tpm_limit = limits_for(model)
    return max(MIN_OUTPUT_TOKENS, min(max_tokens, tpm_limit - prompt_tokens - 64))


def estimate_tokens(text: str, max_output_tokens: int = 0) -> int:
    return len(text) // 4 + max_output_tokens


def _window_keys(model: str, est_tokens: int) -> tuple[str, str, int, int, int, int]:
    """Redis keys plus the amount to reserve for this attempt.

    A request larger than a full window can never fit, so it reserves the whole
    window instead: it waits for an idle window and then takes it alone, rather
    than spinning until the caller times out.
    """
    rpm_limit, tpm_limit = limits_for(model)
    window = int(time.time() // 60)
    reserve = min(est_tokens, tpm_limit)
    return (
        f"groq:rpm:{model}:{window}",
        f"groq:tpm:{model}:{window}",
        reserve,
        rpm_limit,
        tpm_limit,
        window,
    )


def _seconds_until_next_window() -> float:
    return 60.0 - (time.time() % 60) + 0.5


def _warn_if_oversized(model: str, est_tokens: int) -> None:
    _, tpm_limit = limits_for(model)
    if est_tokens > tpm_limit:
        logger.warning(
            "Estimated %d tokens for %s exceeds its %d tokens/minute budget; "
            "the request will hold a whole window and may still be throttled by Groq.",
            est_tokens,
            model,
            tpm_limit,
        )


def _timeout_error(model: str, est_tokens: int, timeout: float) -> TimeoutError:
    _, tpm_limit = limits_for(model)
    return TimeoutError(
        f"Timed out after {timeout:.0f}s waiting for rate-limit budget on {model} "
        f"(needed ~{est_tokens} tokens against a {tpm_limit} tokens/minute budget)"
    )


def acquire_sync(model: str, est_tokens: int, timeout: float = 300.0) -> Reservation:
    """Block until there is RPM+TPM budget for one request. Sync (workers)."""
    r = _get_sync()
    deadline = time.time() + timeout
    _warn_if_oversized(model, est_tokens)
    while True:
        rpm_key, tpm_key, reserve, rpm_limit, tpm_limit, window = _window_keys(model, est_tokens)
        pipe = r.pipeline()
        pipe.incr(rpm_key)
        pipe.expire(rpm_key, 120)
        pipe.incrby(tpm_key, reserve)
        pipe.expire(tpm_key, 120)
        rpm, _, tpm, _ = pipe.execute()
        if rpm <= rpm_limit and tpm <= tpm_limit:
            return Reservation(model, window, reserve)
        # Undo our reservation and wait for the next window.
        pipe = r.pipeline()
        pipe.decr(rpm_key)
        pipe.decrby(tpm_key, reserve)
        pipe.execute()
        remaining = deadline - time.time()
        if remaining <= 0:
            raise _timeout_error(model, est_tokens, timeout)
        time.sleep(min(_seconds_until_next_window(), remaining))


def settle_sync(reservation: Reservation, actual_tokens: int | None) -> None:
    """Hand back the tokens a request reserved but did not spend.

    Reservations assume the full output budget; most answers are far shorter, and
    without this the window looks full after one or two calls.
    """
    if actual_tokens is None:
        return
    unused = reservation.tokens - actual_tokens
    if unused <= 0 or int(time.time() // 60) != reservation.window:
        return
    key = f"groq:tpm:{reservation.model}:{reservation.window}"
    _get_sync().decrby(key, unused)


async def acquire_async(model: str, est_tokens: int, timeout: float = 120.0) -> Reservation:
    """Async variant used by the streaming chat endpoint."""
    r = _get_async()
    deadline = time.time() + timeout
    _warn_if_oversized(model, est_tokens)
    while True:
        rpm_key, tpm_key, reserve, rpm_limit, tpm_limit, window = _window_keys(model, est_tokens)
        pipe = r.pipeline()
        pipe.incr(rpm_key)
        pipe.expire(rpm_key, 120)
        pipe.incrby(tpm_key, reserve)
        pipe.expire(tpm_key, 120)
        rpm, _, tpm, _ = await pipe.execute()
        if rpm <= rpm_limit and tpm <= tpm_limit:
            return Reservation(model, window, reserve)
        pipe = r.pipeline()
        pipe.decr(rpm_key)
        pipe.decrby(tpm_key, reserve)
        await pipe.execute()
        remaining = deadline - time.time()
        if remaining <= 0:
            raise _timeout_error(model, est_tokens, timeout)
        await asyncio.sleep(min(_seconds_until_next_window(), remaining))
