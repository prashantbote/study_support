"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  Briefcase,
  CalendarRange,
  ChevronsLeft,
  ChevronsRight,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PenSquare,
  Plus,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn, initials, sessionStatusMeta } from "@/lib/utils";
import type { PrepSession, User } from "@/lib/types";
import type { ComponentType, ReactNode } from "react";

const SESSION_SECTIONS = [
  { suffix: "", label: "Overview", icon: LayoutDashboard },
  { suffix: "/plan", label: "Study plan", icon: CalendarRange },
  { suffix: "/exams", label: "Mock exams", icon: PenSquare },
  { suffix: "/chat", label: "AI tutor", icon: MessageCircle },
];

const MAX_VISIBLE_SESSIONS = 6;

export function Sidebar({
  user,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
}: {
  user: User;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  const { data: sessions } = useQuery({
    queryKey: ["sessions"],
    queryFn: () => api<PrepSession[]>("/api/v1/sessions"),
  });

  // The drawer always shows full labels on mobile, even when desktop is collapsed.
  const tight = collapsed && !mobileOpen;
  const activeSessionId = pathname.match(/^\/s\/([^/]+)/)?.[1] ?? null;
  const visible = sessions?.slice(0, MAX_VISIBLE_SESSIONS) ?? [];

  return (
    <>
      <div
        onClick={onCloseMobile}
        aria-hidden
        className={cn(
          "fixed inset-0 z-40 bg-black/70 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col border-r border-white/8 bg-[#0a0a12] transition-[width,transform] duration-300 ease-out",
          "lg:static lg:translate-x-0 lg:bg-[#0a0a12]/70 lg:backdrop-blur-xl",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          tight ? "w-[76px]" : "w-[272px]",
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center gap-2.5 px-4">
          <Link
            href="/dashboard"
            onClick={onCloseMobile}
            className="flex min-w-0 items-center gap-2.5"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 shadow-lg shadow-violet-950/50">
              <GraduationCap className="h-5 w-5 text-white" />
            </span>
            {!tight && (
              <span className="truncate text-[15px] font-semibold tracking-tight text-white">
                StudyPilot
              </span>
            )}
          </Link>
          {!tight && (
            <button
              onClick={onCloseMobile}
              className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/8 hover:text-white lg:hidden"
              aria-label="Close menu"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          )}
        </div>

        {/* Primary action */}
        <div className={cn("pb-2", tight ? "px-3" : "px-4")}>
          <Link
            href="/new"
            onClick={onCloseMobile}
            title="New preparation"
            className={cn(
              "flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-violet-500 text-sm font-medium text-white shadow-lg shadow-violet-950/50 transition hover:from-violet-500 hover:to-violet-400",
              tight ? "w-full px-0" : "px-4",
            )}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!tight && "New preparation"}
          </Link>
        </div>

        {/* Nav */}
        <nav className="thin-scroll flex-1 overflow-y-auto px-3 py-2">
          <NavItem
            href="/dashboard"
            icon={LayoutDashboard}
            label="All preparations"
            active={pathname === "/dashboard"}
            tight={tight}
            onNavigate={onCloseMobile}
          />

          {visible.length > 0 && (
            <div className="mt-5">
              {!tight && <SidebarLabel>Preparations</SidebarLabel>}
              <ul className="space-y-0.5">
                {visible.map((session) => {
                  const active = session.id === activeSessionId;
                  const status = sessionStatusMeta(session.status);
                  const Icon = session.mode === "interview" ? Briefcase : BookOpen;
                  return (
                    <li key={session.id}>
                      <Link
                        href={`/s/${session.id}`}
                        onClick={onCloseMobile}
                        title={session.title}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition",
                          active
                            ? "bg-violet-500/15 text-white"
                            : "text-zinc-300 hover:bg-white/6 hover:text-white",
                          tight && "justify-center px-0",
                        )}
                      >
                        <span className="relative shrink-0">
                          <Icon
                            className={cn(
                              "h-4.5 w-4.5",
                              active
                                ? "text-violet-300"
                                : "text-zinc-500 group-hover:text-zinc-300",
                            )}
                          />
                          <span
                            className={cn(
                              "absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full ring-2 ring-[#0a0a12]",
                              status.dot,
                              status.busy && "animate-pulse",
                            )}
                          />
                        </span>
                        {!tight && <span className="truncate">{session.title}</span>}
                      </Link>

                      {active && !tight && (
                        <ul className="relative mt-1 mb-2 ml-4 space-y-0.5 border-l border-white/10 pl-3">
                          {SESSION_SECTIONS.map((section) => {
                            const href = `/s/${session.id}${section.suffix}`;
                            const sectionActive =
                              section.suffix === ""
                                ? pathname === `/s/${session.id}`
                                : pathname.startsWith(href);
                            return (
                              <li key={section.suffix}>
                                <Link
                                  href={href}
                                  onClick={onCloseMobile}
                                  className={cn(
                                    "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] transition",
                                    sectionActive
                                      ? "bg-white/8 font-medium text-white"
                                      : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100",
                                  )}
                                >
                                  <section.icon className="h-3.5 w-3.5 shrink-0" />
                                  {section.label}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>

              {!tight && sessions && sessions.length > MAX_VISIBLE_SESSIONS && (
                <Link
                  href="/dashboard"
                  onClick={onCloseMobile}
                  className="mt-1 block rounded-xl px-2.5 py-2 text-xs text-zinc-400 transition hover:bg-white/6 hover:text-zinc-100"
                >
                  View all {sessions.length} preparations
                </Link>
              )}
            </div>
          )}
        </nav>

        {/* User */}
        <div className="border-t border-white/8 p-3">
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-xl px-1.5 py-1.5",
              tight && "justify-center px-0",
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/12 bg-gradient-to-br from-violet-600/40 to-cyan-500/30 text-xs font-semibold text-white">
              {initials(user.name)}
            </span>
            {!tight && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">{user.name}</span>
                  <span className="block truncate text-xs text-zinc-400">{user.email}</span>
                </span>
                <button
                  onClick={() => {
                    logout();
                    router.replace("/login");
                  }}
                  title="Log out"
                  aria-label="Log out"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/8 hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          <button
            onClick={onToggleCollapsed}
            className={cn(
              "mt-1 hidden h-9 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-xs text-zinc-400 transition hover:bg-white/6 hover:text-zinc-100 lg:flex",
              tight && "justify-center px-0",
            )}
          >
            {tight ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronsLeft className="h-4 w-4" /> Collapse sidebar
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

function SidebarLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
      {children}
    </div>
  );
}

function NavItem({
  href,
  icon: Icon,
  label,
  active,
  tight,
  onNavigate,
}: {
  href: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  active: boolean;
  tight: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      title={label}
      className={cn(
        "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition",
        active ? "bg-white/10 font-medium text-white" : "text-zinc-300 hover:bg-white/6 hover:text-white",
        tight && "justify-center px-0",
      )}
    >
      <Icon className={cn("h-4.5 w-4.5 shrink-0", active ? "text-violet-300" : "text-zinc-500")} />
      {!tight && label}
    </Link>
  );
}
