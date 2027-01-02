"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUp,
  ChevronDown,
  History,
  Lock,
  ShieldAlert,
  ShieldCheck,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import { LoopMark } from "@/components/LoopMark";

type Urgency = "urgent" | "today" | "flexible";

export interface AssistantDraft {
  title: string;
  description: string;
  roughLocation: string;
  meetupNote: string;
  urgency: Urgency;
}

export interface AgentTraceStep {
  label: string;
  tag?: string;
  status: "done" | "blocked";
}

interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  action?: "answer" | "draft" | "clarify" | "refuse";
  text: string;
  warnings?: string[];
  draft?: AssistantDraft;
  trace?: AgentTraceStep[];
  durationMs?: number;
}

interface LoopConversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: AssistantMessage[];
}

interface GoodTurnAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  userId?: string | null;
}

export const PENDING_AI_DRAFT_KEY = "goodturn_ai_pending_draft_v1";
export const AI_DRAFT_EVENT = "goodturn-ai-draft-handoff";

const STORAGE_PREFIX = "goodturn_loop_chats_v1_";
const MAX_THREADS = 20;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const ROTATING_PLACEHOLDERS = [
  "Ask what is open on your campus feed",
  "Check your active handoffs and deadlines",
  "Catch up on your recent chat messages",
  "Describe a favor to draft it safely",
  "Check how many daily posts you have left",
  "Ask how Safety PIN verification works",
];

function getStorageKey(userId?: string | null): string {
  const cleaned = userId?.trim();
  return `${STORAGE_PREFIX}${cleaned || "preview"}`;
}

function loadConversations(userId?: string | null): LoopConversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LoopConversation[]) : [];
  } catch {
    return [];
  }
}

function saveConversations(
  items: LoopConversation[],
  userId?: string | null
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getStorageKey(userId),
      JSON.stringify(items.slice(0, MAX_THREADS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function formatShortTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const diffMin = Math.floor((Date.now() - ms) / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  return new Date(ms).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function TraceTree({
  steps,
  durationMs,
}: {
  steps: AgentTraceStep[];
  durationMs?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  if (steps.length === 0) return null;
  const secs =
    typeof durationMs === "number" && durationMs > 0
      ? `${(durationMs / 1000).toFixed(1)}s`
      : null;

  return (
    <div className="mb-1.5">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-[11.5px] font-medium text-[#7D7873] transition-colors hover:text-[#0D0D0D] dark:text-[#9A938C] dark:hover:text-[#FCFBF9]"
      >
        <ChevronDown
          className={`h-3 w-3 transition-transform duration-150 ${
            expanded ? "rotate-0" : "-rotate-90"
          }`}
        />
        <span>
          {steps.length} {steps.length === 1 ? "step" : "steps"}
        </span>
        {secs && <span className="tabular-nums opacity-75">{secs}</span>}
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.ul
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="mt-1.5 ml-1.5 space-y-1.5 overflow-hidden border-l border-[#DDD8D0] pl-3 dark:border-[#2E2824]"
          >
            {steps.map((step, idx) => (
              <li
                key={`${step.label}-${idx}`}
                className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[#635E59] dark:text-[#A8A29C]"
              >
                {step.status === "blocked" ? (
                  <ShieldAlert className="h-3 w-3 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                ) : (
                  <ShieldCheck className="h-3 w-3 shrink-0 text-[#16A34A] dark:text-[#22C55E]" />
                )}
                <span>{step.label}</span>
                {step.tag && (
                  <span className="rounded-md bg-[#EFECE4] px-1.5 py-0.5 font-mono text-[10px] text-[#4B4743] dark:bg-[#24201C] dark:text-[#B8B1A9]">
                    {step.tag}
                  </span>
                )}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export function GoodTurnAssistantDrawer({
  open,
  onClose,
  userId,
}: GoodTurnAssistantDrawerProps) {
  const router = useRouter();
  const [conversations, setConversations] = useState<LoopConversation[]>(() =>
    loadConversations(userId)
  );
  const [activeId, setActiveId] = useState<string | null>(() => {
    const initial = loadConversations(userId);
    return initial[0]?.id ?? null;
  });
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);

  const prevUserIdRef = useRef<string | null | undefined>(userId);
  const seqRef = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Reload conversations if signed-in user changes
  useEffect(() => {
    if (prevUserIdRef.current === userId) return;
    prevUserIdRef.current = userId;
    const loaded = loadConversations(userId);
    const t = window.setTimeout(() => {
      setConversations(loaded);
      setActiveId(loaded[0]?.id ?? null);
    }, 0);
    return () => window.clearTimeout(t);
  }, [userId]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const messages = useMemo(
    () => activeConversation?.messages ?? [],
    [activeConversation]
  );

  const handleClose = useCallback(() => {
    setShowHistory(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sending) {
        if (showHistory) {
          setShowHistory(false);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, sending, showHistory, handleClose]);

  // Rotate general placeholder smoothly while drawer is open and input is empty
  useEffect(() => {
    if (!open || input.length > 0) return;
    const id = window.setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % ROTATING_PLACEHOLDERS.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [open, input]);

  useEffect(() => {
    if (open && !showHistory) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending, open, showHistory]);

  function startNewChat() {
    setActiveId(null);
    setShowHistory(false);
    setInput("");
    window.setTimeout(() => inputRef.current?.focus(), 40);
  }

  function deleteConversation(id: string) {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveConversations(next, userId);
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null);
      }
      return next;
    });
  }

  function clearAllConversations() {
    setConversations([]);
    setActiveId(null);
    saveConversations([], userId);
  }

  function commitMessage(
    targetConvId: string | null,
    titleSeed: string,
    msg: AssistantMessage
  ): string {
    const convId = targetConvId ?? `loop-${Date.now()}-${seqRef.current}`;
    const nowIso = new Date().toISOString();
    setConversations((prev) => {
      const idx = prev.findIndex((c) => c.id === convId);
      let next: LoopConversation[];
      if (idx === -1) {
        const created: LoopConversation = {
          id: convId,
          title:
            titleSeed.length > 42
              ? `${titleSeed.slice(0, 39).trim()}...`
              : titleSeed,
          updatedAt: nowIso,
          messages: [msg],
        };
        next = [created, ...prev].slice(0, MAX_THREADS);
      } else {
        const updated: LoopConversation = {
          ...prev[idx],
          updatedAt: nowIso,
          messages: [...prev[idx].messages, msg],
        };
        next = [updated, ...prev.filter((_, i) => i !== idx)];
      }
      saveConversations(next, userId);
      return next;
    });
    setActiveId(convId);
    return convId;
  }

  async function sendPrompt(rawText: string) {
    const prompt = rawText.trim();
    if (prompt.length < 3 || sending) return;

    seqRef.current += 1;
    const historySnapshot = messages
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 300) }));

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}-${seqRef.current}`,
      role: "user",
      text: prompt,
    };

    const convId = commitMessage(activeId, prompt, userMsg);
    setInput("");
    setShowHistory(false);
    setSending(true);

    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chat",
          prompt,
          history: historySnapshot,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        action?: "answer" | "draft" | "clarify" | "refuse";
        message?: string;
        error?: string;
        warnings?: string[];
        draft?: AssistantDraft;
        trace?: AgentTraceStep[];
        durationMs?: number;
      };

      seqRef.current += 1;
      if (!res.ok || !data.ok) {
        commitMessage(convId, prompt, {
          id: `a-${Date.now()}-${seqRef.current}`,
          role: "assistant",
          action: "refuse",
          text: data.error || "Could not process that request right now.",
        });
        return;
      }

      commitMessage(convId, prompt, {
        id: `a-${Date.now()}-${seqRef.current}`,
        role: "assistant",
        action: data.action ?? "answer",
        text:
          data.message ||
          "Here is what I found based on your current GoodTurn activity.",
        warnings: Array.isArray(data.warnings) ? data.warnings : undefined,
        draft: data.draft,
        trace: Array.isArray(data.trace) ? data.trace : undefined,
        durationMs:
          typeof data.durationMs === "number" ? data.durationMs : undefined,
      });
    } catch {
      seqRef.current += 1;
      commitMessage(convId, prompt, {
        id: `a-${Date.now()}-${seqRef.current}`,
        role: "assistant",
        action: "refuse",
        text: "Could not reach Loop right now. Please try again.",
      });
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

  const showLengthNudge = messages.length >= 12;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gt-loop-title"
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
            className="flex h-full w-full max-w-[430px] flex-col border-l border-[#E3DFD6] bg-[#FCFBF9] shadow-[-20px_0_60px_-20px_rgba(17,17,17,0.28)] dark:border-[#2A2420] dark:bg-[#141110]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#EAE6DD] bg-white px-4 py-3.5 dark:border-[#241F1C] dark:bg-[#171412]">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-white dark:bg-[#24201C] dark:text-[#FCFBF9]">
                  <LoopMark size={18} thinking={sending} />
                </span>
                <div className="min-w-0">
                  <h2
                    id="gt-loop-title"
                    className="truncate text-[14.5px] font-bold tracking-[-0.015em] text-[#0D0D0D] dark:text-[#FCFBF9]"
                  >
                    Loop
                  </h2>
                  <p className="truncate text-[11px] text-[#635E59] dark:text-[#A8A29C]">
                    Campus agent
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={startNewChat}
                  title="New chat"
                  aria-label="New chat"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#635E59] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:text-[#A8A29C] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                >
                  <SquarePen className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowHistory((prev) => !prev)}
                  title="Conversation history"
                  aria-label="Conversation history"
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
                    showHistory
                      ? "bg-[#EFECE4] text-[#111111] dark:bg-[#2A2420] dark:text-[#FCFBF9]"
                      : "text-[#635E59] hover:bg-[#F3F0E9] hover:text-[#111111] dark:text-[#A8A29C] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                  }`}
                >
                  <History className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleClose}
                  aria-label="Close Loop"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#635E59] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] disabled:opacity-50 dark:text-[#A8A29C] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            {showHistory ? (
              <div className="flex-1 overflow-y-auto px-4 py-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#7D7873] dark:text-[#9A938C]">
                    History ({conversations.length})
                  </p>
                  {conversations.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAllConversations}
                      className="cursor-pointer text-[12px] font-medium text-[#DC2626] hover:underline dark:text-[#F87171]"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {conversations.length === 0 ? (
                  <p className="pt-8 text-center text-[13px] text-[#7D7873] dark:text-[#9A938C]">
                    No saved conversations yet.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {conversations.map((conv) => {
                      const active = conv.id === activeId;
                      return (
                        <li
                          key={conv.id}
                          className={`group flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 transition-colors ${
                            active
                              ? "bg-[#EFECE4] dark:bg-[#24201C]"
                              : "bg-white hover:bg-[#F5F2EB] dark:bg-[#171412] dark:hover:bg-[#1E1A17]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveId(conv.id);
                              setShowHistory(false);
                            }}
                            className="min-w-0 flex-1 cursor-pointer text-left"
                          >
                            <p className="truncate text-[13px] font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
                              {conv.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#7D7873] dark:text-[#9A938C]">
                              {conv.messages.length} msgs ·{" "}
                              {formatShortTime(conv.updatedAt)}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteConversation(conv.id)}
                            aria-label={`Delete conversation ${conv.title}`}
                            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#FEE2E2] hover:text-[#DC2626] dark:hover:bg-[#3A1C1C] dark:hover:text-[#F87171]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-4 py-4">
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111111] text-white shadow-[0_12px_28px_-12px_rgba(17,17,17,0.35)] dark:bg-[#24201C] dark:text-[#FCFBF9]">
                      <LoopMark size={26} thinking />
                    </span>
                    <h3 className="mt-4 text-[18px] font-bold tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                      What can I help with?
                    </h3>
                    <p className="mt-1.5 max-w-[280px] text-[13px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                      Check your feed, handoffs, or chats — or describe a favor to draft it cleanly.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          m.role === "user" ? "items-end" : "items-start"
                        }`}
                      >
                        {m.role === "assistant" && m.trace && m.trace.length > 0 && (
                          <TraceTree steps={m.trace} durationMs={m.durationMs} />
                        )}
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
                                <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#7D7873]">
                                  Title
                                </span>
                                <p className="font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                                  {m.draft.title}
                                </p>
                              </div>
                              <div>
                                <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#7D7873]">
                                  Description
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
                                className="mt-1 flex h-9 w-full cursor-pointer items-center justify-center rounded-full bg-[#E5390D] text-[12.5px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
                              >
                                Review in Create
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    {sending && (
                      <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                        <LoopMark size={16} thinking />
                        <span>Checking rules & campus activity</span>
                      </div>
                    )}

                    {showLengthNudge && !sending && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE6DD] bg-[#FAF9F5] px-3 py-2 text-[11.5px] text-[#635E59] dark:border-[#241F1C] dark:bg-[#171412] dark:text-[#A8A29C]">
                        <span>Long thread — start fresh to save quota.</span>
                        <button
                          type="button"
                          onClick={startNewChat}
                          className="shrink-0 cursor-pointer font-semibold text-[#E5390D] hover:underline"
                        >
                          New chat
                        </button>
                      </div>
                    )}
                    <div ref={endRef} />
                  </div>
                )}
              </div>
            )}

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendPrompt(input);
              }}
              className="border-t border-[#EAE6DD] bg-white p-3.5 dark:border-[#241F1C] dark:bg-[#171412]"
            >
              <div className="relative flex items-end gap-2 rounded-2xl border border-[#DDD8D0] bg-[#FCFBF9] p-2 focus-within:border-[#BFB8AC] dark:border-[#3A322D] dark:bg-[#110F0E]">
                <div className="relative flex-1">
                  {input.length === 0 && (
                    <div className="pointer-events-none absolute inset-y-0 left-2 right-2 flex items-center overflow-hidden">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={placeholderIdx}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.24, ease: EASE_OUT }}
                          className="truncate text-[13.5px] text-[#8E8881]"
                        >
                          {ROTATING_PLACEHOLDERS[placeholderIdx]}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                  )}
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
                    aria-label="Message Loop"
                    className="max-h-24 min-h-[36px] w-full resize-none border-0 bg-transparent px-2 py-1.5 text-[13.5px] text-[#0D0D0D] focus:outline-none dark:text-[#FCFBF9]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sending || input.trim().length < 3}
                  aria-label="Send message"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#111111] text-[#D8FF3E] transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#D8FF3E] dark:text-[#111111]"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 text-center text-[10.5px] text-[#8E8881]">
                Read-only · Drafts never post automatically
              </p>
            </form>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
