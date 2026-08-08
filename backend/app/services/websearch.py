"""Tavily web search for docs_plus_web sessions. Results are cached in web_sources."""

import logging
import uuid

import httpx

from app.core.config import settings
from app.db.models import WebSource
from app.db.session import SyncSessionLocal

logger = logging.getLogger(__name__)

TAVILY_URL = "https://api.tavily.com/search"


def search_web(query: str, max_results: int = 4) -> list[dict]:
    """Returns [{"url", "title", "snippet"}]. Empty list if no key or on failure."""
    if not settings.tavily_api_key:
        return []
    try:
        response = httpx.post(
            TAVILY_URL,
            json={
                "api_key": settings.tavily_api_key,
                "query": query,
                "max_results": max_results,
                "search_depth": "basic",
                "include_answer": False,
            },
            timeout=20.0,
        )
        response.raise_for_status()
        data = response.json()
        return [
            {
                "url": r.get("url", ""),
                "title": r.get("title", ""),
                "snippet": (r.get("content") or "")[:400],
            }
            for r in data.get("results", [])
            if r.get("url")
        ]
    except Exception as e:
        logger.warning("Tavily search failed for %r: %s", query, e)
        return []


def search_and_cache(
    session_id: uuid.UUID,
    query: str,
    topic_id: uuid.UUID | None = None,
    max_results: int = 4,
) -> list[dict]:
    """Search the web, reusing cached results for the same query in this session."""
    with SyncSessionLocal() as db:
        cached = (
            db.query(WebSource)
            .filter(WebSource.session_id == session_id, WebSource.query == query)
            .limit(max_results)
            .all()
        )
        if cached:
            return [{"url": w.url, "title": w.title or "", "snippet": w.snippet or ""} for w in cached]

    results = search_web(query, max_results=max_results)
    if results:
        with SyncSessionLocal() as db:
            for r in results:
                db.add(
                    WebSource(
                        session_id=session_id,
                        topic_id=topic_id,
                        url=r["url"],
                        title=r["title"],
                        snippet=r["snippet"],
                        query=query,
                    )
                )
            db.commit()
    return results


def format_web_blocks(results: list[dict]) -> str:
    return "\n\n".join(
        f"[W{i}] {r['title']}\nURL: {r['url']}\n{r['snippet']}"
        for i, r in enumerate(results, start=1)
    )
