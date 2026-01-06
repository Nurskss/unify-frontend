"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Mic, Send, ChevronDown, History, X } from "lucide-react";
import { apiJson, apiPostJson } from "@/app/lib/api";

type BackendConversation = {
  id: number;
  title: string;
  created_at?: string;
  updated_at?: string;
};

type BackendMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

type BackendEvent = {
  id: number;
  event_type: string;
  payload: any;
  created_at: string;
};

type Msg = {
  id: string; // keep as string to allow temp UUIDs pre-backend
  role: "user" | "assistant";
  content: string;
  createdAt: number;
};

type Conversation = {
  id: number;
  title: string;
  last?: string;
  messages: Msg[];
};

type EventLogItem = {
  id: number | string;
  type: string;
  createdAt: number;
  conversationId: number;
  payload?: Record<string, unknown>;
};

export default function AppHome() {
  const [prompt, setPrompt] = useState("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);

  const [events, setEvents] = useState<EventLogItem[]>([]);

  const [conversationPickerOpen, setConversationPickerOpen] = useState(false);
  const [changesOpen, setChangesOpen] = useState(false);

  const [sending, setSending] = useState(false);

  const activeConversation = useMemo(() => {
    if (!activeConversationId) return undefined;
    return conversations.find((c) => c.id === activeConversationId);
  }, [conversations, activeConversationId]);

  const canSend = useMemo(() => {
    return prompt.trim().length > 0 && !sending && !!activeConversationId;
  }, [prompt, sending, activeConversationId]);

  // Load conversations on mount. Create one if none exist.
  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const convos = await apiJson<BackendConversation[]>("/chat/conversations");
        if (!alive) return;

        if (convos.length === 0) {
          const created = await apiPostJson<BackendConversation>("/chat/conversations", {
            title: "New chat",
          });
          if (!alive) return;

          setConversations([{ id: created.id, title: created.title, last: "", messages: [] }]);
          setActiveConversationId(created.id);
        } else {
          setConversations(convos.map((c) => ({ id: c.id, title: c.title, last: "", messages: [] })));
          setActiveConversationId(convos[0].id);
        }
      } catch (e) {
        console.error(e);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  // When active conversation changes, fetch its messages and events
  useEffect(() => {
    if (!activeConversationId) return;

    let alive = true;

    (async () => {
      try {
        const [msgs, evs] = await Promise.all([
          apiJson<BackendMessage[]>(`/chat/conversations/${activeConversationId}/messages`),
          apiJson<BackendEvent[]>(`/chat/conversations/${activeConversationId}/events`),
        ]);

        if (!alive) return;

        const mappedMsgs: Msg[] = msgs.map((m) => ({
          id: String(m.id),
          role: m.role,
          content: m.content,
          createdAt: Date.parse(m.created_at),
        }));

        const last = mappedMsgs.length ? mappedMsgs[mappedMsgs.length - 1].content : "";

        setConversations((prev) =>
          prev.map((c) => (c.id === activeConversationId ? { ...c, messages: mappedMsgs, last } : c))
        );

        setEvents(
          evs.map((e) => ({
            id: e.id,
            type: e.event_type,
            payload: e.payload ?? {},
            createdAt: Date.parse(e.created_at),
            conversationId: activeConversationId,
          }))
        );
      } catch (e) {
        console.error(e);
      }
    })();

    return () => {
      alive = false;
    };
  }, [activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [activeConversation?.messages?.length]);

  const selectConversation = (id: number) => {
    setActiveConversationId(id);
    setConversationPickerOpen(false);
  };

  const createConversation = async () => {
    try {
      const created = await apiPostJson<BackendConversation>("/chat/conversations", {
        title: "New chat",
      });

      setConversations((prev) => [{ id: created.id, title: created.title, last: "", messages: [] }, ...prev]);
      setActiveConversationId(created.id);
      setConversationPickerOpen(false);
    } catch (e) {
      console.error(e);
    }
  };

  const refreshEvents = async (conversationId: number) => {
    const evs = await apiJson<BackendEvent[]>(`/chat/conversations/${conversationId}/events`);
    setEvents(
      evs.map((e) => ({
        id: e.id,
        type: e.event_type,
        payload: e.payload ?? {},
        createdAt: Date.parse(e.created_at),
        conversationId,
      }))
    );
  };

  const send = async () => {
    const text = prompt.trim();
    if (!text) return;
    if (!activeConversationId) return;
    if (sending) return;

    setSending(true);

    // Optimistic UI
    const tempUserId = crypto.randomUUID();
    const tempAssistantId = crypto.randomUUID();
    const now = Date.now();

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConversationId) return c;

        const userMsg: Msg = { id: tempUserId, role: "user", content: text, createdAt: now };
        const assistantMsg: Msg = { id: tempAssistantId, role: "assistant", content: "…", createdAt: now };

        return {
          ...c,
          last: text,
          messages: [...c.messages, userMsg, assistantMsg],
        };
      })
    );

    setPrompt("");
    setConversationPickerOpen(false);

    try {
      const resp = await apiPostJson<{
        conversation_id: number;
        user_message: { id: number; role: "user"; content: string };
        assistant_message: { id: number; role: "assistant"; content: string };
      }>(`/chat/conversations/${activeConversationId}/send`, { message: text });

      // Replace temp placeholders with backend IDs/content
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeConversationId) return c;

          const updated = c.messages.map((m) => {
            if (m.id === tempUserId) {
              return { ...m, id: String(resp.user_message.id), content: resp.user_message.content };
            }
            if (m.id === tempAssistantId) {
              return { ...m, id: String(resp.assistant_message.id), content: resp.assistant_message.content };
            }
            return m;
          });

          return { ...c, last: resp.assistant_message.content, messages: updated };
        })
      );

      // Refresh events for "Changes"
      await refreshEvents(activeConversationId);
    } catch (e) {
      console.error(e);

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeConversationId) return c;

          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === tempAssistantId ? { ...m, content: "Error: failed to send. Try again." } : m
            ),
          };
        })
      );
    } finally {
      setSending(false);
    }
  };

  const visibleEvents = useMemo(() => {
    if (!activeConversationId) return [];
    // We fetch events per-conversation; keep this defensively filtered anyway
    return events.filter((e) => e.conversationId === activeConversationId);
  }, [events, activeConversationId]);

  return (
    <div className="min-h-[100dvh] bg-white text-black relative overflow-hidden">
      {/* Background layer MUST NOT steal clicks */}
      <div className="absolute inset-0 pointer-events-none" />

      {/* Top bar: left = active log name, right = changes */}
      <div className="absolute top-0 left-0 right-0 z-20 px-4 pt-4">
        <div className="mx-auto w-full max-w-[520px] flex items-center justify-between">
          <div className="text-sm font-medium text-neutral-800 truncate max-w-[70%]">
            {activeConversation?.title ?? "Chat"}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label="Changes"
            onClick={() => setChangesOpen(true)}
            disabled={!activeConversationId}
          >
            <History className="size-5" />
          </Button>
        </div>
      </div>

      {/* Center prompt pill + dropdown below it */}
      <div className="relative z-10 min-h-[100dvh] flex items-center justify-center px-5">
        <div className="w-full max-w-[520px]">
          {/* Messages */}
        <div className="mb-4 rounded-3xl border border-neutral-200 bg-white shadow-sm h-[60vh] overflow-auto px-4 py-3">
        {activeConversation?.messages?.length ? (
            <div className="space-y-3">
            {activeConversation.messages.map((m) => (
                <div
                key={m.id}
                className={[
                    "text-sm leading-relaxed whitespace-pre-wrap",
                    m.role === "user"
                    ? "text-neutral-900"
                    : "text-neutral-700",
                ].join(" ")}
                >
                <div className="text-[11px] uppercase tracking-wide text-neutral-400 mb-1">
                    {m.role}
                </div>
                <div>{m.content}</div>
                </div>
            ))}
            <div ref={messagesEndRef} />
            </div>
        ) : (
            <div className="text-sm text-neutral-500">
            No messages yet. Write something and hit Send.
            </div>
        )}
        </div>

          {/* Input pill */}
          <div className="rounded-full bg-white shadow-lg border border-neutral-200 px-3 py-2 flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full"
              aria-label="New"
              onClick={createConversation}
            >
              <Plus className="size-5" />
            </Button>

            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask anything"
              className="border-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 text-base"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              disabled={!activeConversationId}
            />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full"
              aria-label="Voice"
              onClick={() => {}}
              disabled={!activeConversationId}
            >
              <Mic className="size-5" />
            </Button>

            <Button
              type="button"
              size="icon"
              className="rounded-full"
              aria-label="Send"
              onClick={send}
              disabled={!canSend}
            >
              <Send className="size-5" />
            </Button>
          </div>

          {/* Dropdown “log selector” below input */}
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full bg-white border border-neutral-200 shadow-sm px-4 py-2 text-sm text-neutral-800 hover:bg-neutral-50 transition disabled:opacity-60"
              onClick={() => setConversationPickerOpen((v) => !v)}
              disabled={conversations.length === 0}
            >
              <span className="max-w-[260px] truncate">
                {activeConversation?.title ?? "Select conversation"}
              </span>
              <ChevronDown className="size-4" />
            </button>
          </div>

          {/* Conversation list popup (below selector) */}
          {conversationPickerOpen && (
            <div className="mt-3 rounded-3xl bg-white shadow-xl border border-neutral-200 overflow-hidden">
              <div className="px-5 py-4 text-sm font-medium">Conversations</div>
              <div className="divide-y divide-neutral-100 max-h-[320px] overflow-auto">
                {conversations.map((c) => {
                  const isActive = c.id === activeConversationId;
                  return (
                    <button
                      key={c.id}
                      className={[
                        "w-full text-left px-5 py-4 hover:bg-neutral-50 transition",
                        isActive ? "bg-neutral-50" : "",
                      ].join(" ")}
                      onClick={() => selectConversation(c.id)}
                    >
                      <div className="font-medium">{c.title}</div>
                      <div className="text-xs text-neutral-500 mt-1 truncate">
                        {c.last?.trim() ? c.last : "No messages yet"}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Changes sheet */}
      {changesOpen && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop */}
          <button
            className="absolute inset-0 bg-black/10"
            aria-label="Close changes"
            onClick={() => setChangesOpen(false)}
          />

          {/* Panel */}
          <div className="absolute right-4 top-4 left-4 mx-auto max-w-[520px] rounded-3xl bg-white border border-neutral-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">Changes</div>
                <div className="text-xs text-neutral-500 mt-0.5 truncate">
                  {activeConversation?.title ?? "Chat"}
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="rounded-full"
                aria-label="Close"
                onClick={() => setChangesOpen(false)}
              >
                <X className="size-5" />
              </Button>
            </div>

            <div className="border-t border-neutral-100 max-h-[60vh] overflow-auto">
              {visibleEvents.length === 0 ? (
                <div className="px-5 py-6 text-sm text-neutral-500">
                  No changes yet for this conversation.
                </div>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {visibleEvents
                    .slice()
                    .reverse()
                    .map((e) => (
                      <div key={String(e.id)} className="px-5 py-4">
                        <div className="text-sm font-medium">{e.type}</div>
                        <div className="text-xs text-neutral-500 mt-1">
                          {new Date(e.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
