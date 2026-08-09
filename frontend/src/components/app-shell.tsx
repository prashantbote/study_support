"use client";

import Link from "next/link";
import { GraduationCap, Menu } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useRequireAuth } from "@/lib/auth";
import { useSidebarCollapsed } from "@/lib/sidebar-state";
import { Sidebar } from "@/components/sidebar";
import { Spinner } from "@/components/ui";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading } = useRequireAuth();
  const [collapsed, toggleCollapsed] = useSidebarCollapsed();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <Spinner className="h-7 w-7" />
        <p className="text-sm text-zinc-400">Getting your workspace ready...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        user={user}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-white/8 bg-[#07070d]/80 px-4 backdrop-blur-xl lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-300 transition hover:bg-white/8 hover:text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500">
              <GraduationCap className="h-4 w-4 text-white" />
            </span>
            StudyPilot
          </Link>
        </header>

        <main className="thin-scroll flex-1 overflow-y-auto">
          <div className="flex min-h-full flex-col px-5 pb-10 sm:px-7 lg:px-10">{children}</div>
        </main>
      </div>
    </div>
  );
}
