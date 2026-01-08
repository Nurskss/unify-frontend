"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    Plus,
    Mic,
    Send,
    ChevronDown,
    History,
    X,
    MoreHorizontal,
    Pin,
    Archive,
    Pencil,
    Trash2,
} from "lucide-react";

import { apiJson, apiPostJson, apiPatchJson } from "@/app/lib/api";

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
    id: string;
    role: "user" | "assistant";
    content: string;
    createdAt: number;
};

type Conversation = {
    id: number;
    title: string;
    last?: string;
    messages: Msg[];
    updatedAt: number; // used for grouping + timestamp (from backend updated_at/created_at)
};


type EventLogItem = {
    id: number | string;
    type: string;
    createdAt: number;
    conversationId: number;
    payload?: Record<string, unknown>;
};

export default function AppHome() {
    // This must match (or exceed) your bottom tab bar footprint.
    // If your tabs are taller, increase this value by editing the Tailwind classes below:
    // - bottom-[108px] (input)
    // - pb-[240px] (chat content)
    // - bottom-[96px] / bottom-[108px] (picker)
    const [prompt, setPrompt] = useState("");
    const [conversationSearch, setConversationSearch] = useState("");
    const messagesEndRef = useRef<HTMLDivElement | null>(null);

    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeConversationId, setActiveConversationId] = useState<number | null>(null);

    const [events, setEvents] = useState<EventLogItem[]>([]);

    const [conversationPickerOpen, setConversationPickerOpen] = useState(false);
    const [changesOpen, setChangesOpen] = useState(false);

    const [menuOpenId, setMenuOpenId] = useState<number | null>(null);

    const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null);

    const LONG_PRESS_MS = 250;
    const longPressTimerRef = useRef<number | null>(null);

    const consumeNextClickRef = useRef(false);

    const clearLongPressTimer = () => {
        if (longPressTimerRef.current != null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
        }
    };

    useEffect(() => {
        return () => clearLongPressTimer();
    }, []);


    // UI-only state (localStorage). Backend currently provides no pin/archive fields.
    const [pinnedIds, setPinnedIds] = useState<Set<number>>(() => {
        try {
            const raw = localStorage.getItem("unify:pinnedConversations");
            return new Set<number>(raw ? (JSON.parse(raw) as number[]) : []);
        } catch {
            return new Set<number>();
        }
    });

    const [archivedIds, setArchivedIds] = useState<Set<number>>(() => {
        try {
            const raw = localStorage.getItem("unify:archivedConversations");
            return new Set<number>(raw ? (JSON.parse(raw) as number[]) : []);
        } catch {
            return new Set<number>();
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem("unify:pinnedConversations", JSON.stringify(Array.from(pinnedIds)));
        } catch { }
    }, [pinnedIds]);

    useEffect(() => {
        try {
            localStorage.setItem("unify:archivedConversations", JSON.stringify(Array.from(archivedIds)));
        } catch { }
    }, [archivedIds]);

    // Close row menu on outside click / escape
    useEffect(() => {
        if (menuOpenId == null) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setMenuOpenId(null);
        };
        const onClick = () => setMenuOpenId(null);

        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("click", onClick);

        return () => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("click", onClick);
        };
    }, [menuOpenId]);

    const [sending, setSending] = useState(false);

    const activeConversation = useMemo(() => {
        if (!activeConversationId) return undefined;
        return conversations.find((c) => c.id === activeConversationId);
    }, [conversations, activeConversationId]);

    const canSend = useMemo(() => {
        return prompt.trim().length > 0 && !sending && !!activeConversationId && !conversationPickerOpen;
    }, [prompt, sending, activeConversationId, conversationPickerOpen]);

    const filteredConversations = useMemo(() => {
        const q = conversationSearch.trim().toLowerCase();
        if (!q) return conversations;

        return conversations.filter((c) => {
            const title = (c.title ?? "").toLowerCase();
            const last = (c.last ?? "").toLowerCase();
            return title.includes(q) || last.includes(q);
        });
    }, [conversations, conversationSearch]);

    useEffect(() => {
  if (selectedConversationId == null) return;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") setSelectedConversationId(null);
  };

  // Capture phase: detect outside interaction early
  const onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    // If click is inside selected row (including its icons), do nothing
    if (target.closest(`[data-conversation-row="${selectedConversationId}"]`)) return;

    // Mark that the very next click should be swallowed
    consumeNextClickRef.current = true;

    // Only deselect (no other side effects)
    setSelectedConversationId(null);
  };

  // Swallow the first click after an outside pointerdown deselect
  const onClickCapture = (e: MouseEvent) => {
    if (!consumeNextClickRef.current) return;
    consumeNextClickRef.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("click", onClickCapture, true);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("click", onClickCapture, true);
  };
}, [selectedConversationId]);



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

                    setConversations([
                        {
                            id: created.id,
                            title: created.title,
                            last: "",
                            messages: [],
                            updatedAt: Date.parse(created.updated_at ?? created.created_at ?? new Date().toISOString()),
                        },
                    ]);
                    setActiveConversationId(created.id);
                } else {
                    setConversations(
                        convos.map((c) => ({
                            id: c.id,
                            title: c.title,
                            last: "",
                            messages: [],
                            updatedAt: Date.parse(c.updated_at ?? c.created_at ?? new Date().toISOString()),
                        }))
                    );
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
  prev.map((c) =>
    c.id === activeConversationId
      ? { ...c, messages: mappedMsgs, last }
      : c
  )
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

    // Reset search when picker closes
    useEffect(() => {
        if (!conversationPickerOpen) setConversationSearch("");
    }, [conversationPickerOpen]);

    const selectConversation = (id: number) => {
        setActiveConversationId(id);
        setConversationPickerOpen(false);
    };

    const createConversation = async () => {
        try {
            const created = await apiPostJson<BackendConversation>("/chat/conversations", {
                title: "New chat",
            });

            setConversations((prev) => [
                {
                    id: created.id,
                    title: created.title,
                    last: "",
                    messages: [],
                    updatedAt: Date.parse(created.updated_at ?? created.created_at ?? new Date().toISOString()),
                },
                ...prev,
            ]);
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
        if (conversationPickerOpen) return;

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
                    updatedAt: now,
                    messages: [...c.messages, userMsg, assistantMsg],
                };
            })
        );

        setPrompt("");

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

                    return { ...c, last: resp.assistant_message.content, updatedAt: Date.now(), messages: updated };
                })
            );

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
        return events.filter((e) => e.conversationId === activeConversationId);
    }, [events, activeConversationId]);

    const openPicker = () => setConversationPickerOpen(true);
    const closePicker = () => setConversationPickerOpen(false);

    const normalizeTitle = (t?: string) => (t && t.trim().length ? t.trim() : "New chat");

    const formatRowTimestamp = (ts: number) => {
        const d = new Date(ts);
        const now = new Date();
        const isToday =
            d.getFullYear() === now.getFullYear() &&
            d.getMonth() === now.getMonth() &&
            d.getDate() === now.getDate();

        return isToday
            ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : d.toLocaleDateString([], { month: "short", day: "numeric" });
    };

    const groupKeyFor = (ts: number) => {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfThatDay = new Date(new Date(ts).getFullYear(), new Date(ts).getMonth(), new Date(ts).getDate()).getTime();
        const dayDiff = Math.floor((startOfToday - startOfThatDay) / (24 * 60 * 60 * 1000));

        if (dayDiff === 0) return "today";
        if (dayDiff === 1) return "yesterday";
        if (dayDiff >= 2 && dayDiff <= 6) return "last7";
        return "older";
    };

    const togglePinned = (id: number) => {
        setPinnedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const toggleArchived = (id: number) => {
        setArchivedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const renameConversation = async (id: number) => {
  const current = conversations.find((c) => c.id === id);
  const prevTitle = current?.title ?? "New chat";

  const nextTitleRaw = window.prompt("Rename chat", prevTitle);
  if (!nextTitleRaw) return;

  const nextTitle = nextTitleRaw.trim();
  if (!nextTitle) return;

  // 1) Optimistic UI update
  setConversations((prev) =>
    prev.map((c) => (c.id === id ? { ...c, title: nextTitle } : c))
  );

  // 2) Persist to backend
  try {
    const updated = await apiPatchJson<{
      id: number;
      title: string;
      created_at?: string;
      updated_at?: string;
    }>(`/chat/conversations/${id}`, { title: nextTitle });

    // 3) Sync UI to backend response (DO NOT update updatedAt on rename)
setConversations((prev) =>
  prev.map((c) =>
    c.id === id
      ? {
          ...c,
          title: updated.title,
        }
      : c
  )
);

  } catch (e) {
    console.error(e);

    // Roll back UI if request fails
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: prevTitle } : c))
    );

    window.alert("Rename failed. Please try again.");
  }
};


    const deleteConversation = async (id: number) => {
  // Snapshot for rollback
const snapshotConversations = conversations;
const snapshotPinned = new Set(pinnedIds);
const snapshotArchived = new Set(archivedIds);
const snapshotActive = activeConversationId;
const snapshotSelected = selectedConversationId;
const snapshotMenuOpen = menuOpenId;

// If we're deleting the selected row, clear selection so other rows don't remain blurred
if (selectedConversationId === id) setSelectedConversationId(null);
if (menuOpenId === id) setMenuOpenId(null);

  // 1) Optimistic UI removal
  setConversations((prev) => prev.filter((c) => c.id !== id));
  setPinnedIds((prev) => {
    const next = new Set(prev);
    next.delete(id);
    return next;
  });
  setArchivedIds((prev) => {
    const next = new Set(prev);
    next.delete(id);
    return next;
  });

  if (activeConversationId === id) {
    const remaining = snapshotConversations.filter((c) => c.id !== id);
    setActiveConversationId(remaining[0]?.id ?? null);
  }

  // 2) Persist to backend
  try {
    await apiJson(`/chat/conversations/${id}`, { method: "DELETE" });
  } catch (e) {
    console.error(e);

    // Roll back UI if request fails
    setConversations(snapshotConversations);
    setPinnedIds(snapshotPinned);
    setArchivedIds(snapshotArchived);
    setActiveConversationId(snapshotActive);
    setSelectedConversationId(snapshotSelected);
    setMenuOpenId(snapshotMenuOpen);

    window.alert("Delete failed. Please try again.");
  }
};


    const groupedConversations = useMemo(() => {
        const q = conversationSearch.trim().toLowerCase();

        // Start from your existing filtering logic output (filteredConversations),
        // then apply grouping visually.
        const base = filteredConversations.slice();

        // If searching, keep it simple: show "Results" (no date buckets)
        if (q) {
            return [{ key: "results", label: "Results", items: base }];
        }

        const pinned: Conversation[] = [];
        const today: Conversation[] = [];
        const yesterday: Conversation[] = [];
        const last7: Conversation[] = [];
        const older: Conversation[] = [];

        for (const c of base) {
            const isPinned = pinnedIds.has(c.id);
            const isArchived = archivedIds.has(c.id);

            if (isPinned) {
                pinned.push(c);
                continue;
            }

            // Archived stays visible but de-emphasized; keep it in Older for predictability.
            if (isArchived) {
                older.push(c);
                continue;
            }

            switch (groupKeyFor(c.updatedAt)) {
                case "today":
                    today.push(c);
                    break;
                case "yesterday":
                    yesterday.push(c);
                    break;
                case "last7":
                    last7.push(c);
                    break;
                default:
                    older.push(c);
            }
        }

        // Sort within buckets by most recent first
        const byRecent = (a: Conversation, b: Conversation) => b.updatedAt - a.updatedAt;
        pinned.sort(byRecent);
        today.sort(byRecent);
        yesterday.sort(byRecent);
        last7.sort(byRecent);
        older.sort(byRecent);

        const out: Array<{ key: string; label: string; items: Conversation[] }> = [];
        if (pinned.length) out.push({ key: "pinned", label: "Pinned", items: pinned });
        if (today.length) out.push({ key: "today", label: "Today", items: today });
        if (yesterday.length) out.push({ key: "yesterday", label: "Yesterday", items: yesterday });
        if (last7.length) out.push({ key: "last7", label: "Last 7 days", items: last7 });
        if (older.length) out.push({ key: "older", label: "Older", items: older });

        return out;
    }, [filteredConversations, conversationSearch, pinnedIds, archivedIds]);


    return (
        <div className="min-h-[100dvh] bg-white text-black relative overflow-hidden">
            {/* Fixed header (chat content must never go above this) */}
            <div className="fixed top-0 left-0 right-0 z-30 bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60">
                <div className="px-4 pt-4 pb-3">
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
            </div>

            {/* Main chat area (fixed scroll region; bounded by header and input) */}
            <div
                className="fixed left-0 right-0 px-5"
                style={{
                    top: 64, // header height
                    // bottom boundary sits above the input which is centered at ~80vh (see input section below)
                    bottom: "calc(20dvh + 76px)", // 100-80 = 20vh, plus room for input height + small gap
                }}
                aria-hidden={conversationPickerOpen}
            >
                <div className="mx-auto w-full max-w-[520px] h-full overflow-auto">
                    {activeConversation?.messages?.length ? (
                        <div className="space-y-4 py-2">
                            {activeConversation.messages.map((m) => {
                                const isUser = m.role === "user";
                                return (
                                    <div key={m.id} className={isUser ? "flex justify-end" : "flex justify-start"}>
                                        <div
                                            className={[
                                                "max-w-[85%] text-[15px] leading-relaxed whitespace-pre-wrap",
                                                isUser ? "text-neutral-900 text-right" : "text-neutral-700 text-left",
                                            ].join(" ")}
                                        >
                                            {m.content}
                                        </div>
                                    </div>
                                );
                            })}
                            <div ref={messagesEndRef} />
                        </div>
                    ) : (
                        <div className="text-sm text-neutral-500 px-1 py-2">No messages yet. Write something and hit Send.</div>
                    )}
                </div>
            </div>


            {/* Fixed bottom input + open-conversations button
          IMPORTANT: This must stay above your tabs.
          Adjust bottom-[108px] if your tab bar is taller/shorter. */}
            {!conversationPickerOpen && (
                <div
                    className="fixed left-0 right-0 z-[60] px-5"
                    style={{
                        top: "80dvh",               // ~4/5 screen height
                        transform: "translateY(-50%)", // make it feel centered around that line
                    }}
                >
                    <div className="mx-auto w-full max-w-[520px]">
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
                                aria-label="Open conversations"
                                onClick={openPicker}
                                disabled={conversations.length === 0}
                            >
                                <ChevronDown className="size-5" />
                            </Button>

                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="rounded-full"
                                aria-label="Voice"
                                onClick={() => { }}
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
                    </div>
                </div>
            )}


            {/* Conversation picker overlay:
          - Confined between header and the input+tabs zone
          - Conversation list never goes below the search input
          - Panel never pushes/moves the real bottom tabs */}
            {conversationPickerOpen && (
                <div className="fixed inset-0 z-40">
                    {/* Global blur overlay: blurs the entire page behind the picker,
                        but should not blur bottom nav (which is z-50). */}
                    <div
                        className="absolute inset-0 backdrop-blur-sm bg-white/10 pointer-events-none"
                        aria-hidden="true"
                    />
                    {/* Backdrop blocks clicks */}
                    <button className="absolute inset-0" aria-label="Close conversations" onClick={closePicker} />

                    {/* Panel area: top under header, bottom above tabs zone */}
                    <div
                        className="absolute left-0 right-0 top-[64px] px-5 z-10"
                        style={{
                            // This makes the panel stop at the same vertical level as the input pill (centered at 80dvh).
                            // 20dvh = distance from 80dvh to bottom, + ~26px ≈ half the pill height.
                            bottom: "calc(20dvh - 26px)",
                        }}
                    >
                        <div className="mx-auto w-full max-w-[520px] h-full">
                            <div className="h-full rounded-[28px] bg-white border border-neutral-200 shadow-2xl overflow-hidden flex flex-col">
                                {/* Panel header (does not overlap the global header) */}
                                <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-neutral-100">
                                    <div className="text-sm font-medium text-neutral-900">Conversations</div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="rounded-full"
                                        aria-label="Minimize"
                                        onClick={closePicker}
                                    >
                                        <X className="size-5" />
                                    </Button>
                                </div>

                                {/* Scrollable list – will NEVER go under the search input, because footer is separate */}
                                <div className="flex-1 overflow-auto">
                                    {filteredConversations.length === 0 ? (
                                        <div className="px-5 py-6 text-sm text-neutral-500">No matches.</div>
                                    ) : (
                                        <div className="py-1">

                                            {groupedConversations.map((group) => (
                                                <div key={group.key} className="pb-2">
                                                    <div className="px-5 pt-3 pb-2 text-[11px] font-medium text-neutral-500 uppercase tracking-wide">
                                                        {group.label}
                                                    </div>

                                                    <div className="divide-y divide-neutral-100">
                                                        {group.items.map((c) => {
                                                            const isActive = c.id === activeConversationId;
                                                            const isPinned = pinnedIds.has(c.id);
                                                            const isArchived = archivedIds.has(c.id);
                                                            const title = normalizeTitle(c.title);

                                                            const lastTrimmed = (c.last ?? "").trim();
                                                            const isEmpty = !lastTrimmed;

                                                            return (
                                                                <div
  key={c.id}
  className={[
    "relative transition",
    selectedConversationId != null && selectedConversationId !== c.id
      ? "blur-[1.5px] opacity-60"
      : "",
  ].join(" ")}
>
                                                                    <div
                                                                        role="button"
                                                                        tabIndex={0}
                                                                        className={[
                                                                            "group w-full text-left px-5 py-4 transition-all duration-200",
                                                                            isArchived ? "opacity-60" : "",
                                                                            selectedConversationId === c.id ? "" : "hover:bg-neutral-50",
                                                                            selectedConversationId === c.id
                                                                                ? "bg-white shadow-xl border border-neutral-200 rounded-2xl scale-[1.03] relative z-10 blur-0"
                                                                                : "",
                                                                            isActive && selectedConversationId !== c.id ? "bg-neutral-50" : "",
                                                                        ].join(" ")}

                                                                        onClick={(e) => {
  e.preventDefault();
  e.stopPropagation();

  // If the last pointerdown was used to deselect, swallow this click entirely.
  if (consumeNextClickRef.current) {
    consumeNextClickRef.current = false;
    return;
  }

  // If something is selected, tapping rows toggles selection instead of navigating
  if (selectedConversationId != null) {
  // While selected, clicks on rows do not change anything (deselect is handled elsewhere)
  return;
}


  selectConversation(c.id);
}}


                                                                        onPointerDown={(e) => {
  if (e.pointerType === "mouse" && e.button !== 0) return;

  // If a different row is selected, first tap anywhere else should ONLY deselect.
  if (selectedConversationId != null && selectedConversationId !== c.id) {
    e.preventDefault();
    e.stopPropagation();
    consumeNextClickRef.current = true; // swallow the upcoming click on this row
    setSelectedConversationId(null);
    return;
  }

  clearLongPressTimer();
  longPressTimerRef.current = window.setTimeout(() => {
    setSelectedConversationId(c.id);
  }, LONG_PRESS_MS);
}}

                                                                        onPointerUp={() => clearLongPressTimer()}
                                                                        onPointerCancel={() => clearLongPressTimer()}
                                                                        onPointerLeave={() => clearLongPressTimer()}
                                                                        data-conversation-row={c.id}
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === "Escape" && selectedConversationId === c.id) {
                                                                                e.preventDefault();
                                                                                e.stopPropagation();
                                                                                setSelectedConversationId(null);
                                                                                return;
                                                                            }

                                                                            if (e.key === "Enter" || e.key === " ") {
                                                                                e.preventDefault();
                                                                                e.stopPropagation();

                                                                                if (selectedConversationId != null) {
  // While selected, clicks on rows do not change anything (deselect is handled elsewhere)
  return;
}

                                                                                selectConversation(c.id);
                                                                            }
                                                                        }}

                                                                    >

                                                                        <div className="flex items-start gap-3">
                                                                            {/* Left: title + preview */}
                                                                            <div className="flex-1 min-w-0">
                                                                                <div className="text-sm font-semibold text-neutral-900 truncate">
                                                                                    {title}
                                                                                </div>

                                                                                <div className="text-xs text-neutral-500 mt-1 truncate">
                                                                                    {isEmpty ? (
                                                                                        <span className="italic text-neutral-400">Empty chat</span>
                                                                                    ) : (
                                                                                        lastTrimmed
                                                                                    )}
                                                                                </div>
                                                                            </div>

                                                                            {/* Right: timestamp + menu */}
                                                                            <div className="shrink-0 flex items-start gap-1">
                                                                                <div className="text-[11px] text-neutral-400 pt-[2px] whitespace-nowrap">
                                                                                    {formatRowTimestamp(c.updatedAt)}
                                                                                </div>

                                                                                {selectedConversationId === c.id && (
                                                                                    <div className="flex items-start gap-1 pl-1 blur-0">
                                                                                        <Button
                                                                                            type="button"
                                                                                            variant="ghost"
                                                                                            size="icon"
                                                                                            className="rounded-full"
                                                                                            aria-label="Rename chat"
                                                                                            onClick={(e) => {
                                                                                                e.preventDefault();
                                                                                                e.stopPropagation();
                                                                                                renameConversation(c.id);
                                                                                            }}
                                                                                        >
                                                                                            <Pencil className="size-5" />
                                                                                        </Button>

                                                                                        <Button
                                                                                            type="button"
                                                                                            variant="ghost"
                                                                                            size="icon"
                                                                                            className="rounded-full text-red-600 hover:text-red-700"
                                                                                            aria-label="Delete chat"
                                                                                            onClick={(e) => {
                                                                                                e.preventDefault();
                                                                                                e.stopPropagation();
                                                                                                deleteConversation(c.id);
                                                                                            }}
                                                                                        >
                                                                                            <Trash2 className="size-5" />
                                                                                        </Button>
                                                                                    </div>
                                                                                )}

                                                                            </div>

                                                                        </div>

                                                                    </div>


                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                    )}
                                </div>

                                {/* Footer: the “input field” becomes a SEARCH BAR, pinned, never covered */}
                                <div className="border-t border-neutral-100 px-0 py-0">
                                    <div className="px-0 py-0">
                                        <div className="rounded-full bg-white shadow-lg border border-neutral-200 px-3 py-2 flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="rounded-full"
                                                aria-label="New"
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    createConversation();
                                                }}
                                            >
                                                <Plus className="size-5" />
                                            </Button>

                                            <Input
                                                value={conversationSearch}
                                                onChange={(e) => setConversationSearch(e.target.value)}
                                                placeholder="Search conversations"
                                                className="border-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 text-base"
                                                onKeyDown={(e) => {
                                                    if (e.key === "Escape") closePicker();
                                                }}
                                                autoFocus
                                            />

                                        </div>
                                    </div>


                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Keep the “real” input bar position reserved above tabs even while picker is open.
              This preserves the spatial relationship (and avoids the feeling that the input moved). */}

                </div>
            )}

            {/* Changes sheet */}
            {changesOpen && (
                <div className="fixed inset-0 z-50">
                    <button className="absolute inset-0 bg-black/10" aria-label="Close changes" onClick={() => setChangesOpen(false)} />

                    <div className="absolute right-4 top-4 left-4 mx-auto max-w-[520px] rounded-3xl bg-white border border-neutral-200 shadow-2xl overflow-hidden">
                        <div className="px-5 py-4 flex items-center justify-between">
                            <div>
                                <div className="text-sm font-medium">Changes</div>
                                <div className="text-xs text-neutral-500 mt-0.5 truncate">{activeConversation?.title ?? "Chat"}</div>
                            </div>

                            <Button type="button" variant="ghost" size="icon" className="rounded-full" aria-label="Close" onClick={() => setChangesOpen(false)}>
                                <X className="size-5" />
                            </Button>
                        </div>

                        <div className="border-t border-neutral-100 max-h-[60vh] overflow-auto">
                            {visibleEvents.length === 0 ? (
                                <div className="px-5 py-6 text-sm text-neutral-500">No changes yet for this conversation.</div>
                            ) : (
                                <div className="divide-y divide-neutral-100">
                                    {visibleEvents
                                        .slice()
                                        .reverse()
                                        .map((e) => (
                                            <div key={String(e.id)} className="px-5 py-4">
                                                <div className="text-sm font-medium">{e.type}</div>
                                                <div className="text-xs text-neutral-500 mt-1">{new Date(e.createdAt).toLocaleString()}</div>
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
