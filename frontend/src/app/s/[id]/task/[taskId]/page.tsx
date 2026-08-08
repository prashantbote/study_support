"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookOpenText, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { Markdown, SourcesList } from "@/components/markdown";
import { Button, Card, ErrorBanner, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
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

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <Link
          href={`/s/${id}/plan`}
          className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to plan
        </Link>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => complete.mutate()}
          loading={complete.isPending}
        >
          <CheckCircle2 className="h-4 w-4" /> Mark as done
        </Button>
      </div>

      <Card className="p-8">
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ) : generating ? (
          <div className="flex flex-col items-center py-16 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-violet-400" />
            <h2 className="mt-4 font-semibold text-white">Writing your study notes...</h2>
            <p className="mt-1 max-w-sm text-sm text-zinc-400">
              We&apos;re pulling the most relevant parts of your materials and explaining them simply.
              This takes a minute or two.
            </p>
          </div>
        ) : note?.status === "error" ? (
          <div className="space-y-4">
            <ErrorBanner message={note.error ?? "Note generation failed."} />
            <Button onClick={() => generate.mutate()} loading={generate.isPending}>
              <RefreshCw className="h-4 w-4" /> Try again
            </Button>
          </div>
        ) : note?.content_md ? (
          <>
            <div className="mb-6 flex items-center gap-2 text-xs text-zinc-500">
              <BookOpenText className="h-4 w-4 text-violet-400" />
              Generated from your uploaded materials — hover the numbered chips for sources.
            </div>
            <Markdown content={note.content_md} citations={note.citations} />
            <SourcesList citations={note.citations} webLinks={note.web_links} />
          </>
        ) : (
          <p className="py-10 text-center text-sm text-zinc-500">No notes available.</p>
        )}
      </Card>
    </div>
  );
}
