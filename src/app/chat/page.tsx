"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import * as Popover from "@radix-ui/react-popover";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCheck,
  ChevronDown,
  Lock,
  Mic,
  Pause,
  Play,
  Square,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  ChatMessage,
  DEFAULT_CHAT_MESSAGES,
  DEFAULT_PREVIEW_REQUESTS,
  formatClockTime,
  formatRelativeTime,
  getInitials,
  loadChatMessages,
  loadPreviewRequests,
  PreviewRequestItem,
  saveChatMessages,
  subscribePreviewRequests,
} from "@/lib/preview-store";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

function EmptyChatArtwork() {
  return (
    <svg
      width="96"
      height="78"
      viewBox="0 0 96 78"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="mx-auto select-none text-[#09090B] dark:text-zinc-200"
    >
      <path
        d="M36 16H74C78.4 16 82 19.6 82 24V40C82 44.4 78.4 48 74 48H68L70 57L59 48H36C31.6 48 28 44.4 28 40V24C28 19.6 31.6 16 36 16Z"
        className="fill-zinc-100 stroke-zinc-300 dark:fill-zinc-900 dark:stroke-zinc-700"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M22 26H58C62.4 26 66 29.6 66 34V49C66 53.4 62.4 57 58 57H31L20 66L22 57H22C17.6 57 14 53.4 14 49V34C14 29.6 17.6 26 22 26Z"
        className="fill-white dark:fill-[#09090B]"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="31" cy="41.5" r="2.2" fill="currentColor" />
      <circle cx="40" cy="41.5" r="2.2" fill="currentColor" opacity="0.55" />
      <circle cx="49" cy="41.5" r="2.2" fill="currentColor" opacity="0.3" />
    </svg>
  );
}

const WAVE_BARS = [35, 65, 90, 50, 80, 45, 100, 60, 75, 40, 85, 55, 70, 35, 60, 45];

function VoiceNoteBubble({
  message,
  isMine,
}: {
  message: ChatMessage;
  isMine: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const duration = message.audioDurationSec ?? 6;

  useEffect(() => {
    if (!playing || message.audioUrl) return;
    const stepMs = 100;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + stepMs / (duration * 1000);
        if (next >= 1) {
          setPlaying(false);
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [duration, message.audioUrl, playing]);

  function togglePlay() {
    if (message.audioUrl) {
      if (!audioRef.current) {
        const audio = new Audio(message.audioUrl);
        audio.onended = () => {
          setPlaying(false);
          setProgress(0);
        };
        audio.ontimeupdate = () => {
          if (audio.duration) setProgress(audio.currentTime / audio.duration);
        };
        audioRef.current = audio;
      }
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        void audioRef.current.play();
        setPlaying(true);
      }
      return;
    }

    setPlaying((p) => !p);
  }

  const mm = Math.floor(duration / 60);
  const ss = String(duration % 60).padStart(2, "0");

  return (
    <div className="flex items-center gap-3 min-w-[200px]">
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 cursor-pointer ${
          isMine
            ? "bg-white text-[#09090B] dark:bg-[#09090B] dark:text-white"
            : "bg-[#09090B] text-white dark:bg-white dark:text-[#09090B]"
        }`}
      >
        {playing ? (
          <Pause className="h-3.5 w-3.5 fill-current" />
        ) : (
          <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
        )}
      </button>

      <div className="flex h-6 flex-1 items-center gap-[3px]">
        {WAVE_BARS.map((height, idx) => {
          const active = idx / WAVE_BARS.length <= progress;
          return (
            <span
              key={idx}
              style={{ height: `${Math.max(22, height * 0.22)}px` }}
              className={`w-[3px] rounded-full transition-colors ${
                isMine
                  ? active
                    ? "bg-white dark:bg-[#09090B]"
                    : "bg-white/35 dark:bg-[#09090B]/30"
                  : active
                    ? "bg-[#09090B] dark:bg-white"
                    : "bg-zinc-300 dark:bg-zinc-600"
              }`}
            />
          );
        })}
      </div>

      <span
        className={`shrink-0 text-[11px] font-medium tabular-nums ${
          isMine
            ? "text-zinc-300 dark:text-zinc-600"
            : "text-zinc-500 dark:text-zinc-400"
        }`}
      >
        {mm}:{ss}
      </span>
    </div>
  );
}

export default function ChatPage() {
  const [requests, setRequests] = useState<PreviewRequestItem[]>(
    DEFAULT_PREVIEW_REQUESTS
  );
  const [messages, setMessages] = useState<ChatMessage[]>(DEFAULT_CHAT_MESSAGES);
  const [tab, setTab] = useState<"active" | "closed">("active");
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(
    null
  );
  const [viewingClosedDetail, setViewingClosedDetail] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);

  // Composer state
  const [draft, setDraft] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  // Load synced data + read ?request=<id> deep-link
  useEffect(() => {
    const loadedRequests = loadPreviewRequests();
    setRequests(loadedRequests);
    setMessages(loadChatMessages());
    setNowMs(Date.now());

    const params = new URLSearchParams(window.location.search);
    const reqParam = params.get("request");
    if (reqParam) {
      const targetId = Number(reqParam);
      const target = loadedRequests.find((r) => r.id === targetId);
      if (target) {
        setSelectedRequestId(target.id);
        setDraft("");
        if (target.status === "completed") {
          setTab("closed");
          setViewingClosedDetail(true);
        } else {
          setTab("active");
          setViewingClosedDetail(false);
        }
      }
    }

    return subscribePreviewRequests(() => {
      setRequests(loadPreviewRequests());
      setMessages(loadChatMessages());
    });
  }, []);

  const threads = useMemo(
    () =>
      requests.filter(
        (r) => r.status === "claimed" || r.status === "completed"
      ),
    [requests]
  );

  const filteredThreads = useMemo(
    () =>
      threads
        .filter((r) =>
          tab === "active" ? r.status === "claimed" : r.status === "completed"
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [threads, tab]
  );

  const activeThread = useMemo(() => {
    if (selectedRequestId) {
      const found = filteredThreads.find((t) => t.id === selectedRequestId);
      if (found) return found;
    }
    return tab === "active" ? (filteredThreads[0] ?? null) : null;
  }, [filteredThreads, selectedRequestId, tab]);

  const threadMessages = useMemo(() => {
    if (!activeThread) return [];
    return messages.filter((m) => m.requestId === activeThread.id);
  }, [activeThread, messages]);

  // Reset unsent draft & stop recording whenever switching threads
  useEffect(() => {
    setDraft("");
    const rec = recorderRef.current;
    if (rec) {
      rec.stream.getTracks().forEach((t) => t.stop());
      rec.stop();
      recorderRef.current = null;
    }
    setRecording(false);
    setRecordSeconds(0);
  }, [activeThread?.id, tab]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadMessages.length, activeThread?.id]);

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  const isClosed = activeThread?.status === "completed";
  const partnerName = activeThread
    ? activeThread.isOwn
      ? activeThread.claimedBy || "Classmate"
      : activeThread.requesterName
    : "";

  function sendTextMessage(e?: React.FormEvent) {
    e?.preventDefault();
    if (!activeThread || isClosed) return;
    const text = draft.trim();
    if (!text) return;

    const msgId = `m-${Date.now()}`;
    const newMsg: ChatMessage = {
      id: msgId,
      requestId: activeThread.id,
      sender: "me",
      kind: "text",
      text,
      sentAt: new Date().toISOString(),
      delivery: "sent",
    };

    const next = [...messages, newMsg];
    setMessages(next);
    saveChatMessages(next);
    setDraft("");

    window.setTimeout(() => {
      const latest = loadChatMessages().map((m) =>
        m.id === msgId ? { ...m, delivery: "delivered" as const } : m
      );
      saveChatMessages(latest);
    }, 650);
  }

  async function startRecording() {
    if (!activeThread || isClosed) return;
    setRecordSeconds(0);
    chunksRef.current = [];
    setRecording(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.start();
      recorderRef.current = recorder;
    } catch {
      recorderRef.current = null;
    }
  }

  function cancelRecording() {
    const rec = recorderRef.current;
    if (rec) {
      rec.stream.getTracks().forEach((t) => t.stop());
      rec.stop();
      recorderRef.current = null;
    }
    setRecording(false);
    setRecordSeconds(0);
  }

  function stopAndSendRecording() {
    if (!activeThread) return;
    const duration = Math.max(1, recordSeconds);
    const rec = recorderRef.current;

    const finalize = (audioUrl?: string) => {
      const msgId = `m-${Date.now()}`;
      const newMsg: ChatMessage = {
        id: msgId,
        requestId: activeThread.id,
        sender: "me",
        kind: "audio",
        audioDurationSec: duration,
        audioUrl,
        sentAt: new Date().toISOString(),
        delivery: "delivered",
      };
      const next = [...loadChatMessages(), newMsg];
      saveChatMessages(next);
      setRecording(false);
      setRecordSeconds(0);
      toast.success("Voice note sent.");
    };

    if (rec) {
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = blob.size > 0 ? URL.createObjectURL(blob) : undefined;
        rec.stream.getTracks().forEach((t) => t.stop());
        recorderRef.current = null;
        finalize(url);
      };
      rec.stop();
    } else {
      finalize(undefined);
    }
  }

  return (
    <AppShell borderless>
      <div className="flex h-[calc(100vh-3.5rem)] w-full flex-col px-4 py-6 sm:px-8 md:px-12 lg:px-16">
        <div className="mx-auto flex h-full w-full max-w-[780px] flex-col">
          {/* Segmented Active | Closed toggle */}
          <div className="flex flex-col items-center gap-3 pb-4">
            <div className="inline-flex items-center rounded-xl bg-zinc-100/90 p-1 dark:bg-zinc-900">
              {(["active", "closed"] as const).map((key) => {
                const active = tab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setTab(key);
                      setSelectedRequestId(null);
                      setViewingClosedDetail(false);
                      setDraft("");
                    }}
                    className={`relative rounded-lg px-4 py-1 text-[12.5px] font-medium capitalize transition-colors cursor-pointer ${
                      active
                        ? "text-[#09090B] dark:text-white"
                        : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="chat-tab-pill"
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(9,9,11,0.08)] dark:bg-zinc-800"
                      />
                    )}
                    <span className="relative z-10">{key}</span>
                  </button>
                );
              })}
            </div>

            {/* Active tab thread switcher */}
            {tab === "active" && activeThread && (
              <Popover.Root open={switcherOpen} onOpenChange={setSwitcherOpen}>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-zinc-200/90 bg-white px-3.5 py-1.5 shadow-[0_2px_10px_-4px_rgba(9,9,11,0.08)] transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:bg-zinc-900 cursor-pointer"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[10px] font-semibold text-white dark:bg-zinc-100 dark:text-[#09090B]">
                      {getInitials(partnerName)}
                    </span>
                    <span className="truncate text-[13px] font-medium text-[#09090B] dark:text-zinc-100">
                      {partnerName}
                    </span>
                    <span className="text-zinc-300 dark:text-zinc-700">·</span>
                    <span className="max-w-[200px] truncate text-[12.5px] text-zinc-500 dark:text-zinc-400">
                      {activeThread.title}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  </button>
                </Popover.Trigger>

                <Popover.Portal>
                  <Popover.Content
                    align="center"
                    sideOffset={8}
                    className="gt-popover-content z-50 w-[340px] rounded-2xl border border-zinc-200/90 bg-white p-1.5 shadow-[0_18px_48px_-14px_rgba(9,9,11,0.22)] dark:border-zinc-800 dark:bg-[#111113]"
                  >
                    {filteredThreads.map((t) => {
                      const pName = t.isOwn
                        ? t.claimedBy || "Classmate"
                        : t.requesterName;
                      const active = t.id === activeThread.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedRequestId(t.id);
                            setDraft("");
                            setSwitcherOpen(false);
                          }}
                          className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? "bg-zinc-100 dark:bg-zinc-800"
                              : "hover:bg-zinc-50 dark:hover:bg-zinc-900"
                          }`}
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-[11px] font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                            {getInitials(pName)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold text-[#09090B] dark:text-white">
                              {pName}
                            </p>
                            <p className="truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                              {t.title}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            )}

            {/* Closed detail back button */}
            {tab === "closed" && viewingClosedDetail && activeThread && (
              <div className="flex w-full items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setViewingClosedDetail(false);
                    setSelectedRequestId(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-500 transition-colors hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to closed chats</span>
                </button>
                <span className="truncate max-w-[260px] text-[12.5px] font-medium text-zinc-400">
                  {partnerName} · {activeThread.title}
                </span>
              </div>
            )}
          </div>

          {/* CLOSED TAB: Clean List View */}
          {tab === "closed" && !viewingClosedDetail ? (
            filteredThreads.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <EmptyChatArtwork />
                <h2 className="mt-5 text-[18px] font-semibold tracking-[-0.02em] text-[#09090B] dark:text-white">
                  No closed chats yet
                </h2>
                <p className="mt-1.5 max-w-[300px] text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Completed handoffs appear here as read-only reference records.
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto pt-2">
                <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
                  {filteredThreads.map((t) => {
                    const pName = t.isOwn
                      ? t.claimedBy || "Classmate"
                      : t.requesterName;
                    const tMsgs = messages.filter((m) => m.requestId === t.id);
                    const lastMsg = tMsgs[tMsgs.length - 1];

                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedRequestId(t.id);
                          setViewingClosedDetail(true);
                        }}
                        className="flex w-full items-center justify-between gap-4 rounded-2xl px-3 py-4 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60 cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-[12px] font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                            {getInitials(pName)}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-[14.5px] font-semibold text-[#09090B] dark:text-zinc-100">
                                {pName}
                              </p>
                              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-zinc-400">
                                <Lock className="h-3 w-3" />
                                Closed
                              </span>
                            </div>
                            <p className="truncate text-[13px] font-medium text-zinc-600 dark:text-zinc-400">
                              {t.title}
                            </p>
                            {lastMsg && (
                              <p className="mt-0.5 truncate text-[12px] text-zinc-400 dark:text-zinc-500">
                                {lastMsg.kind === "audio"
                                  ? `Voice note (0:${String(lastMsg.audioDurationSec ?? 0).padStart(2, "0")})`
                                  : lastMsg.text}
                              </p>
                            )}
                          </div>
                        </div>

                        <span className="shrink-0 text-[12px] text-zinc-400 tabular-nums">
                          {formatRelativeTime(
                            lastMsg?.sentAt ?? t.createdAt,
                            nowMs
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          ) : !activeThread ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <EmptyChatArtwork />
              <h2 className="mt-5 text-[18px] font-semibold tracking-[-0.02em] text-[#09090B] dark:text-white">
                No active handoff chats
              </h2>
              <p className="mt-1.5 max-w-[300px] text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Claim a request or wait for a classmate to claim yours to open a
                temporary chat.
              </p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-1 py-4 space-y-3">
                {threadMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <EmptyChatArtwork />
                    <p className="mt-4 text-[14px] font-medium text-zinc-700 dark:text-zinc-300">
                      Say hi to {partnerName}
                    </p>
                    <p className="mt-1 text-[12.5px] text-zinc-400">
                      This chat stays open only until your handoff PIN is
                      verified.
                    </p>
                  </div>
                ) : (
                  threadMessages.map((msg) => {
                    const isMine = msg.sender === "me";
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className={`flex flex-col ${
                          isMine ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                            isMine
                              ? "rounded-br-md bg-[#09090B] text-white dark:bg-zinc-100 dark:text-[#09090B]"
                              : "rounded-bl-md bg-zinc-100 text-[#09090B] dark:bg-zinc-900 dark:text-zinc-100"
                          }`}
                        >
                          {msg.kind === "audio" ? (
                            <VoiceNoteBubble message={msg} isMine={isMine} />
                          ) : (
                            <p className="break-words [overflow-wrap:anywhere]">
                              {msg.text}
                            </p>
                          )}
                        </div>

                        <div className="mt-1 flex items-center gap-1 px-1 text-[11px] text-zinc-400 tabular-nums">
                          <span>{formatClockTime(msg.sentAt)}</span>
                          {isMine && (
                            <span
                              aria-label={msg.delivery}
                              title={msg.delivery}
                              className="inline-flex items-center"
                            >
                              {msg.delivery === "sent" ? (
                                <Check className="h-3 w-3 text-zinc-400" />
                              ) : (
                                <CheckCheck
                                  className={`h-3 w-3 ${
                                    msg.delivery === "read"
                                      ? "text-emerald-500"
                                      : "text-zinc-400"
                                  }`}
                                />
                              )}
                            </span>
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
                <div ref={scrollEndRef} />
              </div>

              <div className="pt-3 pb-2">
                {isClosed ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50 px-4 py-3.5 text-[13px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span>
                      Handoff completed — this chat is closed and read-only.
                    </span>
                  </div>
                ) : (
                  <form
                    onSubmit={sendTextMessage}
                    className="rounded-2xl border border-zinc-200/90 bg-zinc-50/80 p-2.5 transition-colors focus-within:border-[#09090B] focus-within:bg-white dark:border-zinc-800 dark:bg-zinc-900/70 dark:focus-within:border-zinc-600 dark:focus-within:bg-zinc-900"
                  >
                    <AnimatePresence mode="wait">
                      {recording ? (
                        <motion.div
                          key="recording"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex h-11 items-center justify-between gap-3 px-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
                            <span className="text-[13.5px] font-medium text-[#09090B] dark:text-white tabular-nums">
                              Recording 0:
                              {String(recordSeconds).padStart(2, "0")}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={cancelRecording}
                              aria-label="Cancel voice note"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-200/80 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={stopAndSendRecording}
                              aria-label="Send voice note"
                              className="flex h-8 items-center gap-1.5 rounded-full bg-[#09090B] px-3 text-[12px] font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-[#09090B] cursor-pointer"
                            >
                              <Square className="h-3 w-3 fill-current" />
                              <span>Send</span>
                            </button>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="typing"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex items-end gap-2"
                        >
                          <textarea
                            rows={1}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                sendTextMessage();
                              }
                            }}
                            placeholder={`Message ${partnerName}…`}
                            className="max-h-28 flex-1 resize-none bg-transparent px-2 py-2 text-[14px] text-[#09090B] placeholder:text-zinc-400 focus:outline-none dark:text-white"
                          />

                          <div className="flex items-center gap-1.5 pb-0.5">
                            <button
                              type="button"
                              onClick={startRecording}
                              aria-label="Record voice note"
                              title="Voice note"
                              className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-zinc-200/75 hover:text-[#09090B] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                            >
                              <Mic className="h-[18px] w-[18px]" strokeWidth={1.9} />
                            </button>

                            <button
                              type="submit"
                              disabled={!draft.trim()}
                              aria-label="Send message"
                              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#09090B] text-white transition-[background-color,opacity,transform] duration-150 hover:bg-zinc-800 active:scale-95 disabled:opacity-30 dark:bg-white dark:text-[#09090B] cursor-pointer"
                            >
                              <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.2} />
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
