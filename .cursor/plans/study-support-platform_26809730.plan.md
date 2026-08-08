---
name: study-support-platform
overview: Build an AI study-support web app with a Next.js frontend and a FastAPI backend in separate folders, using Groq for LLM inference and Postgres + pgvector for RAG over uploaded materials, delivering personalized study plans, daily material, mock exams, and a doubt-solving chatbot.
todos:
  - id: scaffold
    content: Install prerequisites (Node 22, Python 3.12, Docker Desktop, Git), scaffold frontend/ and backend/ folders, add infra/docker-compose.yml with pgvector Postgres + Redis + MinIO, and wire .env.example files including GROQ_API_KEY
    status: completed
  - id: db-auth
    content: Define SQLAlchemy models and Alembic migrations for all tables (enable the vector extension, add the HNSW index), then implement JWT email/password auth with register/login/me endpoints and matching frontend auth pages plus route protection
    status: completed
  - id: ingestion
    content: "Build the upload and ingestion pipeline: presigned MinIO upload, PDF/DOCX/PPTX/TXT parsing with page tracking, heading-aware chunking, fastembed embeddings, and a Celery task with status polling surfaced in the upload UI"
    status: completed
  - id: retrieval
    content: Implement hybrid retrieval (pgvector cosine + tsvector full-text fused with RRF, scoped by session) and the Groq client wrapper with model routing, a Redis token-bucket rate limiter, 429 backoff, and Pydantic-validated structured output
    status: completed
  - id: syllabus-plan
    content: Implement syllabus extraction (map-reduce topic tree from the corpus) and the plan generator that produces day-by-day tasks fitted to daily hours, days remaining, and target level, exposed through the generation progress screen
    status: completed
  - id: wizard-ui
    content: "Build the multi-step session creation wizard and the plan/dashboard views: calendar and timeline, day cards, countdown, streak ring, and mastery heatmap"
    status: completed
  - id: daily-material
    content: Generate per-task study notes grounded in retrieved chunks with citations, and build the study reader with citation popovers and task completion tracking
    status: completed
  - id: exams
    content: Implement mock exam generation (MCQ, short, long, coding/behavioral), the timed exam runner UI, LLM grading with per-question feedback, and topic mastery scoring that feeds back into plan rescheduling
    status: completed
  - id: chatbot
    content: "Build the RAG chatbot: SSE streaming from FastAPI, a simple-explanation system prompt, inline citations linking to source pages, and chat history persistence"
    status: completed
  - id: web-mode
    content: "Add Tavily web enrichment for docs_plus_web sessions: topic-driven search, result caching in web_sources, external link cards in notes and chat, and clear labeling of external versus uploaded sources"
    status: completed
  - id: polish
    content: Add progress analytics, error and empty states, responsive and accessibility passes, rate-limit-aware UX, seed/demo data, and README setup docs for both folders
    status: completed
isProject: false
---

# AI Study & Interview Prep Platform

## Overview

Two top-level folders: `frontend/` (Next.js 15 + Tailwind + shadcn/ui) and `backend/` (FastAPI + SQLAlchemy + Celery), plus `infra/docker-compose.yml` running Postgres 16 with pgvector, Redis, and MinIO. Groq serves all LLM calls; embeddings run locally and free via `fastembed`, since Groq has no embeddings endpoint.

## Environment prerequisites

Your machine has none of these on PATH yet, so step one is installing: Node.js 22 LTS, Python 3.12 (not 3.13 - some ML wheels lag), Docker Desktop, and Git for Windows.

## Architecture

```mermaid
flowchart TD
  UI["Next.js frontend"] -->|"REST + SSE"| API["FastAPI backend"]
  API --> DB[("Postgres 16 + pgvector")]
  API --> Store[("MinIO object storage")]
  API --> Q[["Redis queue"]]
  Q --> W["Celery workers"]
  W -->|"parse, chunk, embed"| DB
  W -->|"plan, notes, exams"| Groq["Groq LLM API"]
  API -->|"hybrid retrieval"| DB
  API --> Groq
  API -->|"optional web mode"| Tavily["Tavily Search API"]
```

## Core flow

1. Student creates a prep session: mode (`exam` or `interview`), target level (`pass` / `medium` / `top`, or `junior` / `mid` / `senior` for interviews), daily study hours, days remaining, and source mode (`docs_only` or `docs_plus_web`).
2. Uploads materials. A background worker parses, chunks, and embeds them.
3. Worker extracts a syllabus topic tree from the corpus, then generates a day-by-day plan sized to `daily_hours x days_remaining` and weighted by target level.
4. Each day unlocks generated study notes (grounded in retrieved chunks, with citations) plus practice questions.
5. Mock exams are generated per topic; answers are LLM-graded, and weak topics trigger plan rescheduling.
6. A streaming RAG chatbot answers doubts in simple language, citing document name and page, and adding public web links when web mode is on.

## Key technical decisions

- **LLM routing on Groq** - free tier is roughly 30 RPM and 6-30K tokens/min per model, which is the main constraint. Use `llama-3.1-8b-instant` for cheap high-volume work (chunk summaries, question generation, grading), and `openai/gpt-oss-120b` or `llama-3.3-70b-versatile` for plan generation and chat answers. All heavy generation runs as queued background jobs with a Redis token-bucket limiter and exponential backoff on 429, never inline in a request.
- **Embeddings** - `fastembed` with `BAAI/bge-small-en-v1.5` (384 dims, CPU, no API key). Column is `vector(384)` with an HNSW cosine index.
- **Retrieval** - hybrid search: pgvector cosine plus Postgres `tsvector` full-text, fused with Reciprocal Rank Fusion, scoped by `session_id` so a student's corpora never leak across sessions.
- **Long documents** - map-reduce summarization (chunk-level summaries in the 8B model, then reduce) to stay under tokens-per-minute limits instead of stuffing full context.
- **Web mode** - Tavily free tier (1,000 credits/month, no card, includes content extraction). Results are cached in a `web_sources` table and clearly labeled as external in the UI.

## Backend layout (`backend/`)

```
app/
  main.py                  FastAPI app, CORS, routers
  core/         config.py (pydantic-settings), security.py (JWT + bcrypt), deps.py
  db/           session.py (async SQLAlchemy 2.0), models/, migrations/ (Alembic)
  api/v1/       auth.py, sessions.py, documents.py, plan.py, exams.py, chat.py
  services/     ingestion.py, retrieval.py, syllabus.py, planner.py,
                notes.py, exam_gen.py, grading.py, websearch.py
  llm/          groq_client.py, prompts/, ratelimit.py, schemas.py (structured output)
  workers/      celery_app.py, tasks.py
```

Parsing uses `pymupdf` for PDF, `python-docx`, `python-pptx`, and `markdownify` for HTML, preserving page numbers and headings so citations can point at an exact page. Structured LLM output is enforced with Pydantic models plus Groq's JSON mode, with a repair-retry on parse failure.

## Data model highlights

- `users`, `prep_sessions`, `documents`, `chunks(embedding vector(384), tsv tsvector)`
- `syllabus_topics` - self-referencing tree with `est_minutes`, `difficulty`, `source_chunk_ids`
- `plan_days` and `plan_tasks` - typed tasks (`read` / `practice` / `revise` / `mock`) with minute budgets and completion status
- `study_notes` - markdown plus a `citations` JSONB array
- `mock_exams`, `questions`, `attempts`, `answers` - supports MCQ, short, long, and coding/behavioral interview questions
- `chat_sessions`, `chat_messages` (citations JSONB), `web_sources`, `topic_mastery`

## Frontend layout (`frontend/`)

Next.js 15 App Router, TypeScript, Tailwind v4, shadcn/ui, framer-motion, TanStack Query, `react-hook-form` + Zod, `recharts` for progress.

- `(marketing)/` - animated landing page with gradient mesh background
- `(app)/dashboard` - streak ring, countdown to exam date, today's tasks, mastery heatmap
- `(app)/new` - multi-step wizard: mode -> upload dropzone with per-file progress -> level and hours and days sliders -> source mode toggle -> live generation progress
- `(app)/plan/[id]` - calendar and timeline view, expandable day cards, drag to reschedule
- `(app)/study/[taskId]` - notes reader with citation popovers and a side chat drawer
- `(app)/exams` - exam runner with a timer, question palette, and a results screen with per-topic breakdown
- `(app)/chat` - streaming chat, citation chips that open the source page, external link cards

Design direction: dark-first theme with a violet/cyan accent, glass cards, subtle motion on mount, fully responsive, and skeleton loaders everywhere since generation is asynchronous.

## Rollout phases

Phases 1-4 give a working end-to-end product; 5-8 add depth. Each phase ends in something demoable.