"use client";

import { motion } from "framer-motion";
import {
  CheckCircle2,
  CircleDashed,
  FileSearch,
  FileText,
  ListTree,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Button, Card, ErrorBanner } from "@/components/ui";
import { cn, formatBytes } from "@/lib/utils";
import type { Doc, PrepSession } from "@/lib/types";

const PIPELINE = [
  {
    key: "ingesting",
    icon: FileSearch,
    title: "Reading your material",
    text: "Parsing every page, splitting it by heading, and indexing it for search",
  },
  {
    key: "extracting_syllabus",
    icon: ListTree,
    title: "Extracting the syllabus",
    text: "Working out every topic your material actually covers",
  },
  {
    key: "planning",
    icon: Sparkles,
    title: "Laying out your days",
    text: "Fitting those topics into your hours and weighting them by your target",
  },
];

const ORDER = ["created", "ingesting", "extracting_syllabus", "planning", "ready"];

const DOC_STATUS: Record<string, { label: string; className: string }> = {
  ready: { label: "indexed", className: "text-emerald-300" },
  error: { label: "failed", className: "text-rose-300" },
  processing: { label: "reading...", className: "text-amber-300" },
  uploaded: { label: "queued", className: "text-zinc-400" },
  pending_upload: { label: "uploading", className: "text-zinc-400" },
};

export function GenerationProgress({
  session,
  docs,
  onRetry,
  retrying,
}: {
  session: PrepSession;
  docs?: Doc[];
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const currentIndex = ORDER.indexOf(session.status);

  if (session.status === "error") {
    return (
      <Card className="mx-auto w-full max-w-2xl p-8">
        <h2 className="text-lg font-bold text-white">This one stalled</h2>
        <p className="mt-1.5 text-sm text-zinc-400">
          Nothing you did wrong — generation can fail when a file can&apos;t be read or the model is
          rate limited. Retrying usually works.
        </p>
        <div className="mt-5">
          <ErrorBanner message={session.status_detail ?? "Generation failed part-way through."} />
        </div>
        {onRetry && (
          <Button className="mt-6" onClick={onRetry} loading={retrying}>
            Try again
          </Button>
        )}
      </Card>
    );
  }

  const readyDocs = docs?.filter((d) => d.status === "ready").length ?? 0;

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="p-7 sm:p-8">
        <div className="flex items-center gap-4">
          <span className="relative flex h-12 w-12 shrink-0 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/20" />
            <Loader2 className="h-8 w-8 animate-spin text-violet-300" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-white">Building your study plan</h2>
            <p className="mt-1 text-sm text-zinc-400">
              {session.status_detail ??
                "A few minutes, typically. You can leave this page and come back."}
            </p>
          </div>
        </div>

        <ol className="mt-7 space-y-3">
          {PIPELINE.map((stage, i) => {
            const stageIndex = ORDER.indexOf(stage.key);
            const done = currentIndex > stageIndex;
            const active = currentIndex === stageIndex;
            return (
              <motion.li
                key={stage.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className={cn(
                  "flex items-center gap-4 rounded-xl border px-4 py-3.5 transition",
                  active
                    ? "border-violet-500/40 bg-violet-500/10"
                    : done
                      ? "border-emerald-500/25 bg-emerald-500/5"
                      : "border-white/8 bg-white/[0.03]",
                )}
              >
                {done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                ) : active ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-violet-300" />
                ) : (
                  <CircleDashed className="h-5 w-5 shrink-0 text-zinc-600" />
                )}
                <div className="min-w-0">
                  <div
                    className={cn(
                      "text-sm font-medium",
                      done || active ? "text-white" : "text-zinc-400",
                    )}
                  >
                    {stage.title}
                  </div>
                  <div className="mt-0.5 text-xs leading-relaxed text-zinc-400">{stage.text}</div>
                </div>
                <stage.icon
                  className={cn(
                    "ml-auto hidden h-5 w-5 shrink-0 sm:block",
                    active ? "text-violet-300" : "text-zinc-700",
                  )}
                />
              </motion.li>
            );
          })}
        </ol>
      </Card>

      {docs && docs.length > 0 && (
        <Card className="h-fit p-6">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Your files</h3>
            <span className="text-xs text-zinc-400">
              {readyDocs}/{docs.length} indexed
            </span>
          </div>
          <ul className="mt-4 space-y-2.5">
            {docs.map((doc) => {
              const status = DOC_STATUS[doc.status] ?? DOC_STATUS.uploaded;
              return (
                <li key={doc.id} className="flex items-start gap-2.5">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs text-zinc-200" title={doc.filename}>
                      {doc.filename}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                      <span className={status.className}>
                        {doc.status === "ready" && doc.num_chunks
                          ? `${doc.num_chunks} sections`
                          : status.label}
                      </span>
                      {doc.size_bytes && (
                        <span className="text-zinc-500">{formatBytes(doc.size_bytes)}</span>
                      )}
                    </div>
                    {doc.status === "error" && doc.error && (
                      <div className="mt-1 text-[11px] leading-snug text-rose-300/80">
                        {doc.error}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
