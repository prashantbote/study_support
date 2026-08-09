"use client";

import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  MessageCircle,
  MessageCirclePlus,
  SendHorizonal,
  Sparkles,
  User,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Markdown, SourcesList } from "@/components/markdown";
import { Button, Card, Spinner, Textarea } from "@/components/ui";
import { api, streamChatMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Chat, Citation, Message, WebLink } from "@/lib/types";

interface LiveMessage {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[] | null;
  web_sources?: WebLink[] | null;
  streaming?: boolean;
}

const SUGGESTIONS = [
  "What should I focus on first?",
  "Explain the hardest topic in my materials simply",
  "Give me a five-line summary of everything I uploaded",
  "Quiz me on what I studied yesterday",
];

export default function ChatPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [live, setLive] = useState<LiveMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: chats } = useQuery({
    queryKey: ["chats", id],
    queryFn: () => api<Chat[]>(`/api/v1/sessions/${id}/chats`),
  });

  // Latest chat is active unless the user explicitly created/selected one.
  const activeChatId = selectedChatId ?? chats?.[0]?.id ?? null;

  const { data: history, isLoading: loadingHistory } = useQuery({
    queryKey: ["messages", activeChatId],
    queryFn: () => api<Message[]>(`/api/v1/chats/${activeChatId}/messages`),
    enabled: !!activeChatId,
  });

  // Reset the live buffer when switching chats (state adjustment during render).
  const [prevChatId, setPrevChatId] = useState<string | null>(activeChatId);
  if (prevChatId !== activeChatId) {
    setPrevChatId(activeChatId);
    setLive([]);
  }

  const newChat = useMutation({
    mutationFn: () =>
      api<Chat>(`/api/v1/sessions/${id}/chats`, { method: "POST", body: JSON.stringify({}) }),
    onSuccess: (chat) => {
      queryClient.invalidateQueries({ queryKey: ["chats", id] });
      setSelectedChatId(chat.id);
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [live, history]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    setBusy(true);
    setInput("");

    let chatId = activeChatId;
    if (!chatId) {
      const chat = await api<Chat>(`/api/v1/sessions/${id}/chats`, {
        method: "POST",
        body: JSON.stringify({ title: content.slice(0, 80) }),
      });
      queryClient.invalidateQueries({ queryKey: ["chats", id] });
      setSelectedChatId(chat.id);
      chatId = chat.id;
    }

    setLive((prev) => [
      ...prev,
      { role: "user", content },
      { role: "assistant", content: "", streaming: true },
    ]);

    const patchLast = (patch: Partial<LiveMessage>) =>
      setLive((prev) => {
        const next = [...prev];
        next[next.length - 1] = { ...next[next.length - 1], ...patch };
        return next;
      });

    await streamChatMessage(chatId, content, {
      onSources: (s) => patchLast({ citations: s.citations, web_sources: s.web_sources }),
      onToken: (t) =>
        setLive((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = { ...last, content: last.content + t };
          return next;
        }),
      onDone: () => patchLast({ streaming: false }),
      onError: (detail) =>
        patchLast({
          streaming: false,
          content: `I couldn't finish that answer — ${detail}. Try asking again in a moment.`,
        }),
    });
    setBusy(false);
  };

  const messages: LiveMessage[] = [
    ...(history ?? []).map((m) => ({
      role: m.role,
      content: m.content,
      citations: m.citations,
      web_sources: m.web_sources,
    })),
    ...live,
  ];

  return (
    <div className="flex min-h-0 flex-1 gap-5">
      {/* Conversation rail */}
      <aside className="hidden w-60 shrink-0 flex-col xl:flex">
        <Button variant="secondary" onClick={() => newChat.mutate()} loading={newChat.isPending}>
          <MessageCirclePlus className="h-4 w-4" /> New chat
        </Button>

        {chats && chats.length > 0 && (
          <>
            <div className="mb-2 mt-6 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Conversations
            </div>
            <div className="thin-scroll min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
              {chats.map((chat) => (
                <button
                  key={chat.id}
                  onClick={() => setSelectedChatId(chat.id)}
                  className={cn(
                    "w-full cursor-pointer rounded-xl px-3 py-2 text-left transition",
                    chat.id === activeChatId
                      ? "bg-white/10 text-white"
                      : "text-zinc-400 hover:bg-white/6 hover:text-zinc-100",
                  )}
                >
                  <span className="block truncate text-sm">{chat.title || "Untitled chat"}</span>
                  <span className="mt-0.5 block text-[11px] text-zinc-500">
                    {format(new Date(chat.created_at), "MMM d, HH:mm")}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </aside>

      {/* Conversation */}
      <Card className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-white/8 px-5 py-3.5">
          <p className="min-w-0 truncate text-sm text-zinc-400">
            Answers come from{" "}
            <span className="font-medium text-zinc-100">your own materials</span>, with the page they
            came from.
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => newChat.mutate()}
            loading={newChat.isPending}
            className="shrink-0 xl:hidden"
          >
            <MessageCirclePlus className="h-4 w-4" /> New
          </Button>
        </div>

        <div className="thin-scroll min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
          {loadingHistory && activeChatId ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/12 bg-gradient-to-br from-violet-500/25 to-cyan-500/15">
                <Sparkles className="h-7 w-7 text-violet-200" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-white">Ask me anything you&apos;re stuck on</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
                I&apos;ve read everything you uploaded. Ask in plain language and I&apos;ll answer in
                plain language, pointing at the exact page that backs it up.
              </p>
              <div className="mt-7 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => send(suggestion)}
                    className="cursor-pointer rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3 text-left text-sm text-zinc-200 transition hover:border-violet-500/40 hover:bg-white/8 hover:text-white"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, i) =>
              message.role === "user" ? (
                <div key={i} className="flex justify-end gap-3">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-r from-violet-600 to-violet-500 px-4 py-3 text-white shadow-lg shadow-violet-950/40 sm:max-w-[70%]">
                    <p className="whitespace-pre-wrap text-sm">{message.content}</p>
                  </div>
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/8">
                    <User className="h-4 w-4 text-zinc-300" />
                  </span>
                </div>
              ) : (
                <div key={i} className="flex gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-500/30 bg-violet-500/15">
                    <Sparkles className="h-4 w-4 text-violet-200" />
                  </span>
                  <div className="min-w-0 max-w-[min(100%,52rem)] rounded-2xl rounded-tl-md border border-white/8 bg-white/[0.04] px-4 py-3">
                    {message.content ? (
                      <Markdown content={message.content} citations={message.citations} />
                    ) : (
                      <span className="flex items-center gap-2 text-sm text-zinc-400">
                        <Spinner className="h-4 w-4" /> Reading your materials...
                      </span>
                    )}
                    {!message.streaming && (
                      <SourcesList citations={message.citations} webLinks={message.web_sources} />
                    )}
                  </div>
                </div>
              ),
            )
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-white/8 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2"
          >
            <Textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask a doubt... (Enter to send, Shift+Enter for a new line)"
              className="max-h-32 min-h-[44px] resize-none"
            />
            <Button
              type="submit"
              disabled={!input.trim() || busy}
              className="h-11 shrink-0 px-4"
              aria-label="Send"
            >
              <SendHorizonal className="h-4 w-4" />
            </Button>
          </form>
          <p className="mt-2 flex items-center gap-1.5 px-1 text-[11px] text-zinc-400">
            <MessageCircle className="h-3 w-3" />
            Grounded in your uploads. Double-check anything that looks off against the cited page.
          </p>
        </div>
      </Card>
    </div>
  );
}
