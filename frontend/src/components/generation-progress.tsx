"use client";

import { motion } from "framer-motion";
import { CheckCircle2, CircleDashed, FileSearch, ListTree, Loader2, Sparkles } from "lucide-react";
import { Button, Card, ErrorBanner } from "@/components/ui";
import type { Doc, PrepSession } from "@/lib/types";

const PIPELINE = [
  { key: "ingesting", icon: FileSearch, title: "Reading your materials", text: "Parsing, chunking and indexing every page" },
  { key: "extracting_syllabus", icon: ListTree, title: "Extracting the syllabus", text: "Finding every topic your materials cover" },
  { key: "planning", icon: Sparkles, title: "Crafting your plan", text: "Fitting topics into your days and hours" },
];

const ORDER = ["created", "ingesting", "extracting_syllabus", "planning", "ready"];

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
      <Card className="mx-auto max-w-xl p-8 text-center">
        <h2 className="text-lg font-bold text-white">Something went wrong</h2>
        <div className="mt-4">
          <ErrorBanner message={session.status_detail ?? "Generation failed."} />
        </div>
        {onRetry && (
          <Button className="mt-6" onClick={onRetry} loading={retrying}>
            Try again
          </Button>
        )}
      </Card>
    );
  }

  return (
    <Card className="mx-auto max-w-xl p-8">
      <div className="mb-6 text-center">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-violet-400" />
        <h2 className="mt-4 text-lg font-bold text-white">Building your study plan</h2>
        <p className="mt-1 text-sm text-zinc-400">
          {session.status_detail ?? "This usually takes a few minutes. Feel free to grab a coffee."}
        </p>
      </div>

      <ol className="space-y-3">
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
              className={`flex items-center gap-4 rounded-xl border px-4 py-3 ${
                active
                  ? "border-violet-500/40 bg-violet-500/8"
                  : done
                    ? "border-emerald-500/25 bg-emerald-500/5"
                    : "border-white/8 bg-white/3"
              }`}
            >
              {done ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              ) : active ? (
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-violet-400" />
              ) : (
                <CircleDashed className="h-5 w-5 shrink-0 text-zinc-600" />
              )}
              <div>
                <div className={`text-sm font-medium ${done || active ? "text-white" : "text-zinc-500"}`}>
                  {stage.title}
                </div>
                <div className="text-xs text-zinc-500">{stage.text}</div>
              </div>
            </motion.li>
          );
        })}
      </ol>

      {docs && docs.length > 0 && (
        <div className="mt-6 border-t border-white/8 pt-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-2">Files</div>
          <ul className="space-y-1.5">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between text-xs">
                <span className="truncate text-zinc-300">{d.filename}</span>
                <span
                  className={
                    d.status === "ready"
                      ? "text-emerald-400"
                      : d.status === "error"
                        ? "text-rose-400"
                        : "text-amber-400"
                  }
                >
                  {d.status === "ready"
                    ? `${d.num_chunks} chunks`
                    : d.status === "error"
                      ? "failed"
                      : "processing..."}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
