"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  TimerIcon,
  Trophy,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/markdown";
import { Badge, Button, Card, ErrorBanner, ProgressBar, Skeleton, Textarea } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Attempt, Exam, Question } from "@/lib/types";

export default function ExamRunnerPage() {
  const { id, examId } = useParams<{ id: string; examId: string }>();

  const { data: exam } = useQuery({
    queryKey: ["exam", examId],
    queryFn: () => api<Exam>(`/api/v1/exams/${examId}`),
    refetchInterval: (query) => (query.state.data?.status === "generating" ? 3000 : false),
  });

  const { data: questions } = useQuery({
    queryKey: ["questions", examId],
    queryFn: () => api<Question[]>(`/api/v1/exams/${examId}/questions`),
    enabled: exam?.status === "ready",
  });

  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const submittedRef = useRef(false);

  const start = useMutation({
    mutationFn: () => api<Attempt>(`/api/v1/exams/${examId}/attempts`, { method: "POST" }),
    onSuccess: (a) => {
      setAttempt(a);
      setSecondsLeft((exam?.duration_minutes ?? 30) * 60);
    },
  });

  const submit = useMutation({
    mutationFn: () =>
      api<Attempt>(`/api/v1/attempts/${attempt!.id}/submit`, {
        method: "POST",
        body: JSON.stringify({
          answers: Object.entries(answers).map(([question_id, response]) => ({
            question_id,
            response,
          })),
        }),
      }),
    onSuccess: (a) => setAttempt(a),
  });

  const doSubmit = useCallback(() => {
    if (!submittedRef.current && attempt) {
      submittedRef.current = true;
      submit.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, answers]);

  // Countdown timer with auto-submit.
  useEffect(() => {
    if (secondsLeft === null || attempt?.status !== "in_progress") return;
    if (secondsLeft <= 0) {
      doSubmit();
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => (s === null ? null : s - 1)), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft, attempt?.status, doSubmit]);

  // Poll the attempt while grading.
  const { data: gradedAttempt } = useQuery({
    queryKey: ["attempt", attempt?.id],
    queryFn: () => api<Attempt>(`/api/v1/attempts/${attempt!.id}`),
    enabled: !!attempt && (attempt.status === "grading" || submit.isSuccess),
    refetchInterval: (query) => (query.state.data?.status === "graded" ? false : 3000),
  });

  const finalAttempt = gradedAttempt?.status === "graded" ? gradedAttempt : null;

  /* ---------- render states ---------- */

  if (!exam) {
    return <Skeleton className="h-64" />;
  }

  if (exam.status === "generating") {
    return (
      <Card className="mx-auto max-w-lg p-10 text-center">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-violet-400" />
        <h2 className="mt-4 font-semibold text-white">Generating your questions...</h2>
        <p className="mt-1 text-sm text-zinc-400">
          The examiner is reading your materials and writing {exam.num_questions} questions.
        </p>
      </Card>
    );
  }

  if (exam.status === "error") {
    return (
      <Card className="mx-auto max-w-lg p-8">
        <ErrorBanner message={exam.error ?? "Exam generation failed."} />
        <Link href={`/s/${id}/exams`} className="mt-4 inline-block">
          <Button variant="secondary">
            <ArrowLeft className="h-4 w-4" /> Back to mocks
          </Button>
        </Link>
      </Card>
    );
  }

  // Results screen
  if (finalAttempt) {
    const pct = finalAttempt.max_score
      ? Math.round(((finalAttempt.score ?? 0) / finalAttempt.max_score) * 100)
      : 0;
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Card className="p-8 text-center">
          <Trophy className={cn("mx-auto h-12 w-12", pct >= 70 ? "text-amber-400" : "text-zinc-500")} />
          <h2 className="mt-3 text-2xl font-bold text-white">{pct}%</h2>
          <p className="text-sm text-zinc-400">
            {finalAttempt.score} / {finalAttempt.max_score} points — {exam.title}
          </p>
          <div className="mx-auto mt-4 max-w-sm">
            <ProgressBar value={pct} />
          </div>
        </Card>

        <div className="space-y-3">
          {finalAttempt.results?.map((r, i) => {
            const gotFull = (r.score ?? 0) >= r.points;
            const gotZero = !r.score;
            return (
              <Card key={r.question_id} className="p-6">
                <div className="flex items-start gap-3">
                  {gotFull ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  ) : gotZero ? (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                        Question {i + 1} · {r.qtype}
                      </span>
                      <Badge className="bg-white/8 text-zinc-300 border-white/10">
                        {r.score ?? 0}/{r.points} pts
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-white">{r.prompt}</p>
                    {r.response && (
                      <div className="mt-3 rounded-lg bg-white/4 border border-white/8 px-3 py-2">
                        <div className="text-[10px] uppercase text-zinc-500">Your answer</div>
                        <div className="text-sm text-zinc-300 whitespace-pre-wrap">{r.response}</div>
                      </div>
                    )}
                    {r.correct_answer && (
                      <div className="mt-2 rounded-lg bg-emerald-500/5 border border-emerald-500/20 px-3 py-2">
                        <div className="text-[10px] uppercase text-emerald-500">Model answer</div>
                        <div className="text-sm text-zinc-300 whitespace-pre-wrap">{r.correct_answer}</div>
                      </div>
                    )}
                    {r.feedback && <p className="mt-2 text-sm text-cyan-300/90">{r.feedback}</p>}
                    {r.explanation && (
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{r.explanation}</p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        <div className="flex justify-center">
          <Link href={`/s/${id}/exams`}>
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" /> Back to mocks
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Grading in progress
  if (attempt && (attempt.status === "grading" || submit.isSuccess)) {
    return (
      <Card className="mx-auto max-w-lg p-10 text-center">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-cyan-400" />
        <h2 className="mt-4 font-semibold text-white">Grading your answers...</h2>
        <p className="mt-1 text-sm text-zinc-400">
          MCQs are checked instantly; written answers are being reviewed by the AI examiner.
        </p>
      </Card>
    );
  }

  // Not started yet
  if (!attempt) {
    return (
      <Card className="mx-auto max-w-lg p-10 text-center">
        <TimerIcon className="mx-auto h-10 w-10 text-violet-400" />
        <h2 className="mt-4 text-lg font-bold text-white">{exam.title}</h2>
        <p className="mt-2 text-sm text-zinc-400">
          {exam.num_questions} questions · {exam.duration_minutes} minutes · {exam.difficulty}{" "}
          difficulty. The timer starts as soon as you begin.
        </p>
        <Button size="lg" className="mt-6" onClick={() => start.mutate()} loading={start.isPending}>
          Start now
        </Button>
      </Card>
    );
  }

  // Runner
  if (!questions?.length) return <Skeleton className="h-64" />;
  const question = questions[current];
  const minutes = Math.floor((secondsLeft ?? 0) / 60);
  const seconds = (secondsLeft ?? 0) % 60;
  const answered = Object.keys(answers).filter((k) => answers[k]?.trim()).length;

  return (
    <div className="mx-auto flex max-w-4xl gap-6">
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-zinc-400">
            Question <span className="font-semibold text-white">{current + 1}</span> of{" "}
            {questions.length}
          </span>
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold tabular-nums",
              (secondsLeft ?? 0) < 120
                ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                : "bg-white/5 text-zinc-200 border border-white/10",
            )}
          >
            <TimerIcon className="h-4 w-4" />
            {minutes}:{seconds.toString().padStart(2, "0")}
          </span>
        </div>

        <Card className="p-7">
          <div className="mb-1 flex items-center gap-2">
            <Badge className="bg-white/8 text-zinc-300 border-white/10 uppercase">{question.qtype}</Badge>
            <Badge className="bg-white/8 text-zinc-400 border-white/10">{question.points} pts</Badge>
          </div>
          <div className="mt-3">
            <Markdown content={question.prompt} />
          </div>

          {question.qtype === "mcq" && question.options ? (
            <div className="mt-5 space-y-2">
              {question.options.map((option, i) => (
                <button
                  key={i}
                  onClick={() => setAnswers((a) => ({ ...a, [question.id]: option }))}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition cursor-pointer",
                    answers[question.id] === option
                      ? "border-violet-500/60 bg-violet-500/10 text-white"
                      : "border-white/10 bg-white/3 text-zinc-300 hover:bg-white/6",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                      answers[question.id] === option
                        ? "border-violet-400 bg-violet-500 text-white"
                        : "border-white/20 text-zinc-500",
                    )}
                  >
                    {String.fromCharCode(65 + i)}
                  </span>
                  {option}
                </button>
              ))}
            </div>
          ) : (
            <Textarea
              rows={question.qtype === "short" ? 3 : 8}
              className="mt-5"
              placeholder="Type your answer here..."
              value={answers[question.id] ?? ""}
              onChange={(e) => setAnswers((a) => ({ ...a, [question.id]: e.target.value }))}
            />
          )}
        </Card>

        <div className="flex items-center justify-between">
          <Button
            variant="secondary"
            disabled={current === 0}
            onClick={() => setCurrent((c) => c - 1)}
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </Button>
          {current < questions.length - 1 ? (
            <Button onClick={() => setCurrent((c) => c + 1)}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={doSubmit} loading={submit.isPending} variant="primary">
              Submit exam
            </Button>
          )}
        </div>
      </div>

      {/* Question palette */}
      <div className="hidden w-44 shrink-0 sm:block">
        <Card className="p-4">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {answered}/{questions.length} answered
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => setCurrent(i)}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-medium transition cursor-pointer",
                  i === current
                    ? "border-violet-400 bg-violet-500 text-white"
                    : answers[q.id]?.trim()
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-white/10 bg-white/4 text-zinc-500 hover:bg-white/8",
                )}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" className="mt-4 w-full" onClick={doSubmit}>
            Finish early
          </Button>
        </Card>
      </div>
    </div>
  );
}
