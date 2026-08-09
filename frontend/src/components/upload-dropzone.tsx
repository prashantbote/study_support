"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { CheckCircle2, FileText, UploadCloud, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { cn, formatBytes } from "@/lib/utils";
import type { Doc } from "@/lib/types";

interface UploadingFile {
  name: string;
  size: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

/**
 * Drag-and-drop uploader. Tries the presigned MinIO PUT flow first and falls
 * back to a proxied multipart upload through the API if the direct PUT fails
 * (e.g. MinIO not reachable from the browser).
 */
export function UploadDropzone({
  sessionId,
  onUploaded,
}: {
  sessionId: string;
  onUploaded?: (doc: Doc) => void;
}) {
  const [files, setFiles] = useState<UploadingFile[]>([]);

  const uploadOne = useCallback(
    async (file: File) => {
      const entry: UploadingFile = { name: file.name, size: file.size, status: "uploading" };
      setFiles((prev) => [...prev, entry]);
      const update = (patch: Partial<UploadingFile>) =>
        setFiles((prev) => prev.map((f) => (f === entry ? Object.assign(entry, patch) : f)));

      try {
        let doc: Doc;
        try {
          // Presigned direct-to-MinIO upload
          const presign = await api<{ document_id: string; upload_url: string }>(
            `/api/v1/sessions/${sessionId}/documents`,
            {
              method: "POST",
              body: JSON.stringify({
                filename: file.name,
                mime_type: file.type || null,
                size_bytes: file.size,
              }),
            },
          );
          const put = await fetch(presign.upload_url, { method: "PUT", body: file });
          if (!put.ok) throw new Error(`Direct upload failed (${put.status})`);
          doc = await api<Doc>(`/api/v1/documents/${presign.document_id}/complete`, {
            method: "POST",
          });
        } catch {
          // Fallback: proxy through the API
          const form = new FormData();
          form.append("file", file);
          doc = await api<Doc>(`/api/v1/sessions/${sessionId}/documents/direct`, {
            method: "POST",
            body: form,
          });
        }
        update({ status: "done" });
        onUploaded?.(doc);
      } catch (e) {
        update({ status: "error", error: e instanceof Error ? e.message : "Upload failed" });
      }
    },
    [sessionId, onUploaded],
  );

  const onDrop = useCallback(
    (accepted: File[]) => {
      accepted.forEach(uploadOne);
    },
    [uploadOne],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
      "text/plain": [".txt"],
      "text/markdown": [".md"],
    },
    maxSize: 100 * 1024 * 1024,
  });

  return (
    <div>
      <div
        {...getRootProps()}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition",
          isDragActive
            ? "border-violet-500 bg-violet-500/10"
            : "border-white/15 bg-white/[0.03] hover:border-violet-500/50 hover:bg-white/6",
        )}
      >
        <input {...getInputProps()} />
        <UploadCloud className="mb-3 h-10 w-10 text-violet-300" />
        <p className="text-sm font-medium text-white">
          {isDragActive ? "Drop them right here" : "Drag your files in, or click to browse"}
        </p>
        <p className="mt-1.5 text-xs text-zinc-400">PDF, DOCX, PPTX, TXT or MD — up to 100 MB each</p>
      </div>

      {files.length > 0 && (
        <ul className="mt-4 space-y-2">
          {files.map((f, i) => (
            <li
              key={i}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/4 px-4 py-2.5"
            >
              <FileText className="h-4 w-4 shrink-0 text-zinc-400" />
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-100">{f.name}</span>
              <span className="shrink-0 text-xs text-zinc-400">{formatBytes(f.size)}</span>
              {f.status === "uploading" && (
                <span className="h-2 w-16 overflow-hidden rounded-full bg-white/10">
                  <span className="block h-full w-1/2 animate-pulse rounded-full bg-violet-500" />
                </span>
              )}
              {f.status === "done" && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              {f.status === "error" && (
                <span className="flex items-center gap-1 text-xs text-rose-400">
                  <XCircle className="h-4 w-4" /> {f.error}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
