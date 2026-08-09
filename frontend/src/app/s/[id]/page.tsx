"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { differenceInCalendarDays, format, isToday, parseISO } from "date-fns";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Flame,
  Timer,
  TrendingUp,
} from "lucide-react";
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
import { Badge, Card, ProgressBar, ProgressRing, SectionHeading, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, examDateFor, formatMinutes, TASK_TYPE_META } from "@/lib/utils";
import type { Day, Doc, Mastery, PrepSession, Progress, Task } from "@/lib/types";

const chartTooltip = {
  background: "#15151f",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 12,
  fontSize: 12,
  color: "#ecebf5",
};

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
      <div className="grid gap-5 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-8">
          <Skeleton className="h-64" />
          <Skeleton className="h-72" />
        </div>
        <div className="space-y-5 xl:col-span-4">
          <Skeleton className="h-56" />
          <Skeleton className="h-40" />
        </div>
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

  const todayIndex = plan?.findIndex((d) => isToday(parseISO(d.date))) ?? -1;
  const today = todayIndex >= 0 ? plan?.[todayIndex] : undefined;
  const nextDay =
    todayIndex >= 0
      ? plan?.[todayIndex + 1]
      : plan?.find((d) => differenceInCalendarDays(parseISO(d.date), new Date()) > 0);

  const daysLeft = Math.max(0, differenceInCalendarDays(examDateFor(session), new Date()));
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
      const day = pastDays[i];
      if (day.tasks > 0 && day.completed >= day.tasks) streak++;
      else if (!isToday(parseISO(day.date))) break;
    }
  }

  const todayDone = today?.tasks.filter((t) => t.status === "completed").length ?? 0;
  const todayPct = today?.tasks.length ? (todayDone / today.tasks.length) * 100 : 0;

  return (
    <div className="grid gap-5 xl:grid-cols-12">
      {/* Main column */}
      <div className="space-y-5 xl:col-span-8">
        <Card className="p-6">
          <SectionHeading
            title={today ? `Today — Day ${today.day_index}` : "Today"}
            description={
              today?.focus ??
              (today ? "Work through these and you're on track." : "Nothing scheduled for today.")
            }
            action={
              <Link
                href={`/s/${id}/plan`}
                className="flex items-center gap-1 text-sm font-medium text-violet-300 transition hover:text-violet-200"
              >
                Full plan <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          {!today || today.tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/12 px-5 py-10 text-center">
              <p className="text-sm text-zinc-300">Today is a rest day in your plan.</p>
              <p className="mt-1 text-xs text-zinc-400">
                Feeling keen? Pull something forward from the full plan.
              </p>
            </div>
          ) : (
            <>
              <ul className="space-y-2">
                {today.tasks.map((task) => (
                  <TaskRow key={task.id} sessionId={id} task={task} />
                ))}
              </ul>
              <div className="mt-5 flex items-center gap-3">
                <ProgressBar value={todayPct} className="h-1.5" />
                <span className="shrink-0 text-xs text-zinc-400">
                  {todayDone}/{today.tasks.length} done
                </span>
              </div>
            </>
          )}
        </Card>

        <div className="grid gap-5 2xl:grid-cols-2">
          <Card className="p-6">
            <SectionHeading
              title="Topic mastery"
              description="How you're scoring per topic across mock exams."
            />
            {!mastery?.length ? (
              <ChartPlaceholder text="Take a mock exam and your per-topic scores will show up here." />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={mastery} layout="vertical" margin={{ left: 4, right: 16 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: "#8f8fa3", fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="topic_title"
                    width={150}
                    tick={{ fill: "#b4b4c4", fontSize: 11 }}
                  />
                  <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} contentStyle={chartTooltip} />
                  <Bar dataKey="score" fill="#8b5cf6" radius={[0, 6, 6, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </Card>

          <Card className="p-6">
            <SectionHeading
              title="Mock exam scores"
              description="Each attempt, in the order you took them."
            />
            {!progress?.exam_history.length ? (
              <ChartPlaceholder text="Your graded mock exam scores will be plotted here." />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart
                  data={progress.exam_history.map((e, i) => ({ ...e, attempt: i + 1 }))}
                  margin={{ left: 0, right: 16, top: 8 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="attempt" tick={{ fill: "#8f8fa3", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#8f8fa3", fontSize: 11 }} />
                  <Tooltip contentStyle={chartTooltip} />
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
      </div>

      {/* Right rail */}
      <aside className="space-y-5 xl:col-span-4">
        <Card className="p-6">
          <div className="flex items-center gap-5">
            <ProgressRing value={completionPct} size={92} stroke={8} />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white">Overall progress</div>
              <div className="mt-1 text-xs text-zinc-400">
                {progress?.completed_tasks ?? 0} of {progress?.total_tasks ?? 0} tasks done
              </div>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-white/8 pt-5">
            <Vital
              icon={<CalendarDays className="h-4 w-4 text-rose-300" />}
              value={daysLeft}
              label="days left"
            />
            <Vital
              icon={<Flame className="h-4 w-4 text-amber-300" />}
              value={streak}
              label="day streak"
            />
            <Vital
              icon={<Timer className="h-4 w-4 text-cyan-300" />}
              value={formatMinutes(progress?.completed_minutes ?? 0)}
              label="studied"
            />
          </dl>
        </Card>

        {nextDay && (
          <Card className="p-6">
            <SectionHeading
              title="Up next"
              description={`Day ${nextDay.day_index} · ${format(parseISO(nextDay.date), "EEE d MMM")}`}
            />
            {nextDay.focus && <p className="-mt-1 mb-3 text-sm text-zinc-300">{nextDay.focus}</p>}
            <ul className="space-y-1.5">
              {nextDay.tasks.slice(0, 4).map((task) => (
                <li key={task.id} className="flex items-center gap-2.5 text-sm text-zinc-300">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400/70" />
                  <span className="min-w-0 flex-1 truncate">{task.title}</span>
                  <span className="shrink-0 text-xs text-zinc-500">
                    {formatMinutes(task.minutes)}
                  </span>
                </li>
              ))}
            </ul>
            {nextDay.tasks.length > 4 && (
              <p className="mt-3 text-xs text-zinc-400">
                +{nextDay.tasks.length - 4} more that day
              </p>
            )}
          </Card>
        )}

        {progress && progress.days.length > 0 && (
          <Card className="p-6">
            <SectionHeading
              title="Consistency"
              description="One square per planned day, filled as you complete it."
            />
            <div className="flex flex-wrap gap-1.5">
              {progress.days.map((day) => {
                const pct = day.tasks ? day.completed / day.tasks : 0;
                return (
                  <div
                    key={day.day_index}
                    title={`Day ${day.day_index} (${format(parseISO(day.date), "MMM d")}): ${day.completed}/${day.tasks} tasks`}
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
            <div className="mt-4 flex items-center gap-2 text-[11px] text-zinc-500">
              <span className="h-3 w-3 rounded bg-white/5" /> none
              <span className="ml-2 h-3 w-3 rounded bg-violet-500/40" /> partial
              <span className="ml-2 h-3 w-3 rounded bg-gradient-to-br from-violet-500 to-cyan-400" />
              complete
            </div>
          </Card>
        )}
      </aside>
    </div>
  );
}

function TaskRow({ sessionId, task }: { sessionId: string; task: Task }) {
  const meta = TASK_TYPE_META[task.type];
  return (
    <li>
      <Link
        href={`/s/${sessionId}/task/${task.id}`}
        className={cn(
          "flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-4 py-3 transition hover:border-white/16 hover:bg-white/[0.07]",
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
            "min-w-0 flex-1 text-sm text-zinc-100",
            task.status === "completed" && "line-through",
          )}
        >
          {task.title}
        </span>
        <Badge className={meta.color}>{meta.label}</Badge>
        <span className="w-12 shrink-0 text-right text-xs text-zinc-400">
          {formatMinutes(task.minutes)}
        </span>
      </Link>
    </li>
  );
}

function Vital({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-zinc-500">
        {icon}
      </dt>
      <dd className="mt-1.5">
        <span className="block text-xl font-bold leading-none text-white">{value}</span>
        <span className="mt-1 block text-[11px] text-zinc-400">{label}</span>
      </dd>
    </div>
  );
}

function ChartPlaceholder({ text }: { text: string }) {
  return (
    <div className="flex h-[260px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/12 px-6 text-center">
      <TrendingUp className="h-6 w-6 text-zinc-600" />
      <p className="max-w-xs text-sm text-zinc-400">{text}</p>
    </div>
  );
}
