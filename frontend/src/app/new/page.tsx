"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Globe,
  Lock,
  Rocket,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { UploadDropzone } from "@/components/upload-dropzone";
import { Button, Card, ErrorBanner, Input, Label } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Doc, PrepSession, SessionMode, SourceMode } from "@/lib/types";

const STEPS = ["Goal", "Targets", "Materials", "Launch"];

const EXAM_LEVELS = [
  { id: "pass", title: "Just pass", text: "Cover the essentials, focus on scoring topics" },
  { id: "medium", title: "Good score", text: "Balanced coverage with steady practice" },
  { id: "top", title: "Top marks", text: "Deep mastery, hard problems, many mocks" },
];
const INTERVIEW_LEVELS = [
  { id: "junior", title: "Junior", text: "Fundamentals and common questions" },
  { id: "mid", title: "Mid-level", text: "Applied problem solving and scenarios" },
  { id: "senior", title: "Senior", text: "Deep expertise, design and leadership" },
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
      setError(e instanceof Error ? e.message : "Could not create the session");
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
      setError(e instanceof Error ? e.message : "Could not start generation");
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl">
        {/* Step indicator */}
        <div className="mb-8 flex items-center gap-2">
          {STEPS.map((label, i) => (
            <div key={label} className="flex flex-1 items-center gap-2">
              <div
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition",
                  i < step
                    ? "bg-violet-600 text-white"
                    : i === step
                      ? "bg-violet-500/20 text-violet-300 border border-violet-500/50"
                      : "bg-white/5 text-zinc-500 border border-white/10",
                )}
              >
                {i + 1}
              </div>
              <span
                className={cn(
                  "hidden text-xs sm:block",
                  i === step ? "text-white font-medium" : "text-zinc-500",
                )}
              >
                {label}
              </span>
              {i < STEPS.length - 1 && <div className="h-px flex-1 bg-white/10" />}
            </div>
          ))}
        </div>

        {error && <div className="mb-4"><ErrorBanner message={error} /></div>}

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.25 }}
          >
            {step === 0 && (
              <Card className="p-8">
                <h2 className="text-xl font-bold text-white">What are you preparing for?</h2>
                <div className="mt-6 grid grid-cols-2 gap-4">
                  {(
                    [
                      { id: "exam", icon: BookOpen, title: "Written exam", text: "University, school, competitive or certification exams" },
                      { id: "interview", icon: Briefcase, title: "Interview", text: "Technical or HR interview for a job or internship" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setMode(opt.id);
                        setLevel(opt.id === "exam" ? "medium" : "mid");
                      }}
                      className={cn(
                        "rounded-2xl border p-5 text-left transition cursor-pointer",
                        mode === opt.id
                          ? "border-violet-500/60 bg-violet-500/10"
                          : "border-white/10 bg-white/3 hover:bg-white/6",
                      )}
                    >
                      <opt.icon className={cn("mb-3 h-7 w-7", mode === opt.id ? "text-violet-400" : "text-zinc-400")} />
                      <div className="font-semibold text-white">{opt.title}</div>
                      <div className="mt-1 text-xs text-zinc-400">{opt.text}</div>
                    </button>
                  ))}
                </div>
                <div className="mt-6 space-y-4">
                  <div>
                    <Label>{mode === "exam" ? "Exam name" : "Interview / role name"}</Label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={mode === "exam" ? "e.g. Data Structures Final Exam" : "e.g. Backend Engineer at Acme"}
                    />
                  </div>
                  <div>
                    <Label>{mode === "exam" ? "Subject (optional)" : "Target role / stack (optional)"}</Label>
                    <Input
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={mode === "exam" ? "e.g. Computer Science" : "e.g. Python, Django, SQL"}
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
              <Card className="p-8">
                <h2 className="text-xl font-bold text-white">Set your targets</h2>
                <div className="mt-6">
                  <Label>{mode === "exam" ? "What result do you want?" : "Interview level"}</Label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {levels.map((l) => (
                      <button
                        key={l.id}
                        onClick={() => setLevel(l.id)}
                        className={cn(
                          "rounded-xl border p-4 text-left transition cursor-pointer",
                          level === l.id
                            ? "border-violet-500/60 bg-violet-500/10"
                            : "border-white/10 bg-white/3 hover:bg-white/6",
                        )}
                      >
                        <div className="text-sm font-semibold text-white">{l.title}</div>
                        <div className="mt-1 text-[11px] leading-snug text-zinc-400">{l.text}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 grid gap-6 sm:grid-cols-2">
                  <div>
                    <Label>
                      Daily study time: <span className="text-violet-300 font-semibold">{dailyHours}h</span>
                    </Label>
                    <input
                      type="range"
                      min={0.5}
                      max={12}
                      step={0.5}
                      value={dailyHours}
                      onChange={(e) => setDailyHours(Number(e.target.value))}
                      className="w-full accent-violet-500"
                    />
                  </div>
                  <div>
                    <Label>
                      Days remaining: <span className="text-violet-300 font-semibold">{daysRemaining}</span>
                    </Label>
                    <input
                      type="range"
                      min={1}
                      max={90}
                      step={1}
                      value={daysRemaining}
                      onChange={(e) => setDaysRemaining(Number(e.target.value))}
                      className="w-full accent-violet-500"
                    />
                  </div>
                </div>

                <div className="mt-6">
                  <Label>Knowledge sources</Label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        { id: "docs_only", icon: Lock, title: "My documents only", text: "Answers and notes come strictly from what you upload" },
                        { id: "docs_plus_web", icon: Globe, title: "Documents + web", text: "Also suggest public study resources and links" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setSourceMode(opt.id)}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-4 text-left transition cursor-pointer",
                          sourceMode === opt.id
                            ? "border-cyan-500/60 bg-cyan-500/10"
                            : "border-white/10 bg-white/3 hover:bg-white/6",
                        )}
                      >
                        <opt.icon className={cn("mt-0.5 h-5 w-5 shrink-0", sourceMode === opt.id ? "text-cyan-400" : "text-zinc-400")} />
                        <div>
                          <div className="text-sm font-semibold text-white">{opt.title}</div>
                          <div className="mt-0.5 text-[11px] text-zinc-400">{opt.text}</div>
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
              <Card className="p-8">
                <h2 className="text-xl font-bold text-white">Upload your study materials</h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Notes, textbooks, slides, past papers, interview question banks — the more, the better.
                </p>
                <div className="mt-6">
                  <UploadDropzone
                    sessionId={session.id}
                    onUploaded={(doc) => setUploadedDocs((prev) => [...prev, doc])}
                  />
                </div>
                <div className="mt-8 flex justify-between">
                  <Button variant="ghost" onClick={() => setStep(1)}>
                    <ArrowLeft className="h-4 w-4" /> Back
                  </Button>
                  <Button onClick={() => setStep(3)} disabled={uploadedDocs.length === 0}>
                    Continue <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            )}

            {step === 3 && session && (
              <Card className="p-8 text-center">
                <Rocket className="mx-auto h-12 w-12 text-violet-400" />
                <h2 className="mt-4 text-xl font-bold text-white">Ready for lift-off</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
                  We&apos;ll read your {uploadedDocs.length} file{uploadedDocs.length === 1 ? "" : "s"},
                  build a syllabus, and craft a {daysRemaining}-day plan at {dailyHours}h/day tuned to
                  your goal. This takes a few minutes.
                </p>
                <div className="mt-8 flex justify-center gap-3">
                  <Button variant="ghost" onClick={() => setStep(2)}>
                    <ArrowLeft className="h-4 w-4" /> Back
                  </Button>
                  <Button size="lg" onClick={launch} loading={busy}>
                    Generate my plan
                  </Button>
                </div>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </AppShell>
  );
}
