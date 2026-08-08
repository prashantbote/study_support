"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Citation } from "@/lib/types";

/**
 * Renders LLM markdown. Bracketed citation markers like [1] become hoverable
 * chips showing the source document and page.
 */
export function Markdown({
  content,
  citations,
}: {
  content: string;
  citations?: Citation[] | null;
}) {
  // Turn [n] markers into links we can intercept, without touching real md links.
  const processed = content.replace(/\[(\d+)\](?!\()/g, "[$1](#cite-$1)");
  const citationByN = new Map((citations ?? []).map((c) => [c.n, c]));

  return (
    <div className="prose-study text-sm text-zinc-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            if (href?.startsWith("#cite-")) {
              const n = Number(href.slice(6));
              const citation = citationByN.get(n);
              const title = citation
                ? `${citation.document}${citation.page ? `, page ${citation.page}` : ""}`
                : `Source ${n}`;
              return (
                <span className="citation-chip" title={title}>
                  {n}
                </span>
              );
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
}

export function SourcesList({
  citations,
  webLinks,
}: {
  citations?: Citation[] | null;
  webLinks?: { url: string; title: string; snippet?: string }[] | null;
}) {
  if (!citations?.length && !webLinks?.length) return null;
  return (
    <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
      {citations && citations.length > 0 && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-1.5">
            From your materials
          </div>
          <div className="flex flex-wrap gap-1.5">
            {citations.map((c) => (
              <span
                key={c.n}
                className="inline-flex items-center gap-1 rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-xs text-zinc-300"
              >
                <span className="citation-chip !cursor-default">{c.n}</span>
                <span className="max-w-[220px] truncate">{c.document}</span>
                {c.page && <span className="text-zinc-500">p.{c.page}</span>}
              </span>
            ))}
          </div>
        </div>
      )}
      {webLinks && webLinks.length > 0 && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-1.5">
            From the web
          </div>
          <div className="flex flex-col gap-1.5">
            {webLinks.map((w, i) => (
              <a
                key={i}
                href={w.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-lg bg-cyan-500/5 border border-cyan-500/20 px-3 py-2 hover:bg-cyan-500/10 transition"
              >
                <div className="text-xs font-medium text-cyan-300 group-hover:underline truncate">
                  {w.title || w.url}
                </div>
                {w.snippet && (
                  <div className="text-[11px] text-zinc-500 line-clamp-2 mt-0.5">{w.snippet}</div>
                )}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
