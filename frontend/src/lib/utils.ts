import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export const TASK_TYPE_META: Record<string, { label: string; color: string }> = {
  read: { label: "Learn", color: "bg-violet-500/15 text-violet-200 border-violet-500/30" },
  practice: { label: "Practice", color: "bg-cyan-500/15 text-cyan-200 border-cyan-500/30" },
  revise: { label: "Revise", color: "bg-amber-500/15 text-amber-200 border-amber-500/30" },
  mock: { label: "Mock", color: "bg-rose-500/15 text-rose-200 border-rose-500/30" },
};

export const LEVEL_LABELS: Record<string, string> = {
  pass: "Just pass",
  medium: "Good score",
  top: "Top marks",
  junior: "Junior",
  mid: "Mid-level",
  senior: "Senior",
};

export const SESSION_STATUS_META: Record<
  string,
  { label: string; badge: string; dot: string; busy?: boolean }
> = {
  created: {
    label: "Not started",
    badge: "bg-zinc-500/15 text-zinc-200 border-zinc-500/30",
    dot: "bg-zinc-400",
  },
  ingesting: {
    label: "Reading files",
    badge: "bg-amber-500/15 text-amber-200 border-amber-500/30",
    dot: "bg-amber-400",
    busy: true,
  },
  extracting_syllabus: {
    label: "Building syllabus",
    badge: "bg-amber-500/15 text-amber-200 border-amber-500/30",
    dot: "bg-amber-400",
    busy: true,
  },
  planning: {
    label: "Writing your plan",
    badge: "bg-amber-500/15 text-amber-200 border-amber-500/30",
    dot: "bg-amber-400",
    busy: true,
  },
  ready: {
    label: "Ready",
    badge: "bg-emerald-500/15 text-emerald-200 border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  error: {
    label: "Needs attention",
    badge: "bg-rose-500/15 text-rose-200 border-rose-500/30",
    dot: "bg-rose-400",
  },
};

export function sessionStatusMeta(status: string) {
  return SESSION_STATUS_META[status] ?? SESSION_STATUS_META.created;
}

/** Deadline date for a session = start date + days remaining at creation time. */
export function examDateFor(session: { start_date: string; days_remaining: number }): Date {
  const date = new Date(session.start_date);
  date.setDate(date.getDate() + session.days_remaining);
  return date;
}
