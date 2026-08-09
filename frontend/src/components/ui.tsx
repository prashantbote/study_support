"use client";

import { cn } from "@/lib/utils";
import { ChevronDown, Loader2 } from "lucide-react";
import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

/** Shared focus treatment so every interactive control looks the same. */
const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#07070d]";

/* ---------- Button ---------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-violet-600 to-violet-500 text-white shadow-lg shadow-violet-950/50 hover:from-violet-500 hover:to-violet-400 hover:shadow-violet-900/50",
  secondary: "bg-white/8 text-white border border-white/12 hover:bg-white/14 hover:border-white/20",
  ghost: "text-zinc-300 hover:bg-white/8 hover:text-white",
  danger: "bg-rose-600/90 text-white hover:bg-rose-500",
  outline: "border border-violet-500/40 text-violet-200 hover:bg-violet-500/12 hover:border-violet-500/60",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, children, disabled, ...props },
  ref,
) {
  const sizes = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-base" };
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all active:scale-[0.98]",
        focusRing,
        "disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        buttonVariants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

/* ---------- Card ---------- */

export function Card({
  className,
  children,
  interactive,
}: {
  className?: string;
  children: ReactNode;
  interactive?: boolean;
}) {
  return (
    <div className={cn("glass rounded-2xl", interactive && "glass-hover", className)}>{children}</div>
  );
}

/* ---------- Inputs ---------- */

const fieldBase =
  "w-full rounded-xl bg-white/5 border border-white/12 text-sm text-white transition placeholder:text-zinc-500 hover:border-white/20 focus:border-violet-500/70 focus:bg-white/[0.07] focus:outline-none focus:ring-2 focus:ring-violet-500/25";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(fieldBase, "h-11 px-4", className)} {...props} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(fieldBase, "px-4 py-3", className)} {...props} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <div className="relative">
        <select
          ref={ref}
          className={cn(fieldBase, "h-11 cursor-pointer appearance-none pl-4 pr-10", className)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
      </div>
    );
  },
);

export function Label({
  className,
  children,
  hint,
}: {
  className?: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className={cn("mb-1.5 flex items-baseline justify-between gap-3", className)}>
      <span className="text-sm font-medium text-zinc-200">{children}</span>
      {hint && <span className="text-xs text-zinc-400">{hint}</span>}
    </label>
  );
}

/* ---------- Badge ---------- */

export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        className ?? "bg-white/8 text-zinc-200 border-white/12",
      )}
    >
      {children}
    </span>
  );
}

/* ---------- Progress bar ---------- */

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-white/10", className)}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-700"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

/* ---------- Progress ring (streak / completion) ---------- */

export function ProgressRing({
  value,
  size = 96,
  stroke = 8,
  label,
  sublabel,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(100, Math.max(0, value)) / 100);
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#ringGradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-1000"
        />
        <defs>
          <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute text-center">
        <div className="text-lg font-bold leading-none text-white">
          {label ?? `${Math.round(value)}%`}
        </div>
        {sublabel && <div className="mt-0.5 text-[10px] text-zinc-400">{sublabel}</div>}
      </div>
    </div>
  );
}

/* ---------- Stat card ---------- */

export function StatCard({
  icon,
  value,
  label,
  tone = "violet",
  className,
}: {
  icon: ReactNode;
  value: ReactNode;
  label: string;
  tone?: "violet" | "cyan" | "amber" | "rose" | "emerald";
  className?: string;
}) {
  const tones = {
    violet: "bg-violet-500/15 border-violet-500/30 text-violet-200",
    cyan: "bg-cyan-500/15 border-cyan-500/30 text-cyan-200",
    amber: "bg-amber-500/15 border-amber-500/30 text-amber-200",
    rose: "bg-rose-500/15 border-rose-500/30 text-rose-200",
    emerald: "bg-emerald-500/15 border-emerald-500/30 text-emerald-200",
  };
  return (
    <Card className={cn("flex items-center gap-4 p-5", className)}>
      <span
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border",
          tones[tone],
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <div className="truncate text-2xl font-bold leading-none text-white">{value}</div>
        <div className="mt-1.5 text-xs text-zinc-400">{label}</div>
      </div>
    </Card>
  );
}

/* ---------- Section heading ---------- */

export function SectionHeading({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold tracking-tight text-white">{title}</h2>
        {description && <p className="mt-1 text-sm text-zinc-400">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------- Skeleton & Spinner ---------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("shimmer rounded-xl bg-white/[0.07]", className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-5 w-5 animate-spin text-violet-400", className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/12 px-6 py-16 text-center",
        className,
      )}
    >
      {icon && (
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-violet-500/20 to-cyan-500/10 text-violet-200">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-400">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/* ---------- Error banner ---------- */

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
      <span className="min-w-0">{message}</span>
    </div>
  );
}
