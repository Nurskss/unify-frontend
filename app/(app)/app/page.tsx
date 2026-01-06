"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Mic, Send } from "lucide-react";

type Tab = "world" | "chat" | "home" | "search" | "profile";

type Conversation = {
  id: string;
  title: string;
  last: string;
};

export default function AppHome() {
  const [active, setActive] = useState<Tab>("chat");
  const [prompt, setPrompt] = useState("");
  const [chatExpanded, setChatExpanded] = useState(false);

  // Mock “past conversations” for now
  const [convos] = useState<Conversation[]>([
    { id: "1", title: "Plan a trip", last: "We talked about…" },
    { id: "2", title: "Dark mode please", last: "OK, turning it on…" },
    { id: "3", title: "What’s the weather today?", last: "In Bergen…" },
  ]);

  const canSend = useMemo(() => prompt.trim().length > 0, [prompt]);

  const send = async () => {
    const text = prompt.trim();
    if (!text) return;

    // TODO: connect to backend later
    console.log("SEND:", text);
    setPrompt("");
    setChatExpanded(false);
    setActive("chat");
  };

  return (
    <div className="min-h-[100dvh] bg-white text-black relative overflow-hidden">
      {/* “World” background (currently blank white). Later you can place world elements here. */}
      <div className="absolute inset-0 pointer-events-none" />


      {/* Center prompt pill */}
      <div className="relative z-10 min-h-[100dvh] flex items-center justify-center px-5">
        <div className="w-full max-w-[520px]">
          <div className="rounded-full bg-white shadow-lg border border-neutral-200 px-3 py-2 flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full"
              aria-label="New"
              onClick={() => {
                // placeholder
              }}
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
            />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full"
              aria-label="Voice"
              onClick={() => {}}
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

          {/* Expanded “past conversations” panel (no connecting line; white + shadow only) */}
          {chatExpanded && (
            <div className="mt-5 rounded-3xl bg-white shadow-xl border border-neutral-200 overflow-hidden">
              <div className="px-5 py-4 text-sm font-medium">Conversations</div>
              <div className="divide-y divide-neutral-100">
                {convos.map((c) => (
                  <button
                    key={c.id}
                    className="w-full text-left px-5 py-4 hover:bg-neutral-50 transition"
                    onClick={() => {
                      console.log("Open convo", c.id);
                      setChatExpanded(false);
                      setActive("chat");
                    }}
                  >
                    <div className="font-medium">{c.title}</div>
                    <div className="text-xs text-neutral-500 mt-1">{c.last}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
