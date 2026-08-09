"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { differenceInCalendarDays } from "date-fns";
import {
  BookOpen,
  Briefcase,
  CalendarRange,
  Clock,
  Globe,
  LayoutDashboard,
  MessageCircle,
  PenSquare,
  Target,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, examDateFor, LEVEL_LABELS, sessionStatusMeta } from "@/lib/utils";
import type { PrepSession } from "@/lib/types";
import type { ReactNode } from "react";

const TABS = [
  { href: "", label: "Overview", icon: LayoutDashboard },
  { href: "/plan", label: "Plan", icon: CalendarRange },
  { href: "/exams", label: "Mocks", icon: PenSquare },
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

  const status = session ? sessionStatusMeta(session.status) : null;
  const daysLeft = session
    ? Math.max(0, differenceInCalendarDays(examDateFor(session), new Date()))
    : null;

  return (
    <AppShell>
      <PageHeader
        crumbs={[
          { label: "All preparations", href: "/dashboard" },
          { label: session?.title ?? "Loading..." },
        ]}
        icon={
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-gradient-to-br from-violet-600/40 to-cyan-500/30">
            {session?.mode === "interview" ? (
              <Briefcase className="h-5 w-5 text-cyan-200" />
            ) : (
              <BookOpen className="h-5 w-5 text-violet-200" />
            )}
          </span>
        }
        title={session?.title ?? "Loading..."}
        meta={
          session && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5" />
                {LEVEL_LABELS[session.target_level] ?? session.target_level}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {session.daily_hours}h a day
              </span>
              {daysLeft !== null && (
                <span className="flex items-center gap-1.5">
                  <CalendarRange className="h-3.5 w-3.5" />
                  {daysLeft > 0 ? `${daysLeft} days to go` : "Deadline reached"}
                </span>
              )}
              {session.source_mode === "docs_plus_web" && (
                <Badge className="border-cyan-500/30 bg-cyan-500/15 text-cyan-200">
                  <Globe className="h-3 w-3" /> web-boosted
                </Badge>
              )}
            </div>
          )
        }
        actions={status && <Badge className={status.badge}>{status.label}</Badge>}
      >
        {/* The sidebar carries these sections on desktop. */}
        <nav className="thin-scroll -mb-4 mt-4 flex gap-1 overflow-x-auto lg:hidden">
          {TABS.map((tab) => {
            const href = `${base}${tab.href}`;
            const active = tab.href === "" ? pathname === base : pathname.startsWith(href);
            return (
              <Link
                key={tab.href}
                href={href}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-t-lg border-b-2 px-3.5 py-2.5 text-sm font-medium transition",
                  active
                    ? "border-violet-500 text-white"
                    : "border-transparent text-zinc-400 hover:bg-white/5 hover:text-white",
                )}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </PageHeader>

      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </AppShell>
  );
}
