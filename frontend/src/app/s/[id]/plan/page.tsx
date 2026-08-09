"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, isPast, isToday, parseISO } from "date-fns";
import { CalendarRange, CheckCircle2, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, ProgressBar, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, formatMinutes, TASK_TYPE_META } from "@/lib/utils";
import type { Day, Task } from "@/lib/types";

const DAYS_PER_WEEK = 7;

export default function PlanPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [closedDays, setClosedDays] = useState<Set<string>>(new Set());
  const [openDays, setOpenDays] = useState<Set<string>>(new Set());

  const { data: plan, isLoading } = useQuery({
    queryKey: ["plan", id],
    queryFn: () => api<Day[]>(`/api/v1/sessions/${id}/plan`),
  });

  const toggleTask = useMutation({
    mutationFn: (task: Task) =>
      api<Task>(`/api/v1/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: task.status === "completed" ? "pending" : "completed",
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plan", id] });
      queryClient.invalidateQueries({ queryKey: ["progress", id] });
    },
  });

  const weeks = useMemo(() => {
    if (!plan?.length) return [];
    const chunks: Day[][] = [];
    for (let i = 0; i < plan.length; i += DAYS_PER_WEEK) {
      chunks.push(plan.slice(i, i + DAYS_PER_WEEK));
    }
    return chunks;
  }, [plan]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }

  if (!plan?.length) {
    return (
      <EmptyState
        icon={<CalendarRange className="h-7 w-7" />}
        title="Your plan isn't built yet"
        description="Once your material finishes processing, a day-by-day schedule will appear here."
        action={
          <Link href={`/s/${id}`}>
            <Button variant="secondary">Back to overview</Button>
          </Link>
        }
      />
    );
  }

  const totalTasks = plan.reduce((sum, day) => sum + day.tasks.length, 0);
  const doneTasks = plan.reduce(
    (sum, day) => sum + day.tasks.filter((t) => t.status === "completed").length,
    0,
  );

  // Today is open unless explicitly closed; every other day is closed unless opened.
  const isOpen = (day: Day) =>
    isToday(parseISO(day.date)) ? !closedDays.has(day.id) : openDays.has(day.id);

  const toggleDay = (day: Day) => {
    if (isToday(parseISO(day.date))) {
      setClosedDays((prev) => {
        const next = new Set(prev);
        if (next.has(day.id)) next.delete(day.id);
        else next.add(day.id);
        return next;
      });
      return;
    }
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (next.has(day.id)) next.delete(day.id);
      else next.add(day.id);
      return next;
    });
  };

  const expandAll = () => {
    setOpenDays(new Set(plan.map((day) => day.id)));
    setClosedDays(new Set());
  };

  const collapseAll = () => {
    setOpenDays(new Set());
    setClosedDays(new Set(plan.filter((day) => isToday(parseISO(day.date))).map((d) => d.id)));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-40">
            <ProgressBar value={totalTasks ? (doneTasks / totalTasks) * 100 : 0} className="h-1.5" />
          </div>
          <p className="text-sm text-zinc-400">
            <span className="font-medium text-white">{doneTasks}</span> of {totalTasks} tasks done
            across {plan.length} days
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={expandAll}>
            Expand all
          </Button>
          <Button variant="ghost" size="sm" onClick={collapseAll}>
            Collapse all
          </Button>
        </div>
      </div>

      {weeks.map((week, weekIndex) => {
        const weekTasks = week.reduce((sum, day) => sum + day.tasks.length, 0);
        const weekDone = week.reduce(
          (sum, day) => sum + day.tasks.filter((t) => t.status === "completed").length,
          0,
        );
        const weekMinutes = week.reduce((sum, day) => sum + day.total_minutes, 0);
        const first = parseISO(week[0].date);
        const last = parseISO(week[week.length - 1].date);

        return (
          <section key={weekIndex}>
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-white/8 pb-2.5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-violet-300">
                Week {weekIndex + 1}
              </h2>
              <span className="text-xs text-zinc-400">
                {format(first, "d MMM")} – {format(last, "d MMM")}
              </span>
              <span className="ml-auto text-xs text-zinc-400">
                {weekDone}/{weekTasks} tasks · {formatMinutes(weekMinutes)}
              </span>
            </div>

            <div className="grid items-start gap-3 xl:grid-cols-2 2xl:grid-cols-3">
              {week.map((day) => {
                const date = parseISO(day.date);
                const done = day.tasks.filter((t) => t.status === "completed").length;
                const pct = day.tasks.length ? (done / day.tasks.length) * 100 : 0;
                const today = isToday(date);
                const open = isOpen(day);

                return (
                  <Card
                    key={day.id}
                    className={cn(
                      "overflow-hidden",
                      today && "border-violet-500/50 shadow-lg shadow-violet-950/30",
                    )}
                  >
                    <button
                      onClick={() => toggleDay(day)}
                      className="flex w-full cursor-pointer items-center gap-4 px-4 py-3.5 text-left"
                    >
                      <div
                        className={cn(
                          "flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border",
                          today
                            ? "border-violet-500/60 bg-violet-500/15 text-violet-100"
                            : isPast(date)
                              ? "border-white/8 bg-white/4 text-zinc-400"
                              : "border-white/12 bg-white/6 text-zinc-200",
                        )}
                      >
                        <span className="text-[10px] uppercase leading-none">
                          {format(date, "MMM")}
                        </span>
                        <span className="text-base font-bold leading-tight">
                          {format(date, "d")}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">
                            Day {day.day_index}
                          </span>
                          {today && (
                            <Badge className="border-violet-500/40 bg-violet-500/20 text-violet-200">
                              Today
                            </Badge>
                          )}
                          <span className="text-xs text-zinc-500">
                            {formatMinutes(day.total_minutes)}
                          </span>
                        </div>
                        {day.focus && (
                          <p className="mt-0.5 truncate text-xs text-zinc-400">{day.focus}</p>
                        )}
                        <div className="mt-2 flex items-center gap-2">
                          <ProgressBar value={pct} className="h-1" />
                          <span className="shrink-0 text-[11px] text-zinc-500">
                            {done}/{day.tasks.length}
                          </span>
                        </div>
                      </div>

                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-zinc-500 transition-transform",
                          open && "rotate-180",
                        )}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          {day.tasks.length === 0 ? (
                            <p className="border-t border-white/8 px-4 py-4 text-xs text-zinc-400">
                              A planned rest day. Enjoy it.
                            </p>
                          ) : (
                            <ul className="space-y-1.5 border-t border-white/8 px-4 py-3.5">
                              {day.tasks.map((task) => {
                                const meta = TASK_TYPE_META[task.type];
                                return (
                                  <li key={task.id} className="flex items-center gap-2.5">
                                    <button
                                      onClick={() => toggleTask.mutate(task)}
                                      title={
                                        task.status === "completed"
                                          ? "Mark as not done"
                                          : "Mark as done"
                                      }
                                      className="shrink-0 cursor-pointer"
                                    >
                                      <CheckCircle2
                                        className={cn(
                                          "h-5 w-5 transition",
                                          task.status === "completed"
                                            ? "text-emerald-400"
                                            : "text-zinc-600 hover:text-zinc-300",
                                        )}
                                      />
                                    </button>
                                    <Link
                                      href={`/s/${id}/task/${task.id}`}
                                      className={cn(
                                        "min-w-0 flex-1 truncate text-sm text-zinc-200 transition hover:text-white hover:underline",
                                        task.status === "completed" &&
                                          "line-through opacity-60",
                                      )}
                                    >
                                      {task.title}
                                    </Link>
                                    <Badge className={meta.color}>{meta.label}</Badge>
                                    <span className="w-11 shrink-0 text-right text-xs text-zinc-500">
                                      {formatMinutes(task.minutes)}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
