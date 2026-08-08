# Frontend — Next.js 15

StudyPilot's UI: dark glassmorphism theme, framer-motion animations, TanStack Query data layer.

## Pages

- `/` — animated landing page
- `/login`, `/register` — JWT auth
- `/dashboard` — your preparations with status badges
- `/new` — 4-step wizard (goal → targets → upload → launch)
- `/s/[id]` — overview: progress ring, countdown, streak, today's tasks, mastery + score charts, consistency heatmap (shows a live pipeline progress screen while the plan generates)
- `/s/[id]/plan` — day-by-day timeline with expandable day cards and task check-off
- `/s/[id]/task/[taskId]` — study notes reader with hoverable citation chips and source list
- `/s/[id]/exams` + `/s/[id]/exams/[examId]` — mock builder, timed runner with question palette, graded results with feedback
- `/s/[id]/chat` — streaming tutor chat with citations and web link cards

## Run

```bash
npm install
copy .env.example .env.local   # points at http://localhost:8000 by default
npm run dev
```
