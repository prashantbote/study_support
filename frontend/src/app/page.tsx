"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpenCheck,
  BrainCircuit,
  CalendarClock,
  FileUp,
  GraduationCap,
  MessageCircleQuestion,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/auth";

const features = [
  {
    icon: FileUp,
    title: "Upload anything",
    text: "PDFs, slides, docs, notes — your materials become a searchable knowledge base.",
  },
  {
    icon: CalendarClock,
    title: "Day-by-day plan",
    text: "Tell it your hours and deadline. Get a realistic schedule tuned to pass, score well, or top the exam.",
  },
  {
    icon: BookOpenCheck,
    title: "Grounded study notes",
    text: "Simple explanations generated from your own documents, with citations to the exact page.",
  },
  {
    icon: BrainCircuit,
    title: "Mock exams & interviews",
    text: "MCQs, written answers, and interview questions — AI-graded with feedback on weak topics.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Ask-anything tutor",
    text: "A chatbot that answers doubts from your materials in plain language, with sources.",
  },
  {
    icon: Sparkles,
    title: "Web-boosted (optional)",
    text: "Let it pull in public study resources and links when your documents aren't enough.",
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const cta = user ? "/dashboard" : "/register";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2 font-semibold text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500">
            <GraduationCap className="h-4.5 w-4.5" />
          </span>
          StudyPilot
        </div>
        <nav className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2 text-sm text-zinc-300 hover:bg-white/8 hover:text-white transition"
          >
            Log in
          </Link>
          <Link
            href={cta}
            className="rounded-xl bg-gradient-to-r from-violet-600 to-violet-500 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-violet-900/40 hover:from-violet-500 hover:to-violet-400 transition"
          >
            Get started
          </Link>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-4 pb-20 pt-24 text-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs text-violet-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI study plans from your own materials
            </div>
            <h1 className="text-4xl font-bold leading-tight text-white sm:text-6xl">
              Ace your next <span className="text-gradient">exam</span> or{" "}
              <span className="text-gradient">interview</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-400">
              Upload your study materials, set your target and timeline, and get a personalized
              day-by-day plan — with grounded notes, mock exams, and a tutor that answers from
              your documents.
            </p>
            <div className="mt-10 flex items-center justify-center gap-4">
              <Link
                href={cta}
                className="rounded-xl bg-gradient-to-r from-violet-600 to-violet-500 px-8 py-3.5 text-base font-semibold text-white shadow-xl shadow-violet-900/50 hover:from-violet-500 hover:to-violet-400 transition"
              >
                Start preparing free
              </Link>
            </div>
          </motion.div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.07 }}
                className="glass glass-hover rounded-2xl p-6 transition"
              >
                <f.icon className="mb-4 h-8 w-8 text-violet-400" />
                <h3 className="text-base font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{f.text}</p>
              </motion.div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/8 py-6 text-center text-xs text-zinc-600">
        StudyPilot — powered by Groq, pgvector, and your own study materials.
      </footer>
    </div>
  );
}
