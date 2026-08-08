# Study Support — AI Exam & Interview Prep Platform

An AI-powered study companion. Upload your study or interview materials, tell it your target level, daily hours, and days remaining — it builds a personalized day-by-day plan, generates grounded study notes with citations, creates mock exams with AI grading, and answers your doubts through a tutor chatbot that cites your own documents (and, optionally, the public web).

## Architecture

- `frontend/` — Next.js 15 (App Router, TypeScript, Tailwind v4, shadcn/ui)
- `backend/` — FastAPI + SQLAlchemy 2.0 + Celery workers
- `infra/` — Docker Compose: Postgres 16 + pgvector, Redis, MinIO
- LLMs: Groq API (free tier) — `llama-3.1-8b-instant` for high-volume work, `openai/gpt-oss-120b` for planning and chat
- Embeddings: local and free via `fastembed` (`BAAI/bge-small-en-v1.5`, 384 dims)
- Retrieval: hybrid pgvector cosine + Postgres full-text, fused with Reciprocal Rank Fusion
- Web enrichment (optional): Tavily Search API free tier

## Prerequisites

- Node.js 22+, Python 3.12, Docker Desktop (with WSL2 on Windows)
- A free Groq API key: https://console.groq.com/keys
- Optional: a free Tavily API key for web mode: https://app.tavily.com

## Setup

### 1. Infrastructure

```bash
cd infra
docker compose up -d
```

### 2. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows (source .venv/bin/activate on mac/linux)
pip install -r requirements.txt
copy .env.example .env          # then put your GROQ_API_KEY in .env
alembic upgrade head            # create tables (needs the db container running)
```

Run the API and the worker (two terminals):

```bash
uvicorn app.main:app --reload --port 8000
celery -A app.workers.celery_app worker --loglevel=info --pool=solo   # --pool=solo on Windows
```

### 3. Frontend

```bash
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## How it works

1. Register, then create a prep session: exam or interview, target level (pass/medium/top or junior/mid/senior), daily hours, days remaining, and whether to use only your documents or also the web.
2. Upload PDFs, DOCX, PPTX, TXT, or Markdown. Files are parsed, chunked (heading-aware, with page tracking), embedded locally, and stored in pgvector.
3. Hit Generate: a Celery pipeline extracts a syllabus topic tree from your materials (map-reduce over chunks), then builds a day-by-day plan sized to your hours x days and weighted by your target level.
4. Each task can generate study notes grounded in your materials with [n] citations to document and page (plus web links in web mode).
5. Create mock exams (MCQ / written / mixed / interview style). MCQs are auto-graded; free-text answers are LLM-graded with feedback. Weak topics automatically get revision tasks added to your upcoming days.
6. Ask the tutor chatbot anything — it streams answers grounded in your documents with citations, in simple language.

## Notes on Groq free tier

Free-tier limits (~30 requests/min, ~6-12K tokens/min per model) are enforced app-side by a shared Redis token bucket, so heavy generation runs as queued background jobs. Plan generation for a large corpus can take a few minutes — the UI shows live progress.
