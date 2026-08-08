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

export const TASK_TYPE_META: Record<string, { label: string; color: string }> = {
  read: { label: "Learn", color: "bg-violet-500/15 text-violet-300 border-violet-500/30" },
  practice: { label: "Practice", color: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30" },
  revise: { label: "Revise", color: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  mock: { label: "Mock", color: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};

export const LEVEL_LABELS: Record<string, string> = {
  pass: "Just pass",
  medium: "Good score",
  top: "Top marks",
  junior: "Junior",
  mid: "Mid-level",
  senior: "Senior",
};
