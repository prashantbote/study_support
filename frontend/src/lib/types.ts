export interface User {
  id: string;
  email: string;
  name: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export type SessionMode = "exam" | "interview";
export type SourceMode = "docs_only" | "docs_plus_web";
export type SessionStatus =
  | "created"
  | "ingesting"
  | "extracting_syllabus"
  | "planning"
  | "ready"
  | "error";

export interface PrepSession {
  id: string;
  mode: SessionMode;
  title: string;
  subject: string | null;
  target_level: string;
  daily_hours: number;
  days_remaining: number;
  start_date: string;
  source_mode: SourceMode;
  status: SessionStatus;
  status_detail: string | null;
  created_at: string;
}

export interface Doc {
  id: string;
  filename: string;
  mime_type: string | null;
  size_bytes: number | null;
  num_pages: number | null;
  num_chunks: number | null;
  status: "pending_upload" | "uploaded" | "processing" | "ready" | "error";
  error: string | null;
  created_at: string;
}

export interface Topic {
  id: string;
  parent_id: string | null;
  title: string;
  summary: string | null;
  difficulty: "easy" | "medium" | "hard";
  est_minutes: number;
  order_index: number;
}

export type TaskType = "read" | "practice" | "revise" | "mock";
export type TaskStatus = "pending" | "in_progress" | "completed";

export interface Task {
  id: string;
  day_id: string;
  topic_id: string | null;
  type: TaskType;
  title: string;
  description: string | null;
  minutes: number;
  order_index: number;
  status: TaskStatus;
  completed_at: string | null;
}

export interface Day {
  id: string;
  day_index: number;
  date: string;
  total_minutes: number;
  focus: string | null;
  tasks: Task[];
}

export interface Citation {
  n: number;
  document: string;
  page: number | null;
  chunk_id: string;
  heading?: string | null;
}

export interface WebLink {
  url: string;
  title: string;
  snippet: string;
}

export interface Note {
  id: string;
  task_id: string;
  topic_id: string | null;
  content_md: string | null;
  citations: Citation[] | null;
  web_links: WebLink[] | null;
  status: "pending" | "generating" | "ready" | "error";
  error: string | null;
}

export type ExamType = "mcq" | "mixed" | "written" | "interview";

export interface Exam {
  id: string;
  topic_id: string | null;
  title: string;
  exam_type: ExamType;
  difficulty: string;
  num_questions: number;
  duration_minutes: number;
  status: "generating" | "ready" | "error";
  error: string | null;
  created_at: string;
}

export interface Question {
  id: string;
  qtype: "mcq" | "short" | "long" | "coding" | "behavioral";
  prompt: string;
  options: string[] | null;
  difficulty: string;
  points: number;
  order_index: number;
}

export interface AnswerResult {
  question_id: string;
  prompt: string;
  qtype: string;
  options: string[] | null;
  response: string | null;
  correct_answer: string | null;
  explanation: string | null;
  score: number | null;
  points: number;
  feedback: string | null;
}

export interface Attempt {
  id: string;
  exam_id: string;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  max_score: number;
  status: "in_progress" | "grading" | "graded";
  results: AnswerResult[] | null;
}

export interface Chat {
  id: string;
  session_id: string;
  title: string;
  created_at: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: Citation[] | null;
  web_sources: WebLink[] | null;
  created_at: string;
}

export interface Mastery {
  topic_id: string;
  topic_title: string;
  score: number;
  attempts: number;
}

export interface Progress {
  total_tasks: number;
  completed_tasks: number;
  total_minutes: number;
  completed_minutes: number;
  days_total: number;
  exam_history: { score: number; max_score: number; pct: number; submitted_at: string | null }[];
  days: { day_index: number; date: string; tasks: number; completed: number }[];
}
