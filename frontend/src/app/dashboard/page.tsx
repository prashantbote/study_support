"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { differenceInCalendarDays, format } from "date-fns";
import { BookOpen, Briefcase, CalendarDays, Clock, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { LEVEL_LABELS } from "@/lib/utils";
import type { PrepSession } from "@/lib/types";

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  created: { label: "Setting up", cls: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30" },
  ingesting: { label: "Processing files", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  extracting_syllabus: { label: "Building syllabus", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  planning: { label: "Planning", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  ready: { label: "Ready", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  error: { label: "Error", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};

export default function DashboardPage() {
  const { data: sessions, isLoading } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => api<PrepSession[]>("/api/v1/sessions"),
  });

  return (
    <AppShell>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Your preparations</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Pick up where you left off, or start a new one.
          </p>
        </div>
        <Link href="/new">
          <Button size="lg">
            <Plus className="h-4 w-4" /> New preparation
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : !sessions?.length ? (
        <EmptyState
          icon={<BookOpen className="h-12 w-12" />}
          title="Nothing here yet"
          description="Create your first preparation: upload materials, set your goal, and get a personalized plan."
          action={
            <Link href="/new">
              <Button>
                <Plus className="h-4 w-4" /> New preparation
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {sessions.map((s) => {
            const badge = STATUS_BADGES[s.status] ?? STATUS_BADGES.created;
            const examDate = new Date(s.start_date);
            examDate.setDate(examDate.getDate() + s.days_remaining);
            const daysLeft = differenceInCalendarDays(examDate, new Date());
            return (
              <Link key={s.id} href={`/s/${s.id}`}>
                <Card className="glass-hover h-full p-6 transition cursor-pointer">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/40 to-cyan-500/40 border border-white/10">
                        {s.mode === "exam" ? (
                          <BookOpen className="h-4 w-4 text-violet-300" />
                        ) : (
                          <Briefcase className="h-4 w-4 text-cyan-300" />
                        )}
                      </span>
                      <div>
                        <h3 className="font-semibold text-white leading-tight">{s.title}</h3>
                        <p className="text-xs text-zinc-500 capitalize">
                          {s.mode} · {LEVEL_LABELS[s.target_level] ?? s.target_level}
                        </p>
                      </div>
                    </div>
                    <Badge className={badge.cls}>{badge.label}</Badge>
                  </div>
                  <div className="mt-5 flex items-center gap-4 text-xs text-zinc-400">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {daysLeft > 0 ? `${daysLeft} days left` : "Deadline reached"}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {s.daily_hours}h/day
                    </span>
                    <span className="ml-auto text-zinc-600">
                      {format(new Date(s.created_at), "MMM d")}
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
