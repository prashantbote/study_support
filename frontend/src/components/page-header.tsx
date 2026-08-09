"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Page chrome for the app shell. Sticks to the top of the scroll container and
 * bleeds past the content padding so scrolled content passes underneath it.
 */
export function PageHeader({
  title,
  subtitle,
  crumbs,
  icon,
  meta,
  actions,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  crumbs?: Crumb[];
  icon?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "sticky top-0 z-30 -mx-5 mb-7 border-b border-white/8 bg-[#07070d]/85 px-5 pb-4 pt-5 backdrop-blur-xl",
        "sm:-mx-7 sm:px-7 lg:-mx-10 lg:px-10 lg:pt-7",
      )}
    >
      {crumbs && crumbs.length > 0 && (
        <nav className="mb-2 flex items-center gap-1 text-xs text-zinc-400">
          {crumbs.map((crumb, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1">
              {i > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-zinc-600" />}
              {crumb.href ? (
                <Link href={crumb.href} className="truncate transition hover:text-zinc-100">
                  {crumb.label}
                </Link>
              ) : (
                <span className="truncate text-zinc-300">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {icon}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-white sm:text-2xl">
              {title}
            </h1>
            {subtitle && <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>}
            {meta && <div className="mt-1.5">{meta}</div>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>

      {children}
    </div>
  );
}
