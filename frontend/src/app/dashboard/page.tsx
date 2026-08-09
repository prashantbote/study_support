"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { differenceInCalendarDays, format } from "date-fns";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CalendarDays,
  Clock,
  Layers,
  Plus,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, EmptyState, Skeleton, StatCard } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { examDateFor, greeting, LEVEL_LABELS, sessionStatusMeta } from "@/lib/utils";
import type { PrepSession } from "@/lib/types";

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: sessions, isLoading } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => api<PrepSession[]>("/api/v1/sessions"),
  });

  const ready = sessions?.filter((s) => s.status === "ready").length ?? 0;
  const upcoming = (sessions ?? [])
    .map((s) => differenceInCalendarDays(examDateFor(s), new Date()))
    .filter((days) => days >= 0)
    .sort((a, b) => a - b)[0];

  const firstName = user?.name?.split(" ")[0] ?? "there";

  return (
    <AppShell>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        subtitle={
          sessions?.length
            ? "Here's everything you're preparing for right now."
            : "Let's set up your first preparation."
        }
        actions={
          <Link href="/new">
            <Button size="lg">
              <Plus className="h-4 w-4" /> New preparation
            </Button>
          </Link>
        }
      />

      {sessions && sessions.length > 0 && (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            icon={<Layers className="h-5 w-5" />}
            value={sessions.length}
            label={sessions.length === 1 ? "preparation in total" : "preparations in total"}
            tone="violet"
          />
          <StatCard
            icon={<Sparkles className="h-5 w-5" />}
            value={ready}
            label="with a plan ready to study"
            tone="emerald"
          />
          <StatCard
            icon={<CalendarDays className="h-5 w-5" />}
            value={upcoming === undefined ? "—" : upcoming === 0 ? "Today" : `${upcoming} days`}
            label="until your nearest deadline"
            tone="rose"
          />
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : !sessions?.length ? (
        <EmptyState
          icon={<BookOpen className="h-7 w-7" />}
          title="Nothing on your desk yet"
          description="Create your first preparation: upload the material you have, tell it how much time is left, and get a day-by-day plan built around it."
          action={
            <Link href="/new">
              <Button size="lg">
                <Plus className="h-4 w-4" /> Create your first preparation
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {sessions.map((session) => {
            const status = sessionStatusMeta(session.status);
            const daysLeft = differenceInCalendarDays(examDateFor(session), new Date());
            return (
              <Link key={session.id} href={`/s/${session.id}`} className="group">
                <Card interactive className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-gradient-to-br from-violet-600/40 to-cyan-500/30">
                      {session.mode === "exam" ? (
                        <BookOpen className="h-4.5 w-4.5 text-violet-200" />
                      ) : (
                        <Briefcase className="h-4.5 w-4.5 text-cyan-200" />
                      )}
                    </span>
                    <Badge className={status.badge}>{status.label}</Badge>
                  </div>

                  <h3 className="mt-4 line-clamp-2 font-semibold leading-snug text-white">
                    {session.title}
                  </h3>
                  <p className="mt-1 text-xs capitalize text-zinc-400">
                    {session.mode} · {LEVEL_LABELS[session.target_level] ?? session.target_level}
                  </p>

                  <div className="mt-auto pt-5">
                    <div className="flex items-center gap-4 text-xs text-zinc-400">
                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {daysLeft > 0
                          ? `${daysLeft} days left`
                          : daysLeft === 0
                            ? "Due today"
                            : "Deadline passed"}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        {session.daily_hours}h/day
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/8 pt-3 text-xs">
                      <span className="text-zinc-500">
                        Started {format(new Date(session.created_at), "MMM d")}
                      </span>
                      <span className="flex items-center gap-1 font-medium text-violet-300 opacity-0 transition group-hover:opacity-100">
                        Open <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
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
