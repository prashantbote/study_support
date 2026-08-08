"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { differenceInCalendarDays, format, isToday, parseISO } from "date-fns";
import { ArrowRight, CalendarDays, CheckCircle2, Flame, Target } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GenerationProgress } from "@/components/generation-progress";
import { Badge, Card, ProgressBar, ProgressRing, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, formatMinutes, TASK_TYPE_META } from "@/lib/utils";
import type { Day, Doc, Mastery, PrepSession, Progress } from "@/lib/types";

export default function SessionOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: session } = useQuery({
    queryKey: ["session", id],
    queryFn: () => api<PrepSession>(`/api/v1/sessions/${id}`),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && !["ready", "error", "created"].includes(status) ? 3000 : false;
    },
  });

  const generating =
    session && ["ingesting", "extracting_syllabus", "planning"].includes(session.status);

  const { data: docs } = useQuery({
    queryKey: ["documents", id],
    queryFn: () => api<Doc[]>(`/api/v1/sessions/${id}/documents`),
    enabled: !!generating,
    refetchInterval: 4000,
  });

  const { data: plan } = useQuery({
    queryKey: ["plan", id],
    queryFn: () => api<Day[]>(`/api/v1/sessions/${id}/plan`),
    enabled: session?.status === "ready",
  });

  const { data: progress } = useQuery({
    queryKey: ["progress", id],
    queryFn: () => api<Progress>(`/api/v1/sessions/${id}/progress`),
    enabled: session?.status === "ready",
  });

  const { data: mastery } = useQuery({
    queryKey: ["mastery", id],
    queryFn: () => api<Mastery[]>(`/api/v1/sessions/${id}/mastery`),
    enabled: session?.status === "ready",
  });

  const retry = useMutation({
    mutationFn: () => api(`/api/v1/sessions/${id}/generate`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["session", id] }),
  });

  if (!session) {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-36" />
        ))}
      </div>
    );
  }

  if (session.status !== "ready") {
    return (
      <GenerationProgress
        session={session}
        docs={docs}
        onRetry={() => retry.mutate()}
        retrying={retry.isPending}
      />
    );
  }

  const today = plan?.find((d) => isToday(parseISO(d.date)));
  const examDate = parseISO(session.start_date);
  examDate.setDate(examDate.getDate() + session.days_remaining);
  const daysLeft = Math.max(0, differenceInCalendarDays(examDate, new Date()));
  const completionPct = progress?.total_tasks
    ? (progress.completed_tasks / progress.total_tasks) * 100
    : 0;

  // Streak: consecutive fully-completed days ending today/yesterday.
  let streak = 0;
  if (progress) {
    const pastDays = progress.days.filter(
      (d) => differenceInCalendarDays(new Date(), parseISO(d.date)) >= 0,
    );
    for (let i = pastDays.length - 1; i >= 0; i--) {
      const d = pastDays[i];
      if (d.tasks > 0 && d.completed >= d.tasks) streak++;
      else if (!isToday(parseISO(d.date))) break;
    }
  }

  return (
    <div className="space-y-6">
      {/* Stat row */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="flex items-center gap-4 p-5">
          <ProgressRing value={completionPct} size={72} stroke={7} />
          <div>
            <div className="text-sm font-semibold text-white">Overall progress</div>
            <div className="text-xs text-zinc-400">
              {progress?.completed_tasks ?? 0}/{progress?.total_tasks ?? 0} tasks done
            </div>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30">
            <CalendarDays className="h-5 w-5 text-rose-300" />
          </span>
          <div>
            <div className="text-2xl font-bold text-white leading-none">{daysLeft}</div>
            <div className="mt-1 text-xs text-zinc-400">
              days until your {session.mode === "exam" ? "exam" : "interview"}
            </div>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/30">
            <Flame className="h-5 w-5 text-amber-300" />
          </span>
          <div>
            <div className="text-2xl font-bold text-white leading-none">{streak}</div>
            <div className="mt-1 text-xs text-zinc-400">day streak</div>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30">
            <Target className="h-5 w-5 text-cyan-300" />
          </span>
          <div>
            <div className="text-2xl font-bold text-white leading-none">
              {formatMinutes(progress?.completed_minutes ?? 0)}
            </div>
            <div className="mt-1 text-xs text-zinc-400">studied so far</div>
          </div>
        </Card>
      </div>

      {/* Today's tasks */}
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-white">
            {today ? `Today — Day ${today.day_index}` : "Today"}
            {today?.focus && <span className="ml-2 text-sm font-normal text-zinc-400">{today.focus}</span>}
          </h2>
          <Link href={`/s/${id}/plan`} className="flex items-center gap-1 text-sm text-violet-400 hover:underline">
            Full plan <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {!today || today.tasks.length === 0 ? (
          <p className="py-6 text-center text-sm text-zinc-500">
            No tasks scheduled for today. Check the full plan.
          </p>
        ) : (
          <ul className="space-y-2">
            {today.tasks.map((task) => {
              const meta = TASK_TYPE_META[task.type];
              return (
                <li key={task.id}>
                  <Link
                    href={`/s/${id}/task/${task.id}`}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border border-white/8 bg-white/3 px-4 py-3 transition hover:bg-white/6",
                      task.status === "completed" && "opacity-60",
                    )}
                  >
                    <CheckCircle2
                      className={cn(
                        "h-5 w-5 shrink-0",
                        task.status === "completed" ? "text-emerald-400" : "text-zinc-600",
                      )}
                    />
                    <span
                      className={cn(
                        "flex-1 text-sm text-zinc-200",
                        task.status === "completed" && "line-through",
                      )}
                    >
                      {task.title}
                    </span>
                    <Badge className={meta.color}>{meta.label}</Badge>
                    <span className="w-12 text-right text-xs text-zinc-500">
                      {formatMinutes(task.minutes)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {today && today.tasks.length > 0 && (
          <div className="mt-4">
            <ProgressBar
              value={
                (today.tasks.filter((t) => t.status === "completed").length / today.tasks.length) * 100
              }
            />
          </div>
        )}
      </Card>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-white">Topic mastery</h2>
          {!mastery?.length ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              Take a mock exam to start tracking mastery per topic.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={mastery} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: "#71717a", fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="topic_title"
                  width={140}
                  tick={{ fill: "#a1a1aa", fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={{
                    background: "#15151f",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="score" fill="#8b5cf6" radius={[0, 6, 6, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-white">Mock exam scores</h2>
          {!progress?.exam_history.length ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              Your graded mock exam scores will appear here.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart
                data={progress.exam_history.map((e, i) => ({ ...e, attempt: i + 1 }))}
                margin={{ left: 0, right: 16, top: 8 }}
              >
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="attempt" tick={{ fill: "#71717a", fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: "#71717a", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "#15151f",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="pct"
                  stroke="#22d3ee"
                  strokeWidth={2.5}
                  dot={{ fill: "#22d3ee", r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Day heatmap */}
      {progress && progress.days.length > 0 && (
        <Card className="p-6">
          <h2 className="mb-4 font-semibold text-white">Consistency</h2>
          <div className="flex flex-wrap gap-1.5">
            {progress.days.map((d) => {
              const pct = d.tasks ? d.completed / d.tasks : 0;
              return (
                <div
                  key={d.day_index}
                  title={`Day ${d.day_index} (${format(parseISO(d.date), "MMM d")}): ${d.completed}/${d.tasks} tasks`}
                  className={cn(
                    "h-6 w-6 rounded-md border border-white/10",
                    pct === 0 && "bg-white/5",
                    pct > 0 && pct < 1 && "bg-violet-500/40",
                    pct >= 1 && "bg-gradient-to-br from-violet-500 to-cyan-400",
                  )}
                />
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
