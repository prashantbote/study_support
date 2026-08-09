"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ExternalLink, FileText, Globe } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Citation } from "@/lib/types";
import type { ReactNode } from "react";

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "object" && "props" in node) {
    return textOf((node as { props: { children?: ReactNode } }).props.children);
  }
  return "";
}

export interface Heading {
  level: number;
  text: string;
  slug: string;
}

/** Pulls h1–h3 headings out of markdown, ignoring anything inside code fences. */
export function extractHeadings(markdown: string): Heading[] {
  const headings: Heading[] = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (line.trimStart().startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = /^(#{1,3})\s+(.+?)\s*#*$/.exec(line);
    if (!match) continue;
    const text = match[2].replace(/\[(\d+)\]/g, "").trim();
    if (text) headings.push({ level: match[1].length, text, slug: slugify(text) });
  }
  return headings;
}

/**
 * Renders LLM markdown. Bracketed citation markers like [1] become hoverable
 * chips showing the source document and page.
 */
export function Markdown({
  content,
  citations,
  className,
}: {
  content: string;
  citations?: Citation[] | null;
  className?: string;
}) {
  // Turn [n] markers into links we can intercept, without touching real md links.
  const processed = content.replace(/\[(\d+)\](?!\()/g, "[$1](#cite-$1)");
  const citationByN = new Map((citations ?? []).map((c) => [c.n, c]));

  const heading = (level: 1 | 2 | 3) =>
    function Heading({ children }: { children?: ReactNode }) {
      const Tag = `h${level}` as "h1" | "h2" | "h3";
      return <Tag id={slugify(textOf(children))}>{children}</Tag>;
    };

  return (
    <div className={cn("prose-study text-sm", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: heading(1),
          h2: heading(2),
          h3: heading(3),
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

/**
 * Source attributions. `layout="inline"` sits under a chat bubble; `layout="rail"`
 * stacks them for a sidebar.
 */
export function SourcesList({
  citations,
  webLinks,
  layout = "inline",
}: {
  citations?: Citation[] | null;
  webLinks?: { url: string; title: string; snippet?: string }[] | null;
  layout?: "inline" | "rail";
}) {
  if (!citations?.length && !webLinks?.length) return null;
  const rail = layout === "rail";

  return (
    <div className={cn("space-y-4", !rail && "mt-4 border-t border-white/10 pt-3")}>
      {citations && citations.length > 0 && (
        <div>
          <SourcesLabel icon={<FileText className="h-3.5 w-3.5" />}>
            From your materials
          </SourcesLabel>
          <div className={cn(rail ? "flex flex-col gap-1.5" : "flex flex-wrap gap-1.5")}>
            {citations.map((citation) => (
              <span
                key={citation.n}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-zinc-200",
                  rail && "w-full",
                )}
                title={citation.heading ?? undefined}
              >
                <span className="citation-chip !cursor-default">{citation.n}</span>
                <span className={cn("truncate", rail ? "min-w-0 flex-1" : "max-w-[220px]")}>
                  {citation.document}
                </span>
                {citation.page && (
                  <span className="shrink-0 text-zinc-400">p.{citation.page}</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {webLinks && webLinks.length > 0 && (
        <div>
          <SourcesLabel icon={<Globe className="h-3.5 w-3.5" />}>From the web</SourcesLabel>
          <div className="flex flex-col gap-1.5">
            {webLinks.map((link, i) => (
              <a
                key={i}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-2 transition hover:border-cyan-500/40 hover:bg-cyan-500/10"
              >
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-medium text-cyan-200 group-hover:underline">
                    {link.title || link.url}
                  </span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-cyan-300/70" />
                </div>
                {link.snippet && (
                  <div className="mt-0.5 line-clamp-2 text-[11px] text-zinc-400">
                    {link.snippet}
                  </div>
                )}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SourcesLabel({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
      {icon}
      {children}
    </div>
  );
}
