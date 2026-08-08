"use client";

import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCirclePlus, SendHorizonal, Sparkles } from "lucide-react";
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
  "Explain the most important topic in my materials simply",
  "What should I focus on first?",
  "Give me a quick summary of my materials",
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
        patchLast({ streaming: false, content: `Something went wrong: ${detail}` }),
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
    <div className="mx-auto flex h-[calc(100vh-16rem)] max-w-3xl flex-col">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-zinc-400">
          Ask anything — answers come from <span className="text-zinc-200">your materials</span>, explained simply.
        </p>
        <Button variant="ghost" size="sm" onClick={() => newChat.mutate()}>
          <MessageCirclePlus className="h-4 w-4" /> New chat
        </Button>
      </div>

      <Card className="flex min-h-0 flex-1 flex-col">
        <div className="thin-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
          {loadingHistory && activeChatId ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Sparkles className="h-10 w-10 text-violet-400" />
              <h3 className="mt-4 font-semibold text-white">Your personal tutor</h3>
              <p className="mt-1 max-w-sm text-sm text-zinc-400">
                Stuck on a topic? Ask a doubt and get a simple explanation grounded in your uploads.
              </p>
              <div className="mt-6 flex flex-col gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-xl border border-white/10 bg-white/4 px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/8 cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-3",
                    m.role === "user"
                      ? "bg-gradient-to-r from-violet-600 to-violet-500 text-white"
                      : "bg-white/5 border border-white/8",
                  )}
                >
                  {m.role === "user" ? (
                    <p className="whitespace-pre-wrap text-sm">{m.content}</p>
                  ) : (
                    <>
                      {m.content ? (
                        <Markdown content={m.content} citations={m.citations} />
                      ) : (
                        <span className="flex items-center gap-2 text-sm text-zinc-400">
                          <Spinner className="h-4 w-4" /> Thinking...
                        </span>
                      )}
                      {!m.streaming && (
                        <SourcesList citations={m.citations} webLinks={m.web_sources} />
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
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
            <Button type="submit" disabled={!input.trim() || busy} className="h-11 shrink-0 px-4">
              <SendHorizonal className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
