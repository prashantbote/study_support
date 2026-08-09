"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronRight, Clock, Loader2, PenSquare, Plus, XCircle } from "lucide-react";
import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Label,
  SectionHeading,
  Select,
} from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Exam, ExamType, PrepSession, Topic } from "@/lib/types";

const EXAM_TYPES: { id: ExamType; label: string; hint: string }[] = [
  { id: "mcq", label: "MCQ only", hint: "Quick-fire multiple choice" },
  { id: "mixed", label: "Mixed", hint: "MCQ plus written answers" },
  { id: "written", label: "Written", hint: "Short and long answers" },
  { id: "interview", label: "Interview", hint: "Spoken-style Q&A" },
];

const EXAM_STATUS_BADGE: Record<string, string> = {
  ready: "bg-emerald-500/15 text-emerald-200 border-emerald-500/30",
  error: "bg-rose-500/15 text-rose-200 border-rose-500/30",
  generating: "bg-amber-500/15 text-amber-200 border-amber-500/30",
};

export default function ExamsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [examType, setExamType] = useState<ExamType>("mixed");
  const [difficulty, setDifficulty] = useState("medium");
  const [numQuestions, setNumQuestions] = useState(10);
  const [topicId, setTopicId] = useState<string>("");

  const { data: session } = useQuery({
    queryKey: ["session", id],
    queryFn: () => api<PrepSession>(`/api/v1/sessions/${id}`),
  });

  const { data: exams } = useQuery({
    queryKey: ["exams", id],
    queryFn: () => api<Exam[]>(`/api/v1/sessions/${id}/exams`),
    refetchInterval: (query) =>
      query.state.data?.some((e) => e.status === "generating") ? 3000 : false,
  });

  const { data: topics } = useQuery({
    queryKey: ["syllabus", id],
    queryFn: () => api<Topic[]>(`/api/v1/sessions/${id}/syllabus`),
  });

  const create = useMutation({
    mutationFn: () =>
      api<Exam>(`/api/v1/sessions/${id}/exams`, {
        method: "POST",
        body: JSON.stringify({
          topic_id: topicId || null,
          exam_type: examType,
          difficulty,
          num_questions: numQuestions,
          duration_minutes: Math.max(10, numQuestions * 3),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["exams", id] });
      setCreating(false);
    },
  });

  const mainTopics = topics?.filter((t) => !t.parent_id) ?? [];
  const noun = session?.mode === "interview" ? "interviews" : "exams";
  const estimatedMinutes = Math.max(10, numQuestions * 3);

  return (
    <div className="space-y-6">
      <SectionHeading
        title={`Mock ${noun}`}
        description="Questions are written from your own material, then graded with feedback so you know exactly what to fix."
        action={
          <Button onClick={() => setCreating((v) => !v)}>
            <Plus className="h-4 w-4" /> New mock
          </Button>
        }
      />

      {creating && (
        <Card className="animate-fade-up p-6">
          <div className="grid gap-6 lg:grid-cols-2 2xl:grid-cols-4">
            <div>
              <Label>Format</Label>
              <div className="grid grid-cols-2 gap-2">
                {EXAM_TYPES.map((type) => (
                  <button
                    key={type.id}
                    onClick={() => setExamType(type.id)}
                    className={cn(
                      "cursor-pointer rounded-xl border p-3 text-left transition",
                      examType === type.id
                        ? "border-violet-500/60 bg-violet-500/12"
                        : "border-white/12 bg-white/[0.03] hover:border-white/20 hover:bg-white/6",
                    )}
                  >
                    <div className="text-sm font-medium text-white">{type.label}</div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">{type.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label hint={mainTopics.length ? `${mainTopics.length} topics` : undefined}>
                Scope
              </Label>
              <Select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                <option value="">Whole syllabus</option>
                {mainTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))}
              </Select>
              <p className="mt-2 text-xs text-zinc-400">
                Narrow this down when you want to drill one weak area.
              </p>
            </div>

            <div>
              <Label>Difficulty</Label>
              <div className="flex gap-2">
                {["easy", "medium", "hard"].map((level) => (
                  <button
                    key={level}
                    onClick={() => setDifficulty(level)}
                    className={cn(
                      "h-11 flex-1 cursor-pointer rounded-xl border text-sm capitalize transition",
                      difficulty === level
                        ? "border-violet-500/60 bg-violet-500/12 text-white"
                        : "border-white/12 bg-white/[0.03] text-zinc-300 hover:border-white/20 hover:bg-white/6",
                    )}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label hint={`about ${estimatedMinutes} min`}>
                Questions:{" "}
                <span className="font-semibold text-violet-300">{numQuestions}</span>
              </Label>
              <input
                type="range"
                min={3}
                max={25}
                value={numQuestions}
                onChange={(e) => setNumQuestions(Number(e.target.value))}
                className="mt-3 w-full cursor-pointer accent-violet-500"
              />
              <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
                <span>3</span>
                <span>25</span>
              </div>
            </div>
          </div>

          {create.isError && (
            <div className="mt-5">
              <ErrorBanner
                message={
                  create.error instanceof Error
                    ? create.error.message
                    : "We couldn't generate that mock."
                }
              />
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-5">
            <p className="text-xs text-zinc-400">
              Generation runs in the background — you can keep studying while it&apos;s written.
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button onClick={() => create.mutate()} loading={create.isPending}>
                Generate mock
              </Button>
            </div>
          </div>
        </Card>
      )}

      {!exams?.length
        ? !creating && (
            <EmptyState
              icon={<PenSquare className="h-7 w-7" />}
              title={`No mock ${noun} yet`}
              description="A mock is the fastest way to find out what you actually know. Weak topics get added back into your plan automatically."
              action={
                <Button onClick={() => setCreating(true)}>
                  <Plus className="h-4 w-4" /> Generate your first mock
                </Button>
              }
            />
          )
        : (
            <div className="space-y-2">
              {exams.map((exam) => (
                <Link key={exam.id} href={`/s/${id}/exams/${exam.id}`} className="block">
                  <Card interactive className="flex items-center gap-4 px-5 py-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/5">
                      {exam.status === "generating" ? (
                        <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
                      ) : exam.status === "error" ? (
                        <XCircle className="h-5 w-5 text-rose-300" />
                      ) : (
                        <PenSquare className="h-5 w-5 text-violet-300" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-white">{exam.title}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
                        <span>{exam.num_questions} questions</span>
                        <span className="text-zinc-600">·</span>
                        <span className="capitalize">{exam.difficulty}</span>
                        <span className="text-zinc-600">·</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {exam.duration_minutes} min
                        </span>
                      </div>
                    </div>

                    <span className="hidden shrink-0 text-xs text-zinc-500 sm:block">
                      {format(new Date(exam.created_at), "MMM d, HH:mm")}
                    </span>
                    <Badge className={EXAM_STATUS_BADGE[exam.status] ?? EXAM_STATUS_BADGE.generating}>
                      {exam.status === "generating" ? "writing..." : exam.status}
                    </Badge>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                  </Card>
                </Link>
              ))}
            </div>
          )}
    </div>
  );
}
