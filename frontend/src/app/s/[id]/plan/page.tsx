"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, isPast, isToday, parseISO } from "date-fns";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Badge, Card, ProgressBar, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, formatMinutes, TASK_TYPE_META } from "@/lib/utils";
import type { Day, Task } from "@/lib/types";

export default function PlanPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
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

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }

  if (!plan?.length) {
    return (
      <Card className="p-10 text-center text-sm text-zinc-500">
        No plan yet — it will appear once generation finishes.
      </Card>
    );
  }

  const toggleOpen = (dayId: string) =>
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (next.has(dayId)) next.delete(dayId);
      else next.add(dayId);
      return next;
    });

  return (
    <div className="relative space-y-3">
      {plan.map((day) => {
        const date = parseISO(day.date);
        const done = day.tasks.filter((t) => t.status === "completed").length;
        const pct = day.tasks.length ? (done / day.tasks.length) * 100 : 0;
        const today = isToday(date);
        const open = openDays.has(day.id) || today;

        return (
          <Card
            key={day.id}
            className={cn(
              "overflow-hidden transition",
              today && "border-violet-500/50 shadow-lg shadow-violet-900/20",
            )}
          >
            <button
              onClick={() => toggleOpen(day.id)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left cursor-pointer"
            >
              <div
                className={cn(
                  "flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border",
                  today
                    ? "border-violet-500/60 bg-violet-500/15 text-violet-200"
                    : isPast(date)
                      ? "border-white/8 bg-white/4 text-zinc-500"
                      : "border-white/10 bg-white/5 text-zinc-300",
                )}
              >
                <span className="text-[10px] uppercase leading-none">{format(date, "MMM")}</span>
                <span className="text-base font-bold leading-tight">{format(date, "d")}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">Day {day.day_index}</span>
                  {today && <Badge className="bg-violet-500/20 text-violet-300 border-violet-500/40">Today</Badge>}
                  <span className="text-xs text-zinc-500">{formatMinutes(day.total_minutes)}</span>
                </div>
                {day.focus && <p className="mt-0.5 truncate text-xs text-zinc-400">{day.focus}</p>}
                <div className="mt-2 max-w-xs">
                  <ProgressBar value={pct} className="h-1.5" />
                </div>
              </div>
              <span className="text-xs text-zinc-500">
                {done}/{day.tasks.length}
              </span>
              <ChevronDown
                className={cn("h-4 w-4 text-zinc-500 transition-transform", open && "rotate-180")}
              />
            </button>

            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <ul className="space-y-1.5 border-t border-white/8 px-5 py-4">
                    {day.tasks.map((task) => {
                      const meta = TASK_TYPE_META[task.type];
                      return (
                        <li key={task.id} className="flex items-center gap-3">
                          <button
                            onClick={() => toggleTask.mutate(task)}
                            title={task.status === "completed" ? "Mark as not done" : "Mark as done"}
                            className="cursor-pointer"
                          >
                            <CheckCircle2
                              className={cn(
                                "h-5 w-5 transition",
                                task.status === "completed"
                                  ? "text-emerald-400"
                                  : "text-zinc-600 hover:text-zinc-400",
                              )}
                            />
                          </button>
                          <Link
                            href={`/s/${id}/task/${task.id}`}
                            className={cn(
                              "flex-1 truncate text-sm text-zinc-200 hover:text-white hover:underline",
                              task.status === "completed" && "line-through opacity-60",
                            )}
                          >
                            {task.title}
                          </Link>
                          <Badge className={meta.color}>{meta.label}</Badge>
                          <span className="w-12 text-right text-xs text-zinc-500">
                            {formatMinutes(task.minutes)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        );
      })}
    </div>
  );
}
