"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

type Urgency = "urgent" | "today" | "flexible";

export interface AssistantDraft {
  title: string;
  description: string;
  roughLocation: string;
  meetupNote: string;
  urgency: Urgency;
}

interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  action?: "answer" | "draft" | "clarify" | "refuse";
  text: string;
  warnings?: string[];
  draft?: AssistantDraft;
}

interface GoodTurnAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const PENDING_AI_DRAFT_KEY = "goodturn_ai_pending_draft_v1";
export const AI_DRAFT_EVENT = "goodturn-ai-draft-handoff";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const STARTER_PROMPTS = [
  "What's open on my feed?",
  "Check my active handoffs",
  "Any recent chat messages?",
  "My phone is dying at Main Library, need a USB-C charger at desk 2 asap",
];

export function GoodTurnAssistantDrawer({
  open,
  onClose,
}: GoodTurnAssistantDrawerProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const seqRef = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sending) {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, sending, handleClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function sendPrompt(rawText: string) {
    const prompt = rawText.trim();
    if (prompt.length < 3 || sending) return;

    seqRef.current += 1;
    const userMsg: AssistantMessage = {
      id: `u-${seqRef.current}`,
      role: "user",
      text: prompt,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const history = messages
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text.slice(0, 300) }));
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "chat", prompt, history }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        action?: "answer" | "draft" | "clarify" | "refuse";
        message?: string;
        error?: string;
        warnings?: string[];
        draft?: AssistantDraft;
      };

      seqRef.current += 1;
      if (!res.ok || !data.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${seqRef.current}`,
            role: "assistant",
            action: "refuse",
            text: data.error || "Could not process that request right now.",
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${seqRef.current}`,
          role: "assistant",
          action: data.action ?? "answer",
          text:
            data.message ||
            "Here is what I found based on your current GoodTurn activity.",
          warnings: Array.isArray(data.warnings) ? data.warnings : undefined,
          draft: data.draft,
        },
      ]);
    } catch {
      seqRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${seqRef.current}`,
          role: "assistant",
          action: "refuse",
          text: "Could not reach the assistant right now. Please try again.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function openDraftInCreate(draft: AssistantDraft) {
    try {
      window.sessionStorage.setItem(
        PENDING_AI_DRAFT_KEY,
        JSON.stringify(draft)
      );
      window.dispatchEvent(new CustomEvent(AI_DRAFT_EVENT, { detail: draft }));
    } catch {
      // Ignore storage errors
    }
    onClose();
    if (window.location.pathname !== "/create") {
      router.push("/create?draft=ai");
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gt-assistant-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => {
            if (!sending) handleClose();
          }}
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
        >
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[420px] flex-col border-l border-[#E3DFD6] bg-[#FCFBF9] shadow-[-20px_0_60px_-20px_rgba(17,17,17,0.28)] dark:border-[#2A2420] dark:bg-[#141110]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#EAE6DD] bg-white px-5 py-4 dark:border-[#241F1C] dark:bg-[#171412]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#D8FF3E] dark:bg-[#D8FF3E] dark:text-[#111111]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="gt-assistant-title"
                    className="truncate text-[14.5px] font-bold tracking-[-0.015em] text-[#0D0D0D] dark:text-[#FCFBF9]"
                  >
                    GoodTurn Assistant
                  </h2>
                  <p className="truncate text-[11.5px] text-[#635E59] dark:text-[#A8A29C]">
                    Feed, handoffs, chats & safe request drafts
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={sending}
                onClick={handleClose}
                aria-label="Close assistant"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] disabled:opacity-50 dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quiet guardrail notice */}
            <div className="flex items-center gap-1.5 border-b border-[#EFECE4] bg-[#FAF9F5] px-5 py-2 text-[11.5px] text-[#635E59] dark:border-[#241F1C] dark:bg-[#171412] dark:text-[#A8A29C]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16A34A] dark:text-[#22C55E]" />
              <span>Read-only & safety-scoped. Drafts never post automatically.</span>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
              {messages.length === 0 ? (
                <div className="pt-4 space-y-4">
                  <p className="px-1 text-[13.5px] leading-relaxed text-[#4B4743] dark:text-[#B8B1A9]">
                    Ask about your open feed, active handoffs, or recent chats — or describe a favor naturally and I will draft it with private details kept out of the public feed.
                  </p>
                  <div className="space-y-2">
                    {STARTER_PROMPTS.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => void sendPrompt(starter)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#E3DFD6] bg-white px-3.5 py-2.5 text-left text-[13px] font-medium text-[#0D0D0D] transition-colors hover:bg-[#F5F2EB] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#FCFBF9] dark:hover:bg-[#211D1A]"
                      >
                        <span className="truncate">{starter}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#7D7873]" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                        m.role === "user"
                          ? "bg-[#111111] text-white dark:bg-[#D8FF3E] dark:text-[#111111]"
                          : m.action === "refuse"
                            ? "border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-[#5C2424] dark:bg-[#2B1515] dark:text-[#FCA5A5]"
                            : "border border-[#E3DFD6] bg-white text-[#0D0D0D] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#FCFBF9]"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.text}</p>

                      {m.warnings && m.warnings.length > 0 && (
                        <ul className="mt-2 space-y-1 border-t border-[#EFECE4] pt-2 text-[11.5px] font-medium text-[#B45309] dark:border-[#2A2420] dark:text-[#FCD34D]">
                          {m.warnings.map((w, idx) => (
                            <li key={idx}>{w}</li>
                          ))}
                        </ul>
                      )}

                      {m.draft && (
                        <div className="mt-3 space-y-2 rounded-xl border border-[#EFECE4] bg-[#FCFBF9] p-3 text-[12.5px] dark:border-[#2A2420] dark:bg-[#110F0E]">
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-[0.03em] text-[#7D7873]">
                              Title
                            </span>
                            <p className="font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                              {m.draft.title}
                            </p>
                          </div>
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-[0.03em] text-[#7D7873]">
                              Public description
                            </span>
                            <p className="text-[#4B4743] dark:text-[#CFC8BF]">
                              {m.draft.description}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
                            <span>
                              <strong className="text-[#0D0D0D] dark:text-[#FCFBF9]">
                                Urgency:
                              </strong>{" "}
                              {m.draft.urgency}
                            </span>
                            {m.draft.roughLocation && (
                              <span>
                                <strong className="text-[#0D0D0D] dark:text-[#FCFBF9]">
                                  Area:
                                </strong>{" "}
                                {m.draft.roughLocation}
                              </span>
                            )}
                          </div>
                          {m.draft.meetupNote && (
                            <div className="flex items-start gap-1.5 rounded-lg bg-[#EFECE4]/70 px-2.5 py-1.5 text-[11.5px] text-[#4B4743] dark:bg-[#211D1A] dark:text-[#D8FF3E]">
                              <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                              <span>{m.draft.meetupNote}</span>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => openDraftInCreate(m.draft!)}
                            className="mt-1 flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#E5390D] text-[12.5px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
                          >
                            <span>Review & post in Create</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {sending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-[#E3DFD6] bg-white px-3.5 py-2.5 text-[13px] font-medium text-[#635E59] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#A8A29C]">
                    Thinking
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendPrompt(input);
              }}
              className="border-t border-[#EAE6DD] bg-white p-3.5 dark:border-[#241F1C] dark:bg-[#171412]"
            >
              <div className="flex items-end gap-2 rounded-2xl border border-[#DDD8D0] bg-[#FCFBF9] p-2 focus-within:border-[#BFB8AC] dark:border-[#3A322D] dark:bg-[#110F0E]">
                <textarea
                  ref={inputRef}
                  rows={1}
                  maxLength={400}
                  disabled={sending}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendPrompt(input);
                    }
                  }}
                  placeholder="Ask about GoodTurn or describe a favor"
                  className="max-h-24 min-h-[36px] flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-[13.5px] text-[#0D0D0D] placeholder:text-[#8E8881] focus:outline-none dark:text-[#FCFBF9]"
                />
                <button
                  type="submit"
                  disabled={sending || input.trim().length < 3}
                  aria-label="Send message"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#111111] text-[#D8FF3E] transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#D8FF3E] dark:text-[#111111]"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
