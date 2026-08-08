"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronRight, Loader2, PenSquare, Plus, XCircle } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Card, EmptyState, Label } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Exam, ExamType, PrepSession, Topic } from "@/lib/types";

const EXAM_TYPES: { id: ExamType; label: string; hint: string }[] = [
  { id: "mcq", label: "MCQ only", hint: "Quick-fire multiple choice" },
  { id: "mixed", label: "Mixed", hint: "MCQ + written answers" },
  { id: "written", label: "Written", hint: "Short & long answers" },
  { id: "interview", label: "Interview", hint: "Interview-style Q&A" },
];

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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-white">Mock {session?.mode === "interview" ? "interviews" : "exams"}</h2>
          <p className="text-sm text-zinc-400">
            Questions are generated from your own materials and graded by AI.
          </p>
        </div>
        <Button onClick={() => setCreating((v) => !v)}>
          <Plus className="h-4 w-4" /> New mock
        </Button>
      </div>

      {creating && (
        <Card className="p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label>Format</Label>
              <div className="grid grid-cols-2 gap-2">
                {EXAM_TYPES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setExamType(t.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition cursor-pointer",
                      examType === t.id
                        ? "border-violet-500/60 bg-violet-500/10"
                        : "border-white/10 bg-white/3 hover:bg-white/6",
                    )}
                  >
                    <div className="text-sm font-medium text-white">{t.label}</div>
                    <div className="text-[11px] text-zinc-500">{t.hint}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <Label>Scope</Label>
                <select
                  value={topicId}
                  onChange={(e) => setTopicId(e.target.value)}
                  className="h-11 w-full rounded-xl bg-white/5 border border-white/10 px-3 text-sm text-white focus:border-violet-500/60 focus:outline-none [&>option]:bg-zinc-900"
                >
                  <option value="">Whole syllabus</option>
                  {mainTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Difficulty</Label>
                <div className="flex gap-2">
                  {["easy", "medium", "hard"].map((d) => (
                    <button
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className={cn(
                        "flex-1 rounded-xl border py-2 text-sm capitalize transition cursor-pointer",
                        difficulty === d
                          ? "border-violet-500/60 bg-violet-500/10 text-white"
                          : "border-white/10 bg-white/3 text-zinc-400 hover:bg-white/6",
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label>
                  Questions: <span className="font-semibold text-violet-300">{numQuestions}</span>
                </Label>
                <input
                  type="range"
                  min={3}
                  max={25}
                  value={numQuestions}
                  onChange={(e) => setNumQuestions(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button onClick={() => create.mutate()} loading={create.isPending}>
              Generate mock
            </Button>
          </div>
        </Card>
      )}

      {!exams?.length ? (
        !creating && (
          <EmptyState
            icon={<PenSquare className="h-12 w-12" />}
            title="No mocks yet"
            description="Generate your first mock exam to test yourself and find weak topics."
            action={
              <Button onClick={() => setCreating(true)}>
                <Plus className="h-4 w-4" /> New mock
              </Button>
            }
          />
        )
      ) : (
        <div className="space-y-2">
          {exams.map((exam) => (
            <Link key={exam.id} href={`/s/${id}/exams/${exam.id}`} className="block">
              <Card className="glass-hover flex items-center gap-4 px-5 py-4 transition cursor-pointer">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 border border-white/10">
                  {exam.status === "generating" ? (
                    <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
                  ) : exam.status === "error" ? (
                    <XCircle className="h-5 w-5 text-rose-400" />
                  ) : (
                    <PenSquare className="h-5 w-5 text-violet-300" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-white">{exam.title}</div>
                  <div className="text-xs text-zinc-500">
                    {exam.num_questions} questions · {exam.difficulty} ·{" "}
                    {format(new Date(exam.created_at), "MMM d, HH:mm")}
                  </div>
                </div>
                <Badge
                  className={
                    exam.status === "ready"
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : exam.status === "error"
                        ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                        : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  }
                >
                  {exam.status === "generating" ? "generating..." : exam.status}
                </Badge>
                <ChevronRight className="h-4 w-4 text-zinc-600" />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
