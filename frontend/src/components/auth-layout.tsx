"use client";

import Link from "next/link";
import { BookOpenCheck, CalendarClock, GraduationCap, MessageCircleQuestion } from "lucide-react";
import type { ReactNode } from "react";

const highlights = [
  {
    icon: CalendarClock,
    title: "A schedule built around your deadline",
    text: "Your hours and days left decide the plan, not a generic template.",
  },
  {
    icon: BookOpenCheck,
    title: "Notes footnoted to your own pages",
    text: "Every claim points back to the file and page it came from.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Mocks and a tutor that know your syllabus",
    text: "Questions and answers come from the material you uploaded.",
  },
];

/** Split-screen frame for the login and register pages. */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden border-r border-white/8 bg-white/[0.015] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="grid-pattern pointer-events-none absolute inset-0" aria-hidden />
        <Link href="/" className="relative flex items-center gap-2.5 font-semibold text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 shadow-lg shadow-violet-950/50">
            <GraduationCap className="h-5 w-5" />
          </span>
          StudyPilot
        </Link>

        <div className="relative max-w-lg">
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">
            Your material. Your deadline.{" "}
            <span className="text-gradient">A plan that actually fits.</span>
          </h2>
          <ul className="mt-10 space-y-7">
            {highlights.map((item) => (
              <li key={item.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-gradient-to-br from-violet-600/30 to-cyan-500/20">
                  <item.icon className="h-5 w-5 text-violet-200" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">{item.title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-zinc-400">
                    {item.text}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-zinc-500">
          Powered by Groq, pgvector, and your own study materials.
        </p>
      </aside>

      {/* Form panel */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-14">
        <div className="mx-auto w-full max-w-sm">
          <Link
            href="/"
            className="mb-8 flex items-center gap-2.5 font-semibold text-white lg:hidden"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500">
              <GraduationCap className="h-5 w-5" />
            </span>
            StudyPilot
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
          <p className="mt-2 text-sm text-zinc-400">{subtitle}</p>

          <div className="mt-8">{children}</div>

          <div className="mt-7 text-sm text-zinc-400">{footer}</div>
        </div>
      </div>
    </div>
  );
}
