"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpenCheck,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  FileUp,
  GraduationCap,
  MessageCircleQuestion,
  Quote,
  Sparkles,
  Target,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

const features = [
  {
    icon: FileUp,
    title: "Bring your own material",
    text: "PDFs, slides, lecture notes, docs. Every page is parsed, chunked and indexed into a knowledge base you can search and study from.",
  },
  {
    icon: CalendarClock,
    title: "A plan that fits your week",
    text: "Tell it your daily hours and your deadline. You get a day-by-day schedule sized to the time you actually have, not a generic checklist.",
  },
  {
    icon: BookOpenCheck,
    title: "Notes you can trust",
    text: "Every explanation is written from your own documents and footnoted with the file and page it came from, so you can always check the source.",
  },
  {
    icon: BrainCircuit,
    title: "Mock exams that grade you",
    text: "MCQs, written answers and interview questions. Multiple choice is scored instantly, long answers get AI feedback on what you missed.",
  },
  {
    icon: MessageCircleQuestion,
    title: "A tutor at 2am",
    text: "Ask any doubt in plain language and get a plain-language answer, quoting the exact part of your material that explains it.",
  },
  {
    icon: Target,
    title: "Weak spots resurface",
    text: "Topics you score badly on are automatically scheduled for revision in the days ahead. Nothing quietly slips through.",
  },
];

const steps = [
  {
    title: "Upload what you have",
    text: "Drop in your syllabus, textbooks, slide decks or interview prep docs.",
  },
  {
    title: "Set the target and the clock",
    text: "Pick your goal level, your hours per day, and how many days are left.",
  },
  {
    title: "Study, test, adjust",
    text: "Work through today's tasks, take mocks, and let the plan reshape around your weak topics.",
  },
];

const capabilities = [
  "PDF, DOCX, PPTX, TXT, MD",
  "Citations to file and page",
  "Instantly graded MCQs",
  "AI feedback on written answers",
  "Optional web sources",
];

export default function LandingPage() {
  const { user } = useAuth();
  const cta = user ? "/dashboard" : "/register";
  const ctaLabel = user ? "Open your workspace" : "Start preparing free";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#07070d]/70 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between px-6 py-3.5 lg:px-10">
          <div className="flex items-center gap-2.5 font-semibold text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 shadow-lg shadow-violet-950/50">
              <GraduationCap className="h-5 w-5" />
            </span>
            StudyPilot
          </div>
          <nav className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/8 hover:text-white"
            >
              Log in
            </Link>
            <Link
              href={cta}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-violet-500 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-violet-950/50 transition hover:from-violet-500 hover:to-violet-400"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="grid-pattern pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative mx-auto w-full max-w-[1400px] px-6 pb-20 pt-20 lg:px-10 lg:pt-28">
            <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs text-violet-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Built from your material, not the internet&apos;s average guess
                </div>
                <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-6xl">
                  Stop planning your prep.
                  <br />
                  <span className="text-gradient">Start doing it.</span>
                </h1>
                <p className="mt-6 max-w-xl text-lg leading-relaxed text-zinc-300">
                  Upload your study material, say how much time you have left, and get a day-by-day
                  plan with grounded notes, graded mock exams, and a tutor that answers from your own
                  documents.
                </p>
                <div className="mt-9 flex flex-wrap items-center gap-3">
                  <Link
                    href={cta}
                    className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-violet-500 px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-violet-950/60 transition hover:from-violet-500 hover:to-violet-400"
                  >
                    {ctaLabel}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/12 px-6 py-3.5 text-base font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/6 hover:text-white"
                  >
                    I already have an account
                  </Link>
                </div>
                <ul className="mt-9 flex flex-wrap gap-x-5 gap-y-2">
                  {capabilities.map((item) => (
                    <li key={item} className="flex items-center gap-1.5 text-xs text-zinc-400">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400/80" />
                      {item}
                    </li>
                  ))}
                </ul>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 24 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.15 }}
                className="relative"
              >
                <PlanPreview />
              </motion.div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="border-y border-white/8 bg-white/[0.015]">
          <div className="mx-auto w-full max-w-[1400px] px-6 py-16 lg:px-10">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-violet-300">
              How it works
            </h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {steps.map((step, i) => (
                <motion.div
                  key={step.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: i * 0.08 }}
                  className="relative"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-500/40 bg-violet-500/15 text-sm font-bold text-violet-200">
                      {i + 1}
                    </span>
                    <h3 className="text-base font-semibold text-white">{step.title}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-400">{step.text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto w-full max-w-[1400px] px-6 py-20 lg:px-10">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Everything the night before an exam should have been
            </h2>
            <p className="mt-4 text-base leading-relaxed text-zinc-400">
              No generic content, no guesswork about what to study next, and no answers you
              can&apos;t trace back to a page in your own notes.
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.06 }}
                className="glass glass-hover rounded-2xl p-6"
              >
                <feature.icon className="mb-4 h-7 w-7 text-violet-300" />
                <h3 className="text-base font-semibold text-white">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{feature.text}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto w-full max-w-[1400px] px-6 pb-24 lg:px-10">
          <div className="glass relative overflow-hidden rounded-3xl px-8 py-14 text-center">
            <div
              className="pointer-events-none absolute inset-0 opacity-70"
              style={{
                background:
                  "radial-gradient(600px circle at 50% 0%, rgba(139,92,246,0.28), transparent 65%)",
              }}
              aria-hidden
            />
            <div className="relative">
              <Quote className="mx-auto h-7 w-7 text-violet-300" />
              <h2 className="mx-auto mt-5 max-w-2xl text-2xl font-bold tracking-tight text-white sm:text-3xl">
                You already have the material. You just need the plan.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-sm text-zinc-400">
                Set it up in about two minutes. Your first plan is generated while you make a coffee.
              </p>
              <Link
                href={cta}
                className="mt-8 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-violet-500 px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-violet-950/60 transition hover:from-violet-500 hover:to-violet-400"
              >
                {ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/8 py-7">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col items-center justify-between gap-3 px-6 text-xs text-zinc-500 sm:flex-row lg:px-10">
          <span className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-zinc-400" />
            StudyPilot
          </span>
          <span>Powered by Groq, pgvector, and your own study materials.</span>
        </div>
      </footer>
    </div>
  );
}

/** Decorative product preview for the hero. Static by design. */
function PlanPreview() {
  const tasks = [
    { title: "Read: Trees and traversals", tag: "Learn", done: true },
    { title: "Practice: 12 recursion problems", tag: "Practice", done: true },
    { title: "Mock: Graphs, 15 questions", tag: "Mock", done: false },
    { title: "Revise: Time complexity", tag: "Revise", done: false },
  ];
  return (
    <div className="glass rounded-3xl p-4 shadow-2xl shadow-black/60 sm:p-5">
      <div className="flex items-center gap-2 pb-4">
        <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
        <span className="ml-2 text-xs text-zinc-500">Day 6 of 21 — Graphs &amp; complexity</span>
      </div>

      <div className="rounded-2xl border border-white/8 bg-black/30 p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-white">Today&apos;s tasks</div>
            <div className="text-xs text-zinc-500">3h 20m planned</div>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-white">52</span>
            <span className="text-xs text-zinc-500">%</span>
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-[52%] rounded-full bg-gradient-to-r from-violet-500 to-cyan-400" />
        </div>

        <ul className="mt-4 space-y-2">
          {tasks.map((task) => (
            <li
              key={task.title}
              className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5"
            >
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${task.done ? "text-emerald-400" : "text-zinc-600"}`}
              />
              <span
                className={`min-w-0 flex-1 truncate text-xs ${
                  task.done ? "text-zinc-500 line-through" : "text-zinc-200"
                }`}
              >
                {task.title}
              </span>
              <span className="rounded-full border border-white/10 bg-white/6 px-2 py-0.5 text-[10px] text-zinc-300">
                {task.tag}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 rounded-2xl border border-white/8 bg-black/30 p-4">
        <p className="text-xs leading-relaxed text-zinc-300">
          A breadth-first search explores a graph level by level using a queue, which is why it finds
          the shortest path in an unweighted graph
          <span className="citation-chip ml-0.5">4</span>
        </p>
        <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
          <BookOpenCheck className="h-3 w-3 text-violet-300" />
          algorithms-notes.pdf, page 88
        </div>
      </div>
    </div>
  );
}
