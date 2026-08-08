"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Briefcase, CalendarRange, LayoutDashboard, MessageCircle, PenSquare } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, LEVEL_LABELS } from "@/lib/utils";
import type { PrepSession } from "@/lib/types";
import type { ReactNode } from "react";

const TABS = [
  { href: "", label: "Overview", icon: LayoutDashboard },
  { href: "/plan", label: "Plan", icon: CalendarRange },
  { href: "/exams", label: "Mock exams", icon: PenSquare },
  { href: "/chat", label: "Tutor", icon: MessageCircle },
];

export default function SessionLayout({ children }: { children: ReactNode }) {
  const params = useParams<{ id: string }>();
  const pathname = usePathname();
  const base = `/s/${params.id}`;

  const { data: session } = useQuery({
    queryKey: ["session", params.id],
    queryFn: () => api<PrepSession>(`/api/v1/sessions/${params.id}`),
  });

  return (
    <AppShell>
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/40 to-cyan-500/40 border border-white/10">
            {session?.mode === "interview" ? (
              <Briefcase className="h-5 w-5 text-cyan-300" />
            ) : (
              <BookOpen className="h-5 w-5 text-violet-300" />
            )}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-white">
              {session?.title ?? "Loading..."}
            </h1>
            {session && (
              <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400">
                <span className="capitalize">{session.mode}</span>
                <span>·</span>
                <span>{LEVEL_LABELS[session.target_level] ?? session.target_level}</span>
                <span>·</span>
                <span>{session.daily_hours}h/day</span>
                {session.source_mode === "docs_plus_web" && (
                  <Badge className="bg-cyan-500/15 text-cyan-300 border-cyan-500/30">web-boosted</Badge>
                )}
              </div>
            )}
          </div>
        </div>

        <nav className="mt-5 flex gap-1 overflow-x-auto border-b border-white/8 pb-px">
          {TABS.map((tab) => {
            const href = `${base}${tab.href}`;
            const active =
              tab.href === "" ? pathname === base : pathname.startsWith(href);
            return (
              <Link
                key={tab.href}
                href={href}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-t-lg px-4 py-2.5 text-sm font-medium transition border-b-2",
                  active
                    ? "border-violet-500 text-white"
                    : "border-transparent text-zinc-400 hover:text-white hover:bg-white/4",
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
      {children}
    </AppShell>
  );
}
