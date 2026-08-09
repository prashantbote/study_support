"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  FileText,
  Globe,
  Lock,
  Rocket,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { UploadDropzone } from "@/components/upload-dropzone";
import { Button, Card, ErrorBanner, Input, Label } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, formatMinutes } from "@/lib/utils";
import type { Doc, PrepSession, SessionMode, SourceMode } from "@/lib/types";

const STEPS = ["Goal", "Targets", "Materials", "Launch"];

const EXAM_LEVELS = [
  { id: "pass", title: "Just pass", text: "Cover the essentials and the scoring topics" },
  { id: "medium", title: "Good score", text: "Balanced coverage with steady practice" },
  { id: "top", title: "Top marks", text: "Deep mastery, hard problems, plenty of mocks" },
];
const INTERVIEW_LEVELS = [
  { id: "junior", title: "Junior", text: "Fundamentals and the questions that always come up" },
  { id: "mid", title: "Mid-level", text: "Applied problem solving and real scenarios" },
  { id: "senior", title: "Senior", text: "Depth, system design and judgement calls" },
];

export default function NewSessionWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Step state
  const [mode, setMode] = useState<SessionMode>("exam");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [level, setLevel] = useState("medium");
  const [dailyHours, setDailyHours] = useState(2);
  const [daysRemaining, setDaysRemaining] = useState(14);
  const [sourceMode, setSourceMode] = useState<SourceMode>("docs_only");
  const [session, setSession] = useState<PrepSession | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<Doc[]>([]);

  const levels = mode === "exam" ? EXAM_LEVELS : INTERVIEW_LEVELS;
  const levelTitle = levels.find((l) => l.id === level)?.title ?? level;

  const nextFromTargets = async () => {
    setError("");
    setBusy(true);
    try {
      const created = await api<PrepSession>("/api/v1/sessions", {
        method: "POST",
        body: JSON.stringify({
          mode,
          title: title.trim(),
          subject: subject.trim() || null,
          target_level: level,
          daily_hours: dailyHours,
          days_remaining: daysRemaining,
          source_mode: sourceMode,
        }),
      });
      setSession(created);
      setStep(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const launch = async () => {
    if (!session) return;
    setError("");
    setBusy(true);
    try {
      await api(`/api/v1/sessions/${session.id}/generate`, { method: "POST" });
      router.push(`/s/${session.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't start the generation.");
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <PageHeader
        crumbs={[{ label: "All preparations", href: "/dashboard" }, { label: "New preparation" }]}
        title="New preparation"
        subtitle="Four short steps and your plan starts building."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {/* Step indicator */}
          <div className="mb-7 flex items-center gap-2">
            {STEPS.map((label, i) => (
              <div key={label} className="flex flex-1 items-center gap-2">
                <div
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition",
                    i < step
                      ? "bg-violet-600 text-white"
                      : i === step
                        ? "border border-violet-500/50 bg-violet-500/20 text-violet-200"
                        : "border border-white/12 bg-white/5 text-zinc-400",
                  )}
                >
                  {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </div>
                <span
                  className={cn(
                    "hidden text-xs sm:block",
                    i === step ? "font-medium text-white" : "text-zinc-400",
                  )}
                >
                  {label}
                </span>
                {i < STEPS.length - 1 && <div className="h-px flex-1 bg-white/10" />}
              </div>
            ))}
          </div>

          {error && (
            <div className="mb-4">
              <ErrorBanner message={error} />
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              {step === 0 && (
                <Card className="p-6 sm:p-8">
                  <h2 className="text-xl font-bold tracking-tight text-white">
                    What are you preparing for?
                  </h2>
                  <p className="mt-1.5 text-sm text-zinc-400">
                    This decides how questions are written and how the plan is paced.
                  </p>
                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {(
                      [
                        {
                          id: "exam",
                          icon: BookOpen,
                          title: "Written exam",
                          text: "University, school, competitive or certification exams",
                        },
                        {
                          id: "interview",
                          icon: Briefcase,
                          title: "Interview",
                          text: "Technical or HR rounds for a job or internship",
                        },
                      ] as const
                    ).map((option) => (
                      <button
                        key={option.id}
                        onClick={() => {
                          setMode(option.id);
                          setLevel(option.id === "exam" ? "medium" : "mid");
                        }}
                        className={cn(
                          "cursor-pointer rounded-2xl border p-5 text-left transition",
                          mode === option.id
                            ? "border-violet-500/60 bg-violet-500/12"
                            : "border-white/12 bg-white/[0.03] hover:border-white/20 hover:bg-white/6",
                        )}
                      >
                        <option.icon
                          className={cn(
                            "mb-3 h-7 w-7",
                            mode === option.id ? "text-violet-300" : "text-zinc-400",
                          )}
                        />
                        <div className="font-semibold text-white">{option.title}</div>
                        <div className="mt-1 text-xs leading-relaxed text-zinc-400">
                          {option.text}
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="mt-7 grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label>{mode === "exam" ? "Exam name" : "Role or interview name"}</Label>
                      <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={
                          mode === "exam"
                            ? "e.g. Data Structures Final"
                            : "e.g. Backend Engineer at Acme"
                        }
                      />
                    </div>
                    <div>
                      <Label hint="optional">
                        {mode === "exam" ? "Subject" : "Target stack"}
                      </Label>
                      <Input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder={
                          mode === "exam" ? "e.g. Computer Science" : "e.g. Python, Django, SQL"
                        }
                      />
                    </div>
                  </div>
                  <div className="mt-8 flex justify-end">
                    <Button onClick={() => setStep(1)} disabled={!title.trim()}>
                      Continue <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              )}

              {step === 1 && (
                <Card className="p-6 sm:p-8">
                  <h2 className="text-xl font-bold tracking-tight text-white">
                    How hard are we going?
                  </h2>
                  <p className="mt-1.5 text-sm text-zinc-400">
                    Be honest about your hours — an unrealistic plan is a plan you abandon.
                  </p>

                  <div className="mt-7">
                    <Label>{mode === "exam" ? "What result do you want?" : "Interview level"}</Label>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {levels.map((option) => (
                        <button
                          key={option.id}
                          onClick={() => setLevel(option.id)}
                          className={cn(
                            "cursor-pointer rounded-xl border p-4 text-left transition",
                            level === option.id
                              ? "border-violet-500/60 bg-violet-500/12"
                              : "border-white/12 bg-white/[0.03] hover:border-white/20 hover:bg-white/6",
                          )}
                        >
                          <div className="text-sm font-semibold text-white">{option.title}</div>
                          <div className="mt-1 text-[11px] leading-snug text-zinc-400">
                            {option.text}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-7 grid gap-6 sm:grid-cols-2">
                    <div>
                      <Label hint="per day">
                        Study time:{" "}
                        <span className="font-semibold text-violet-300">{dailyHours}h</span>
                      </Label>
                      <input
                        type="range"
                        min={0.5}
                        max={12}
                        step={0.5}
                        value={dailyHours}
                        onChange={(e) => setDailyHours(Number(e.target.value))}
                        className="mt-2 w-full cursor-pointer accent-violet-500"
                      />
                      <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
                        <span>30m</span>
                        <span>12h</span>
                      </div>
                    </div>
                    <div>
                      <Label hint="until the big day">
                        Days left:{" "}
                        <span className="font-semibold text-violet-300">{daysRemaining}</span>
                      </Label>
                      <input
                        type="range"
                        min={1}
                        max={90}
                        step={1}
                        value={daysRemaining}
                        onChange={(e) => setDaysRemaining(Number(e.target.value))}
                        className="mt-2 w-full cursor-pointer accent-violet-500"
                      />
                      <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
                        <span>1</span>
                        <span>90</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-7">
                    <Label>Where should answers come from?</Label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(
                        [
                          {
                            id: "docs_only",
                            icon: Lock,
                            title: "My documents only",
                            text: "Nothing is invented from outside what you upload",
                          },
                          {
                            id: "docs_plus_web",
                            icon: Globe,
                            title: "Documents plus web",
                            text: "Also pull in public resources when your files fall short",
                          },
                        ] as const
                      ).map((option) => (
                        <button
                          key={option.id}
                          onClick={() => setSourceMode(option.id)}
                          className={cn(
                            "flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition",
                            sourceMode === option.id
                              ? "border-cyan-500/60 bg-cyan-500/12"
                              : "border-white/12 bg-white/[0.03] hover:border-white/20 hover:bg-white/6",
                          )}
                        >
                          <option.icon
                            className={cn(
                              "mt-0.5 h-5 w-5 shrink-0",
                              sourceMode === option.id ? "text-cyan-300" : "text-zinc-400",
                            )}
                          />
                          <div>
                            <div className="text-sm font-semibold text-white">{option.title}</div>
                            <div className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                              {option.text}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-8 flex justify-between">
                    <Button variant="ghost" onClick={() => setStep(0)}>
                      <ArrowLeft className="h-4 w-4" /> Back
                    </Button>
                    <Button onClick={nextFromTargets} loading={busy}>
                      Continue <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              )}

              {step === 2 && session && (
                <Card className="p-6 sm:p-8">
                  <h2 className="text-xl font-bold tracking-tight text-white">
                    Feed it your material
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                    Notes, textbooks, slide decks, past papers, question banks. The more you give it,
                    the more specific your plan and your notes get.
                  </p>
                  <div className="mt-6">
                    <UploadDropzone
                      sessionId={session.id}
                      onUploaded={(doc) => setUploadedDocs((prev) => [...prev, doc])}
                    />
                  </div>
                  <div className="mt-8 flex items-center justify-between gap-3">
                    <Button variant="ghost" onClick={() => setStep(1)}>
                      <ArrowLeft className="h-4 w-4" /> Back
                    </Button>
                    <div className="flex items-center gap-3">
                      {uploadedDocs.length === 0 && (
                        <span className="hidden text-xs text-zinc-400 sm:block">
                          Add at least one file to continue
                        </span>
                      )}
                      <Button onClick={() => setStep(3)} disabled={uploadedDocs.length === 0}>
                        Continue <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              )}

              {step === 3 && session && (
                <Card className="p-8 text-center sm:p-10">
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-500/25 to-cyan-500/15">
                    <Rocket className="h-8 w-8 text-violet-200" />
                  </span>
                  <h2 className="mt-5 text-xl font-bold tracking-tight text-white">
                    That&apos;s everything. Ready?
                  </h2>
                  <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-300">
                    Next it reads your {uploadedDocs.length} file
                    {uploadedDocs.length === 1 ? "" : "s"}, pulls out a syllabus, and lays out{" "}
                    {daysRemaining} days at {dailyHours}h each, weighted towards{" "}
                    {levelTitle.toLowerCase()}. It runs in the background, so you can close this tab.
                  </p>
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <Button variant="ghost" onClick={() => setStep(2)}>
                      <ArrowLeft className="h-4 w-4" /> Back
                    </Button>
                    <Button size="lg" onClick={launch} loading={busy}>
                      <Rocket className="h-4 w-4" /> Build my plan
                    </Button>
                  </div>
                </Card>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Live summary */}
        <aside className="hidden xl:block">
          <Card className="sticky top-40 p-6">
            <h2 className="text-sm font-semibold text-white">Your setup so far</h2>
            <dl className="mt-5 space-y-3.5 text-sm">
              <SummaryRow label="Preparing for" value={mode === "exam" ? "Written exam" : "Interview"} />
              <SummaryRow label={mode === "exam" ? "Exam" : "Role"} value={title || "—"} />
              {subject && <SummaryRow label="Subject" value={subject} />}
              <SummaryRow label="Target" value={levelTitle} />
              <SummaryRow label="Pace" value={`${dailyHours}h a day for ${daysRemaining} days`} />
              <SummaryRow
                label="Total study time"
                value={formatMinutes(Math.round(dailyHours * 60) * daysRemaining)}
              />
              <SummaryRow
                label="Sources"
                value={sourceMode === "docs_only" ? "My documents only" : "Documents plus web"}
              />
              <SummaryRow
                label="Files"
                value={
                  uploadedDocs.length === 0
                    ? "None yet"
                    : `${uploadedDocs.length} uploaded`
                }
              />
            </dl>

            {uploadedDocs.length > 0 && (
              <ul className="mt-5 space-y-1.5 border-t border-white/8 pt-4">
                {uploadedDocs.slice(-4).map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center gap-2 text-xs text-zinc-300"
                    title={doc.filename}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span className="truncate">{doc.filename}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </AppShell>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-xs text-zinc-400">{label}</dt>
      <dd className="min-w-0 truncate text-right text-sm font-medium text-zinc-100" title={value}>
        {value}
      </dd>
    </div>
  );
}
