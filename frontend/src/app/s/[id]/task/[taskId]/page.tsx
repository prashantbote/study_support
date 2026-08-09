"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpenText,
  CheckCircle2,
  ListTree,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo } from "react";
import { extractHeadings, Markdown, SourcesList } from "@/components/markdown";
import { Button, Card, ErrorBanner, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Note } from "@/lib/types";

export default function StudyTaskPage() {
  const { id, taskId } = useParams<{ id: string; taskId: string }>();
  const queryClient = useQueryClient();

  const { data: note, isLoading } = useQuery({
    queryKey: ["note", taskId],
    queryFn: () => api<Note | null>(`/api/v1/tasks/${taskId}/note`),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "pending" || status === "generating" ? 3000 : false;
    },
  });

  const generate = useMutation({
    mutationFn: () => api<Note>(`/api/v1/tasks/${taskId}/note`, { method: "POST" }),
    onSuccess: (data) => queryClient.setQueryData(["note", taskId], data),
  });

  const complete = useMutation({
    mutationFn: () =>
      api(`/api/v1/tasks/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "completed" }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["plan", id] });
      queryClient.invalidateQueries({ queryKey: ["progress", id] });
    },
  });

  // Auto-request generation the first time the task is opened.
  useEffect(() => {
    if (!isLoading && note === null && !generate.isPending && generate.status === "idle") {
      generate.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, note]);

  const generating =
    generate.isPending || note?.status === "pending" || note?.status === "generating";

  const contentMd = note?.content_md ?? null;
  const headings = useMemo(() => (contentMd ? extractHeadings(contentMd) : []), [contentMd]);

  const hasSources = Boolean(note?.citations?.length || note?.web_links?.length);
  const hasOutline = headings.length > 0;

  const gridColumns =
    hasOutline && hasSources
      ? "xl:grid-cols-[220px_minmax(0,1fr)_280px]"
      : hasOutline
        ? "xl:grid-cols-[220px_minmax(0,1fr)]"
        : hasSources
          ? "xl:grid-cols-[minmax(0,1fr)_280px]"
          : "";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/s/${id}/plan`}
          className="flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to plan
        </Link>
        <div className="flex items-center gap-2">
          {note?.content_md && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => generate.mutate()}
              loading={generate.isPending}
              title="Write these notes again"
            >
              <RefreshCw className="h-4 w-4" /> Regenerate
            </Button>
          )}
          <Button
            variant={complete.isSuccess ? "secondary" : "primary"}
            size="sm"
            onClick={() => complete.mutate()}
            loading={complete.isPending}
            disabled={complete.isSuccess}
          >
            <CheckCircle2 className="h-4 w-4" />
            {complete.isSuccess ? "Marked done" : "Mark as done"}
          </Button>
        </div>
      </div>

      <div className={cn("grid gap-5", gridColumns)}>
        {/* Outline */}
        {hasOutline && (
          <aside className="hidden xl:block">
            <div className="sticky top-32">
              <div className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <ListTree className="h-3.5 w-3.5" /> On this page
              </div>
              <nav className="space-y-0.5 border-l border-white/10">
                {headings.map((heading, i) => (
                  <a
                    key={`${heading.slug}-${i}`}
                    href={`#${heading.slug}`}
                    className={cn(
                      "-ml-px block border-l border-transparent py-1 text-[13px] leading-snug text-zinc-400 transition hover:border-violet-400 hover:text-white",
                      heading.level === 1 && "pl-3 font-medium text-zinc-300",
                      heading.level === 2 && "pl-3",
                      heading.level === 3 && "pl-6 text-xs",
                    )}
                  >
                    {heading.text}
                  </a>
                ))}
              </nav>
            </div>
          </aside>
        )}

        {/* Notes */}
        <Card className="min-w-0 p-6 sm:p-8">
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ) : generating ? (
            <div className="flex flex-col items-center py-20 text-center">
              <span className="relative flex h-14 w-14 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/20" />
                <Loader2 className="h-9 w-9 animate-spin text-violet-300" />
              </span>
              <h2 className="mt-5 text-lg font-semibold text-white">Writing your notes</h2>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-zinc-400">
                Pulling the most relevant passages out of your material and explaining them in plain
                language. Usually a minute or two.
              </p>
            </div>
          ) : note?.status === "error" ? (
            <div className="space-y-4">
              <ErrorBanner
                message={note.error ?? "The notes for this task couldn't be written."}
              />
              <Button onClick={() => generate.mutate()} loading={generate.isPending}>
                <RefreshCw className="h-4 w-4" /> Try again
              </Button>
            </div>
          ) : note?.content_md ? (
            <>
              <div className="mb-6 flex items-center gap-2 border-b border-white/8 pb-4 text-xs text-zinc-400">
                <BookOpenText className="h-4 w-4 text-violet-300" />
                Written from your uploads — hover a numbered chip to see where it came from.
              </div>
              <Markdown content={note.content_md} citations={note.citations} />
              <div className="mt-8 xl:hidden">
                <SourcesList citations={note.citations} webLinks={note.web_links} />
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center py-20 text-center">
              <Sparkles className="h-8 w-8 text-zinc-600" />
              <h2 className="mt-4 text-base font-semibold text-white">No notes for this task</h2>
              <p className="mt-2 max-w-sm text-sm text-zinc-400">
                Generate them and they&apos;ll be written from the material you uploaded.
              </p>
              <Button className="mt-6" onClick={() => generate.mutate()} loading={generate.isPending}>
                <Sparkles className="h-4 w-4" /> Write my notes
              </Button>
            </div>
          )}
        </Card>

        {/* Sources rail */}
        {hasSources && (
          <aside className="hidden xl:block">
            <div className="sticky top-32">
              <SourcesList
                citations={note?.citations}
                webLinks={note?.web_links}
                layout="rail"
              />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
