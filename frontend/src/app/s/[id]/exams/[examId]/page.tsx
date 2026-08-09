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
  Plus,
  TimerIcon,
  Trophy,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/markdown";
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  ProgressBar,
  ProgressRing,
  Skeleton,
  Textarea,
} from "@/components/ui";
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
      <StatusCard
        icon={<Loader2 className="h-10 w-10 animate-spin text-violet-300" />}
        title="Writing your questions"
        text={`The examiner is reading your material and writing ${exam.num_questions} questions. This page updates itself.`}
      />
    );
  }

  if (exam.status === "error") {
    return (
      <Card className="mx-auto w-full max-w-xl p-8">
        <ErrorBanner message={exam.error ?? "This mock couldn't be generated."} />
        <p className="mt-4 text-sm text-zinc-400">
          This usually means there wasn&apos;t enough material on the chosen topic. Try a wider scope
          or fewer questions.
        </p>
        <Link href={`/s/${id}/exams`} className="mt-5 inline-block">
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
    const results = finalAttempt.results ?? [];
    const fullMarks = results.filter((r) => (r.score ?? 0) >= r.points).length;
    const missed = results.filter((r) => !r.score).length;
    const verdict =
      pct >= 85
        ? "Comfortably strong. Keep this topic warm with short revisions."
        : pct >= 70
          ? "Solid pass territory. Tighten the questions you dropped marks on."
          : pct >= 50
            ? "Halfway there. The misses below are your highest-value revision."
            : "Worth a full re-read before your next attempt. Start with the misses below.";

    return (
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <Card className="p-7">
          <div className="flex flex-wrap items-center gap-7">
            <ProgressRing value={pct} size={112} stroke={9} sublabel="scored" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Trophy className={cn("h-5 w-5", pct >= 70 ? "text-amber-300" : "text-zinc-500")} />
                <h2 className="text-lg font-bold text-white">{exam.title}</h2>
              </div>
              <p className="mt-1.5 text-sm text-zinc-300">{verdict}</p>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <Stat label="points" value={`${finalAttempt.score} / ${finalAttempt.max_score}`} />
                <Stat label="full marks" value={`${fullMarks} of ${results.length}`} />
                <Stat label="missed entirely" value={missed} />
              </div>
              <div className="mt-4 max-w-md">
                <ProgressBar value={pct} />
              </div>
            </div>
          </div>
        </Card>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-violet-300">
            Question by question
          </h3>
          {results.map((result, i) => {
            const gotFull = (result.score ?? 0) >= result.points;
            const gotZero = !result.score;
            return (
              <Card key={result.question_id} className="p-6">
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
                      <span className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                        Question {i + 1} · {result.qtype}
                      </span>
                      <Badge>
                        {result.score ?? 0}/{result.points} pts
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm font-medium text-white">{result.prompt}</p>

                    {result.response && (
                      <ReviewBlock label="Your answer" tone="neutral">
                        {result.response}
                      </ReviewBlock>
                    )}
                    {result.correct_answer && (
                      <ReviewBlock label="Model answer" tone="positive">
                        {result.correct_answer}
                      </ReviewBlock>
                    )}
                    {result.feedback && (
                      <p className="mt-3 text-sm leading-relaxed text-cyan-200">{result.feedback}</p>
                    )}
                    {result.explanation && (
                      <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                        {result.explanation}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href={`/s/${id}/exams`}>
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" /> Back to mocks
            </Button>
          </Link>
          <Link href={`/s/${id}/exams`}>
            <Button>
              <Plus className="h-4 w-4" /> Take another mock
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Grading in progress
  if (attempt && (attempt.status === "grading" || submit.isSuccess)) {
    return (
      <StatusCard
        icon={<Loader2 className="h-10 w-10 animate-spin text-cyan-300" />}
        title="Grading your answers"
        text="Multiple choice is already scored. Written answers are being reviewed and given feedback."
      />
    );
  }

  // Not started yet
  if (!attempt) {
    return (
      <Card className="mx-auto w-full max-w-xl p-10 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-500/15">
          <TimerIcon className="h-7 w-7 text-violet-200" />
        </span>
        <h2 className="mt-5 text-xl font-bold text-white">{exam.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-300">
          {exam.num_questions} questions, {exam.duration_minutes} minutes, {exam.difficulty}{" "}
          difficulty. The clock starts the moment you begin, and it auto-submits when time runs out.
        </p>
        <Button size="lg" className="mt-7" onClick={() => start.mutate()} loading={start.isPending}>
          Start the clock
        </Button>
        <Link
          href={`/s/${id}/exams`}
          className="mt-4 block text-xs text-zinc-400 transition hover:text-zinc-200"
        >
          Not now, take me back
        </Link>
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
    <div className="mx-auto flex w-full max-w-6xl gap-6">
      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-zinc-400">
            Question <span className="font-semibold text-white">{current + 1}</span> of{" "}
            {questions.length}
          </span>
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold tabular-nums",
              (secondsLeft ?? 0) < 120
                ? "animate-pulse border-rose-500/30 bg-rose-500/15 text-rose-200"
                : "border-white/12 bg-white/5 text-zinc-100",
            )}
          >
            <TimerIcon className="h-4 w-4" />
            {minutes}:{seconds.toString().padStart(2, "0")}
          </span>
        </div>

        <ProgressBar value={(answered / questions.length) * 100} className="h-1" />

        <Card className="p-7">
          <div className="mb-1 flex items-center gap-2">
            <Badge className="border-white/12 bg-white/8 uppercase text-zinc-200">
              {question.qtype}
            </Badge>
            <Badge>{question.points} pts</Badge>
          </div>
          <div className="mt-3">
            <Markdown content={question.prompt} />
          </div>

          {question.qtype === "mcq" && question.options ? (
            <div className="mt-6 space-y-2">
              {question.options.map((option, i) => (
                <button
                  key={i}
                  onClick={() => setAnswers((a) => ({ ...a, [question.id]: option }))}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition",
                    answers[question.id] === option
                      ? "border-violet-500/60 bg-violet-500/12 text-white"
                      : "border-white/12 bg-white/[0.03] text-zinc-200 hover:border-white/20 hover:bg-white/6",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                      answers[question.id] === option
                        ? "border-violet-400 bg-violet-500 text-white"
                        : "border-white/20 text-zinc-400",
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
              className="mt-6"
              placeholder="Write your answer here. Partial credit is a real thing — put down what you know."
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
            <Button onClick={doSubmit} loading={submit.isPending}>
              Submit for grading
            </Button>
          )}
        </div>
      </div>

      {/* Question palette */}
      <div className="hidden w-48 shrink-0 sm:block">
        <Card className="sticky top-32 p-4">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            {answered}/{questions.length} answered
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => setCurrent(i)}
                title={`Question ${i + 1}`}
                className={cn(
                  "flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border text-xs font-medium transition",
                  i === current
                    ? "border-violet-400 bg-violet-500 text-white"
                    : answers[q.id]?.trim()
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-white/12 bg-white/4 text-zinc-400 hover:bg-white/8",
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

function StatusCard({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <Card className="mx-auto w-full max-w-xl p-10 text-center">
      <div className="flex justify-center">{icon}</div>
      <h2 className="mt-5 text-lg font-semibold text-white">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">{text}</p>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <span>
      <span className="block font-semibold text-white">{value}</span>
      <span className="block text-xs text-zinc-400">{label}</span>
    </span>
  );
}

function ReviewBlock({
  label,
  tone,
  children,
}: {
  label: string;
  tone: "neutral" | "positive";
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mt-3 rounded-xl border px-3.5 py-2.5",
        tone === "positive"
          ? "border-emerald-500/25 bg-emerald-500/[0.07]"
          : "border-white/10 bg-white/4",
      )}
    >
      <div
        className={cn(
          "text-[10px] font-semibold uppercase tracking-wider",
          tone === "positive" ? "text-emerald-300" : "text-zinc-400",
        )}
      >
        {label}
      </div>
      <div className="mt-1 whitespace-pre-wrap text-sm text-zinc-200">{children}</div>
    </div>
  );
}
