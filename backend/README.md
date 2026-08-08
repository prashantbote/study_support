# Backend — FastAPI + Celery

## Layout

- `app/main.py` — FastAPI app (CORS, routers, health)
- `app/api/v1/` — auth, sessions, documents, plan, exams, chat (SSE streaming)
- `app/db/` — SQLAlchemy 2.0 models, Alembic migrations (pgvector + HNSW + GIN indexes)
- `app/llm/` — Groq client (model routing, Redis rate limiting, structured output), prompts
- `app/services/` — ingestion (parse/chunk), embeddings (fastembed), hybrid retrieval (RRF),
  syllabus, planner, notes, exam generation, grading, Tavily web search, MinIO storage
- `app/workers/` — Celery app + tasks (ingest, syllabus+plan, notes, exams, grading)

## Run

```bash
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env        # add your GROQ_API_KEY
alembic upgrade head          # requires the db container (see ../infra)
python -m scripts.seed        # optional demo login: demo@studypilot.app / demo12345

uvicorn app.main:app --reload --port 8000
celery -A app.workers.celery_app worker --loglevel=info --pool=solo
```

Notes:

- First ingestion downloads the embedding model (~130 MB) from Hugging Face; later runs are offline.
- Groq free-tier budgets are configured via `GROQ_RPM_LIMIT`-style settings in `app/core/config.py`
  and enforced through a Redis window shared by the API and workers.
- API docs: http://localhost:8000/docs
