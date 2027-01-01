"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import * as Popover from "@radix-ui/react-popover";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowUp,
  Ban,
  Check,
  CheckCheck,
  ChevronDown,
  Copy,
  Flag,
  Lock,
  Mic,
  Pause,
  Pencil,
  Play,
  Reply,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyChatsArtwork } from "@/components/EmptyStateArtwork";
import { ReportRequestModal } from "@/components/ReportRequestModal";
import { ChatSkeleton } from "@/components/Skeletons";
import { getBackendClient } from "@/lib/backend";
import { getFriendlyErrorMessage } from "@/lib/errors";
import { getPeerProfileHref } from "@/lib/peer-profiles";
import {
  ChatMessage,
  formatClockTime,
  formatRelativeTime,
  getInitials,
  hasLiveBackend,
  loadChatMessages,
  loadPreviewRequests,
  markThreadChatSeen,
  PreviewRequestItem,
  saveChatMessages,
  subscribePreviewRequests,
} from "@/lib/preview-store";

interface ChatDbRequestRow {
  id: number;
  requester_id: string;
  helper_id: string | null;
  title: string;
  description: string;
  rough_location: string;
  urgency: "urgent" | "today" | "flexible";
  status: "open" | "claimed" | "completed" | "cancelled";
  created_at: string;
  expires_at: string;
  profiles?: { full_name?: string } | { full_name?: string }[] | null;
  helper?: { full_name?: string } | { full_name?: string }[] | null;
}

interface ChatDbMessageRow {
  id: string;
  request_id: number;
  sender_id: string | null;
  body: string;
  reply_to_id: string | null;
  created_at: string;
  edited_at: string | null;
  read_at?: string | null;
  audio_data?: string | null;
  audio_mime?: string | null;
  audio_duration_sec?: number | null;
}

function formatPeerPresence(lastSeenIso: string | null): {
  online: boolean;
  label: string;
} | null {
  if (!lastSeenIso) return null;
  const ms = Date.parse(lastSeenIso);
  if (!Number.isFinite(ms)) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 120) {
    return { online: true, label: "Online" };
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return { online: false, label: `Active ${diffMin}m ago` };
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return { online: false, label: `Active ${diffHours}h ago` };
  }
  return null;
}

const MAX_VOICE_SECONDS = 60;
const MAX_VOICE_BYTES = 330 * 1024;
const ALLOWED_AUDIO_MIMES = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/mpeg",
] as const;

type AllowedAudioMime = (typeof ALLOWED_AUDIO_MIMES)[number];

function normalizeAudioMime(raw?: string | null): AllowedAudioMime {
  const base = (raw ?? "").split(";")[0].trim().toLowerCase();
  if ((ALLOWED_AUDIO_MIMES as readonly string[]).includes(base)) {
    return base as AllowedAudioMime;
  }
  return "audio/webm";
}

function pickSupportedRecorderMime(): {
  recorderMime?: string;
  canonicalMime: AllowedAudioMime;
} {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
    return { canonicalMime: "audio/webm" };
  }
  const candidates: { recorderMime: string; canonicalMime: AllowedAudioMime }[] = [
    { recorderMime: "audio/webm;codecs=opus", canonicalMime: "audio/webm" },
    { recorderMime: "audio/webm", canonicalMime: "audio/webm" },
    { recorderMime: "audio/ogg;codecs=opus", canonicalMime: "audio/ogg" },
    { recorderMime: "audio/mp4", canonicalMime: "audio/mp4" },
  ];
  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate.recorderMime)) {
      return candidate;
    }
  }
  return { canonicalMime: "audio/webm" };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read audio data."));
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        reject(new Error("Invalid audio encoding."));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.readAsDataURL(blob);
  });
}

function base64ToAudioBlobUrl(base64: string, mime: string): string | undefined {
  try {
    const binary = window.atob(base64.replace(/\s+/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    return URL.createObjectURL(blob);
  } catch {
    return undefined;
  }
}

function readJoinedName(
  joined: { full_name?: string } | { full_name?: string }[] | null | undefined,
  fallback: string
): string {
  if (!joined) return fallback;
  if (Array.isArray(joined)) return joined[0]?.full_name?.trim() || fallback;
  return joined.full_name?.trim() || fallback;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const DEFAULT_WAVE_BARS = [
  18, 32, 58, 42, 76, 62, 92, 48, 34, 70, 88, 52, 28, 64, 96, 74,
  40, 26, 60, 82, 54, 36, 72, 90, 46, 30, 56, 40,
];
const WAVE_BAR_COUNT = 28;
const waveformCache = new Map<string, number[]>();
const DELETE_WINDOW_MS = 15 * 60 * 1000;

function canDeleteMessage(msg: ChatMessage): boolean {
  if (msg.sender !== "me") return false;
  const sentMs = new Date(msg.sentAt).getTime();
  if (!Number.isFinite(sentMs)) return false;
  return Date.now() - sentMs <= DELETE_WINDOW_MS;
}

async function decodeWaveformPeaks(url: string, barCount = WAVE_BAR_COUNT): Promise<number[]> {
  const cached = waveformCache.get(url);
  if (cached) return cached;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return DEFAULT_WAVE_BARS;
    const res = await fetch(url);
    const buf = await res.arrayBuffer();
    const ctx = new AudioCtx();
    try {
      const audioBuffer = await ctx.decodeAudioData(buf);
      const rawData = audioBuffer.getChannelData(0);
      const blockSize = Math.max(1, Math.floor(rawData.length / barCount));
      const peaks: number[] = [];
      for (let i = 0; i < barCount; i++) {
        const start = i * blockSize;
        const end = Math.min(rawData.length, start + blockSize);
        let max = 0;
        for (let j = start; j < end; j++) {
          const v = Math.abs(rawData[j] ?? 0);
          if (v > max) max = v;
        }
        peaks.push(max);
      }
      const maxPeak = Math.max(0.01, ...peaks);
      const normalized = peaks.map((p) =>
        Math.round(Math.max(14, Math.min(100, (p / maxPeak) * 100)))
      );
      waveformCache.set(url, normalized);
      return normalized;
    } finally {
      void ctx.close().catch(() => undefined);
    }
  } catch {
    return DEFAULT_WAVE_BARS;
  }
}

function WaveformBars({
  bars,
  progress,
  variant,
}: {
  bars: number[];
  progress: number;
  variant: "mine" | "them" | "preview";
}) {
  return (
    <div className="flex h-7 flex-1 items-center gap-[2.5px]">
      {bars.map((level, idx) => {
        const active = idx / bars.length <= progress;
        const heightPx = Math.max(4, Math.min(26, Math.round((level / 100) * 26)));
        const colorClass =
          variant === "mine"
            ? active
              ? "bg-[#D8FF3E] dark:bg-[#111111]"
              : "bg-white/32 dark:bg-[#111111]/25"
            : variant === "preview"
              ? active
                ? "bg-[#E5390D]"
                : "bg-[#D6D1C6] dark:bg-[#3A332E]"
              : active
                ? "bg-[#E5390D]"
                : "bg-[#DDD8CE] dark:bg-[#3A332E]";
        return (
          <span
            key={idx}
            style={{ height: `${heightPx}px` }}
            className={`w-[2.5px] shrink-0 rounded-full transition-colors duration-100 ${colorClass}`}
          />
        );
      })}
    </div>
  );
}

function VoiceNoteBubble({
  message,
  isMine,
}: {
  message: ChatMessage;
  isMine: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [bars, setBars] = useState<number[]>(() =>
    message.audioUrl ? waveformCache.get(message.audioUrl) ?? DEFAULT_WAVE_BARS : DEFAULT_WAVE_BARS
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const duration = message.audioDurationSec ?? 6;

  useEffect(() => {
    if (!message.audioUrl) return;
    let active = true;
    void decodeWaveformPeaks(message.audioUrl).then((peaks) => {
      if (active) setBars(peaks);
    });
    return () => {
      active = false;
    };
  }, [message.audioUrl]);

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

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current = null;
      }
    };
  }, []);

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
        audioRef.current.play().catch(() => {
          setPlaying(false);
        });
        setPlaying(true);
      }
      return;
    }

    setPlaying((p) => !p);
  }

  const mm = Math.floor(duration / 60);
  const ss = String(duration % 60).padStart(2, "0");

  return (
    <div className="flex min-w-[210px] items-center gap-3">
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 ${
          isMine
            ? "bg-[#D8FF3E] text-[#111111] dark:bg-[#111111] dark:text-[#D8FF3E]"
            : "bg-[#E5390D] text-white"
        }`}
      >
        {playing ? (
          <Pause className="h-3.5 w-3.5 fill-current" />
        ) : (
          <Play className="h-3.5 w-3.5 translate-x-[0.5px] fill-current" />
        )}
      </button>

      <WaveformBars bars={bars} progress={progress} variant={isMine ? "mine" : "them"} />

      <span
        className={`shrink-0 text-[11px] font-medium tabular-nums ${
          isMine
            ? "text-white/70 dark:text-[#111111]/70"
            : "text-[#7A736B] dark:text-[#A8A29C]"
        }`}
      >
        {mm}:{ss}
      </span>
    </div>
  );
}

export default function ChatPage() {
  const [requests, setRequests] = useState<PreviewRequestItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingMessages, setPendingMessages] = useState<ChatMessage[]>([]);
  const flushingQueueRef = useRef(false);
  const [tab, setTab] = useState<"active" | "closed">("active");
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(
    null
  );
  const [viewingClosedDetail, setViewingClosedDetail] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    id: number;
    title: string;
  } | null>(null);
  const [nowMs] = useState<number | undefined>(() =>
    typeof window !== "undefined" ? Date.now() : undefined
  );

  // Composer state
  const [draft, setDraft] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [liveLevels, setLiveLevels] = useState<number[]>(() =>
    Array.from({ length: 20 }, () => 18)
  );
  const [pendingVoice, setPendingVoice] = useState<{
    blob: Blob;
    url: string;
    mime: AllowedAudioMime;
    durationSec: number;
    bars: number[];
  } | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewProgress, setPreviewProgress] = useState(0);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [sending, setSending] = useState(false);
  const [sendingAudio, setSendingAudio] = useState(false);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [blockingPartner, setBlockingPartner] = useState(false);
  const [partnerPresence, setPartnerPresence] = useState<{
    peerId: string;
    lastSeen: string | null;
  } | null>(null);
  const [docVisible, setDocVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState === "visible"
  );

  useEffect(() => {
    const onVisibility = () => {
      setDocVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
  const [liveUserId, setLiveUserId] = useState<string | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const hydrating = loadingLive;
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderMimeRef = useRef<AllowedAudioMime>("audio/webm");
  const meterStopRef = useRef<(() => void) | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const blobUrlsRef = useRef<Set<string>>(new Set());
  const audioUrlCacheRef = useRef<Map<string, string>>(new Map());
  const scrollEndRef = useRef<HTMLDivElement>(null);

  // WhatsApp-style Reply and Edit states
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const editingMessageRef = useRef<ChatMessage | null>(null);
  useEffect(() => {
    editingMessageRef.current = editingMessage;
  }, [editingMessage]);
  const [contextMenu, setContextMenu] = useState<{
    message: ChatMessage;
    x: number;
    y: number;
  } | null>(null);
  const touchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const touchStartPos = useRef<{ x: number; y: number } | null>(null);

  const loadLiveThreads = useCallback(async (userId: string) => {
    const backend = getBackendClient();
    const { data, error } = await backend
      .from("requests")
      .select(
        "id, requester_id, helper_id, title, description, rough_location, urgency, status, created_at, expires_at, profiles!requests_requester_id_fkey(full_name), helper:profiles!requests_helper_id_fkey(full_name)"
      )
      .or(`requester_id.eq.${userId},helper_id.eq.${userId}`)
      .in("status", ["claimed", "completed"])
      .order("created_at", { ascending: false });

    if (error || !data) {
      if (error) {
        toast.error("Could not load conversations. Please refresh.");
      }
      return [];
    }

    const [{ data: myReports }, { data: hiddenPeers }] = await Promise.all([
      backend
        .from("reports")
        .select("request_id")
        .eq("reporter_id", userId),
      backend.rpc("get_hidden_user_ids"),
    ]);

    const reportedIds = new Set<number>(
      ((myReports as { request_id: number }[] | null) ?? []).map(
        (row) => row.request_id
      )
    );
    const hiddenUserIds = new Set<string>(
      ((hiddenPeers as { user_id: string }[] | null) ?? []).map(
        (row) => row.user_id
      )
    );

    const mapped: PreviewRequestItem[] = (data as ChatDbRequestRow[])
      .filter((r) => !reportedIds.has(r.id))
      .filter((r) => {
        const peerId = r.requester_id === userId ? r.helper_id : r.requester_id;
        return !peerId || !hiddenUserIds.has(peerId);
      })
      .map(
      (r) => {
        const requesterName = readJoinedName(r.profiles, "Classmate");
        const status = r.status === "completed" ? "completed" : "claimed";
        return {
          id: r.id,
          title: r.title,
          descriptionHtml: r.description,
          roughLocation: r.rough_location,
          meetupNote: "",
          urgency: r.urgency,
          status,
          requesterName,
          initials: getInitials(requesterName),
          avatarTone:
            r.urgency === "urgent"
              ? "bg-rose-600 text-white"
              : r.urgency === "today"
                ? "bg-amber-600 text-white"
                : "bg-zinc-900 text-white",
          actionVerb: status === "completed" ? "completed a handoff for" : "claimed",
          isOwn: r.requester_id === userId,
          requesterId: r.requester_id,
          helperId: r.helper_id ?? undefined,
          claimedBy:
            r.helper_id === userId
              ? "You"
              : r.helper_id
                ? readJoinedName(r.helper, "Classmate")
                : null,
          pinCode: "",
          createdAt: r.created_at,
          expiresAt: r.expires_at,
        };
      }
    );
    setRequests(mapped);
    setSelectedRequestId((prev) => {
      if (prev !== null) return prev;
      const firstActive = mapped.find((r) => r.status === "claimed");
      return firstActive ? firstActive.id : null;
    });
    return mapped;
  }, []);

  const loadLiveMessages = useCallback(async (userId: string, requestId: number) => {
    const backend = getBackendClient();
    const { data, error } = await backend
      .from("messages")
      .select(
        "id, request_id, sender_id, body, reply_to_id, created_at, edited_at, read_at, audio_data, audio_mime, audio_duration_sec"
      )
      .eq("request_id", requestId)
      .order("created_at", { ascending: true });

    if (error || !data) {
      if (error) {
        toast.error("Could not load messages. Please refresh.");
      }
      return;
    }
    const rows = data as ChatDbMessageRow[];
    const byId = new Map<string, ChatDbMessageRow>();
    for (const row of rows) byId.set(row.id, row);

    const mapped: ChatMessage[] = rows.map((row) => {
      const sender: "me" | "them" = row.sender_id === userId ? "me" : "them";
      const replyRow = row.reply_to_id ? byId.get(row.reply_to_id) : undefined;
      const isAudio = Boolean(row.audio_data && row.audio_duration_sec);
      let audioUrl: string | undefined;
      if (isAudio && row.audio_data) {
        const cached = audioUrlCacheRef.current.get(row.id);
        if (cached) {
          audioUrl = cached;
        } else {
          const created = base64ToAudioBlobUrl(
            row.audio_data,
            normalizeAudioMime(row.audio_mime)
          );
          if (created) {
            audioUrlCacheRef.current.set(row.id, created);
            blobUrlsRef.current.add(created);
            audioUrl = created;
          }
        }
      }
      return {
        id: row.id,
        requestId: row.request_id,
        sender,
        kind: isAudio ? "audio" : "text",
        text: isAudio ? undefined : row.body,
        audioUrl,
        audioDurationSec: isAudio ? row.audio_duration_sec ?? 1 : undefined,
        sentAt: row.created_at,
        delivery: row.read_at ? "read" : "delivered",
        editedAt: row.edited_at ?? undefined,
        replyTo: replyRow
          ? {
              id: replyRow.id,
              sender: replyRow.sender_id === userId ? "me" : "them",
              text: replyRow.audio_data
                ? `Voice note (0:${String(replyRow.audio_duration_sec ?? 0).padStart(2, "0")})`
                : replyRow.body.slice(0, 100),
            }
          : undefined,
      };
    });

    setMessages((prev) => [
      ...prev.filter((m) => m.requestId !== requestId),
      ...mapped,
    ]);
  }, []);

  // Load live backend threads if authenticated; otherwise keep local preview sync
  useEffect(() => {
    let active = true;
    let unsubPreview: (() => void) | undefined;

    const applyUrlSelection = (list: PreviewRequestItem[]) => {
      const params = new URLSearchParams(window.location.search);
      const reqParam = params.get("request");
      if (!reqParam) return;
      const targetId = Number(reqParam);
      const target = list.find((r) => r.id === targetId);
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
    };

    const syncRequestFromUrl = () => {
      applyUrlSelection(loadPreviewRequests());
    };

    async function initChat() {
      if (hasLiveBackend()) {
        try {
          const backend = getBackendClient();
          const { data: sessionData } = await backend.auth.getSession();
          const user = sessionData?.session?.user;
          if (active && user && user.emailVerified !== false) {
            setLiveUserId(user.id);
            setLoadingLive(true);
            setMessages([]);
            try {
              const liveThreads = await loadLiveThreads(user.id);
              if (active) applyUrlSelection(liveThreads);
            } finally {
              if (active) setLoadingLive(false);
            }
            return;
          }
        } catch {
          // Fall back to local preview mode when backend is unreachable
        }
      }

      if (!active) return;
      setRequests(loadPreviewRequests());
      setMessages(loadChatMessages());
      syncRequestFromUrl();
      window.addEventListener("popstate", syncRequestFromUrl);
      unsubPreview = subscribePreviewRequests(() => {
        setRequests(loadPreviewRequests());
        setMessages(loadChatMessages());
      });
    }

    void initChat();
    return () => {
      active = false;
      window.removeEventListener("popstate", syncRequestFromUrl);
      unsubPreview?.();
    };
  }, [loadLiveThreads]);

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
          tab === "active"
            ? r.status === "claimed"
            : r.status === "completed"
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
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
    const serverMsgs = messages.filter((m) => m.requestId === activeThread.id);
    const pendingForThread = pendingMessages.filter(
      (m) => m.requestId === activeThread.id
    );
    return pendingForThread.length > 0
      ? [...serverMsgs, ...pendingForThread]
      : serverMsgs;
  }, [activeThread, messages, pendingMessages]);

  // Fetch & gently poll active thread messages and thread status when connected to live backend
  const activePeerId = activeThread
    ? activeThread.isOwn
      ? activeThread.helperId
      : activeThread.requesterId
    : undefined;

  useEffect(() => {
    if (!liveUserId) return;
    let active = true;
    const reqId = activeThread?.id ?? null;

    const refresh = () => {
      if (!active) return;
      void loadLiveThreads(liveUserId);
      if (reqId !== null) {
        void loadLiveMessages(liveUserId, reqId);
      }
      if (activePeerId) {
        const currentPeerId = activePeerId;
        void getBackendClient()
          .rpc("get_peer_presence", { p_peer_id: currentPeerId })
          .then(
            ({ data }) => {
              if (active) {
                setPartnerPresence({
                  peerId: currentPeerId,
                  lastSeen: typeof data === "string" ? data : null,
                });
              }
            },
            () => {
              if (active) {
                setPartnerPresence({ peerId: currentPeerId, lastSeen: null });
              }
            }
          );
      }
    };

    const initialTimer = window.setTimeout(refresh, 0);
    const pollId = window.setInterval(() => {
      if (active && document.visibilityState === "visible") {
        refresh();
      }
    }, 6000);

    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(pollId);
      window.removeEventListener("focus", onFocus);
    };
  }, [liveUserId, activeThread?.id, activePeerId, loadLiveMessages, loadLiveThreads]);

  // Mark incoming messages seen only when this thread is displayed and the tab is visible
  useEffect(() => {
    if (!docVisible || !activeThread || (tab !== "active" && !viewingClosedDetail)) return;
    let latestCreatedAt: string | null = null;
    let latestMs = 0;
    for (const m of threadMessages) {
      if (m.sender !== "them") continue;
      const ms = Date.parse(m.sentAt);
      if (Number.isFinite(ms) && ms > latestMs) {
        latestMs = ms;
        latestCreatedAt = m.sentAt;
      }
    }
    if (latestCreatedAt) {
      markThreadChatSeen(activeThread.id, latestCreatedAt, liveUserId);
      if (liveUserId) {
        void getBackendClient()
          .rpc("mark_thread_read", {
            p_request_id: activeThread.id,
            p_up_to: latestCreatedAt,
          })
          .then(() => undefined, () => undefined);
      }
    }
  }, [docVisible, activeThread, tab, viewingClosedDetail, threadMessages, liveUserId]);

  // Reset unsent draft & stop recording whenever switching threads
  const [prevThreadKey, setPrevThreadKey] = useState<string | null>(null);
  const currentThreadKey = `${activeThread?.id ?? "none"}:${tab}`;
  if (currentThreadKey !== prevThreadKey) {
    setPrevThreadKey(currentThreadKey);
    if (prevThreadKey !== null) {
      setDraft("");
      setRecording(false);
      setRecordSeconds(0);
      setReplyingTo(null);
      setEditingMessage(null);
    }
  }

  useEffect(() => {
    return () => {
      const rec = recorderRef.current;
      if (rec) {
        rec.stream.getTracks().forEach((t) => t.stop());
        if (rec.state !== "inactive") rec.stop();
        recorderRef.current = null;
      }
    };
  }, [activeThread?.id, tab]);

  useEffect(() => {
    const urls = blobUrlsRef.current;
    const cache = audioUrlCacheRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
      cache.clear();
    };
  }, []);

  const prevScrollThreadRef = useRef<number | null>(null);
  useEffect(() => {
    const threadId = activeThread?.id ?? null;
    if (!threadId || threadMessages.length === 0) return;
    const isInitialForThread = prevScrollThreadRef.current !== threadId;
    prevScrollThreadRef.current = threadId;
    const behavior: ScrollBehavior = isInitialForThread ? "auto" : "smooth";
    const raf = window.requestAnimationFrame(() => {
      scrollEndRef.current?.scrollIntoView({ behavior, block: "end" });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [threadMessages.length, activeThread?.id]);

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(
      () => setRecordSeconds((s) => Math.min(MAX_VOICE_SECONDS, s + 1)),
      1000
    );
    return () => window.clearInterval(id);
  }, [recording]);

  useEffect(() => {
    if (!recording || recordSeconds < MAX_VOICE_SECONDS || sendingAudio) return;
    toast.info("60-second limit reached — preview your voice note before sending.");
    stopAndPreviewRecording();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording, recordSeconds, sendingAudio]);

  // Flush queued offline chat messages when connection returns (user-scoped & race-safe)
  useEffect(() => {
    if (!liveUserId) return;
    const queueKey = `goodturn_offline_msg_queue_v2_${liveUserId}`;

    type QueuedItem = {
      tempId: string;
      ownerId: string;
      requestId: number;
      body: string;
      replyToId: string | null;
      createdAt: string;
    };

    const readQueue = (): QueuedItem[] => {
      try {
        const raw = window.localStorage.getItem(queueKey);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed)
          ? (parsed as QueuedItem[]).filter(
              (item) => item && item.ownerId === liveUserId
            )
          : [];
      } catch {
        return [];
      }
    };

    const removeConfirmedIds = (idsToRemove: Set<string>) => {
      if (idsToRemove.size === 0) return;
      try {
        const latest = readQueue().filter((i) => !idsToRemove.has(i.tempId));
        if (latest.length === 0) {
          window.localStorage.removeItem(queueKey);
        } else {
          window.localStorage.setItem(queueKey, JSON.stringify(latest));
        }
      } catch {
        // Ignore storage errors
      }
    };

    const runFlush = async () => {
      if (flushingQueueRef.current) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      const queued = readQueue();
      if (queued.length === 0) return;

      flushingQueueRef.current = true;
      try {
        const backend = getBackendClient();
        const confirmedIds = new Set<string>();
        const touchedThreads = new Set<number>();

        for (const item of queued) {
          try {
            const { data, error } = await backend.rpc("send_message", {
              p_request_id: item.requestId,
              p_body: item.body,
              p_reply_to_id: item.replyToId,
            });
            const res = data as { ok?: boolean; error?: string } | null;
            if (!error && res?.ok) {
              confirmedIds.add(item.tempId);
              touchedThreads.add(item.requestId);
              setPendingMessages((prev) =>
                prev.filter((m) => m.id !== item.tempId)
              );
            } else if (typeof navigator !== "undefined" && !navigator.onLine) {
              // Still offline: keep in queue for retry
              break;
            } else {
              // Server rejected while online: never overwrite an active edit; offer Copy if editing
              confirmedIds.add(item.tempId);
              setPendingMessages((prev) =>
                prev.filter((m) => m.id !== item.tempId)
              );
              const errMsg = getFriendlyErrorMessage(
                error ?? res?.error,
                "A queued message could not be sent."
              );
              if (editingMessageRef.current) {
                toast.error(errMsg, {
                  duration: 10_000,
                  action: {
                    label: "Copy text",
                    onClick: () => {
                      void navigator.clipboard?.writeText(item.body);
                      toast.success("Copied to clipboard");
                    },
                  },
                });
              } else {
                setDraft((current) =>
                  current.trim() ? `${current}\n${item.body}` : item.body
                );
                toast.error(`${errMsg} Restored to your draft.`);
              }
            }
          } catch {
            // Transient network failure: leave in queue for next retry
            break;
          }
        }

        removeConfirmedIds(confirmedIds);
        for (const reqId of touchedThreads) {
          await loadLiveMessages(liveUserId, reqId);
        }
        if (touchedThreads.size > 0) {
          toast.success("Back online — queued messages sent.");
        }
      } finally {
        flushingQueueRef.current = false;
      }
    };

    const flushOfflineQueue = () => {
      if (typeof navigator !== "undefined" && "locks" in navigator && navigator.locks?.request) {
        void navigator.locks.request(
          `goodturn-chat-queue-${liveUserId}`,
          { ifAvailable: true },
          async (lock) => {
            if (!lock) return;
            await runFlush();
          }
        );
      } else {
        void runFlush();
      }
    };

    flushOfflineQueue();
    window.addEventListener("online", flushOfflineQueue);
    return () => window.removeEventListener("online", flushOfflineQueue);
  }, [liveUserId, loadLiveMessages]);

  const isClosed = activeThread?.status === "completed";
  const partnerName = activeThread
    ? activeThread.isOwn
      ? activeThread.claimedBy || "Classmate"
      : activeThread.requesterName
    : "";

  function handleContextMenu(e: React.MouseEvent, msg: ChatMessage) {
    if (isClosed || msg.id.startsWith("opt-")) return;
    e.preventDefault();
    setContextMenu({
      message: msg,
      x: Math.min(e.clientX, typeof window !== "undefined" ? window.innerWidth - 180 : 300),
      y: Math.min(e.clientY, typeof window !== "undefined" ? window.innerHeight - 180 : 400),
    });
  }

  function handleTouchStart(e: React.TouchEvent, msg: ChatMessage) {
    if (isClosed || msg.id.startsWith("opt-")) return;
    const touch = e.touches[0];
    touchStartPos.current = { x: touch.clientX, y: touch.clientY };
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    touchTimerRef.current = setTimeout(() => {
      try {
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          navigator.vibrate(35);
        }
      } catch {}
      setContextMenu({
        message: msg,
        x: Math.min(touch.clientX, typeof window !== "undefined" ? window.innerWidth - 180 : 300),
        y: Math.min(touch.clientY, typeof window !== "undefined" ? window.innerHeight - 180 : 400),
      });
    }, 450);
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (!touchStartPos.current) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - touchStartPos.current.x);
    const dy = Math.abs(touch.clientY - touchStartPos.current.y);
    if (dx > 10 || dy > 10) {
      if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    }
  }

  function handleTouchEnd() {
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
  }

  function handleStartReply(msg: ChatMessage) {
    setContextMenu(null);
    setEditingMessage(null);
    setReplyingTo(msg);
  }

  function handleStartEdit(msg: ChatMessage) {
    setContextMenu(null);
    setReplyingTo(null);
    setEditingMessage(msg);
    setDraft(msg.text || "");
  }

  async function sendTextMessage(e?: React.FormEvent) {
    e?.preventDefault();
    if (!activeThread || isClosed || sending) return;
    const text = draft.trim();
    if (!text) return;

    if (liveUserId) {
      setSending(true);
      try {
        const backend = getBackendClient();
        if (editingMessage) {
          const { data, error } = await backend.rpc("edit_message", {
            p_message_id: editingMessage.id,
            p_body: text,
          });
          const res = data as { ok?: boolean; error?: string } | null;
          if (error || !res?.ok) {
            toast.error(
              getFriendlyErrorMessage(
                error ?? res?.error,
                "Could not update your message."
              )
            );
            return;
          }
          setDraft("");
          setEditingMessage(null);
          await loadLiveMessages(liveUserId, activeThread.id);
          toast.success("Message updated");
          return;
        }

        // Optimistic update: keep pending bubble separate so polls never overwrite it
        const tempId = `opt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const prevReply =
          replyingTo && !replyingTo.id.startsWith("opt-") ? replyingTo : null;
        const optimisticMsg: ChatMessage = {
          id: tempId,
          requestId: activeThread.id,
          sender: "me",
          kind: "text",
          text,
          sentAt: new Date().toISOString(),
          delivery: "sent",
          replyTo: prevReply
            ? {
                id: prevReply.id,
                sender: prevReply.sender,
                text:
                  prevReply.kind === "audio"
                    ? `Voice note (0:${String(prevReply.audioDurationSec ?? 0).padStart(2, "0")})`
                    : (prevReply.text || "").slice(0, 100),
              }
            : undefined,
        };
        setPendingMessages((prev) => [...prev, optimisticMsg]);
        setDraft("");
        setReplyingTo(null);

        const queueKey = `goodturn_offline_msg_queue_v2_${liveUserId}`;
        const enqueueOffline = (): boolean => {
          try {
            const raw = window.localStorage.getItem(queueKey);
            const list = raw ? (JSON.parse(raw) as unknown[]) : [];
            list.push({
              tempId,
              ownerId: liveUserId,
              requestId: activeThread.id,
              body: text,
              replyToId: prevReply?.id ?? null,
              createdAt: optimisticMsg.sentAt,
            });
            window.localStorage.setItem(queueKey, JSON.stringify(list));
            toast.info("No signal — message queued and will send when online.");
            return true;
          } catch {
            // Storage unavailable/full: restore draft instead of pretending it was saved
            setPendingMessages((prev) => prev.filter((m) => m.id !== tempId));
            setDraft(text);
            setReplyingTo(prevReply);
            toast.error("No signal and message could not be queued locally. Please retry when online.");
            return false;
          }
        };

        if (typeof navigator !== "undefined" && !navigator.onLine) {
          enqueueOffline();
          return;
        }

        const { data, error } = await backend.rpc("send_message", {
          p_request_id: activeThread.id,
          p_body: text,
          p_reply_to_id: prevReply?.id ?? null,
        });
        const res = data as { ok?: boolean; error?: string } | null;
        if (error || !res?.ok) {
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            enqueueOffline();
            return;
          }
          // Roll back optimistic bubble & restore draft on server rejection
          setPendingMessages((prev) => prev.filter((m) => m.id !== tempId));
          setDraft(text);
          setReplyingTo(prevReply);
          toast.error(
            getFriendlyErrorMessage(
              error ?? res?.error,
              "Could not send your message."
            )
          );
          return;
        }
        await loadLiveMessages(liveUserId, activeThread.id);
        setPendingMessages((prev) => prev.filter((m) => m.id !== tempId));
      } catch (err) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          toast.info("No signal — message queued and will send when online.");
          return;
        }
        toast.error(
          getFriendlyErrorMessage(err, "Could not send your message.")
        );
      } finally {
        setSending(false);
      }
      return;
    }

    if (editingMessage) {
      const updated = loadChatMessages().map((m) =>
        m.id === editingMessage.id
          ? { ...m, text, editedAt: new Date().toISOString() }
          : m
      );
      setMessages(updated);
      saveChatMessages(updated);
      setDraft("");
      setEditingMessage(null);
      toast.success("Message updated");
      return;
    }

    setSending(true);
    const msgId = `m-${
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    }`;
    const newMsg: ChatMessage = {
      id: msgId,
      requestId: activeThread.id,
      sender: "me",
      kind: "text",
      text,
      sentAt: new Date().toISOString(),
      delivery: "sent",
      replyTo: replyingTo
        ? {
            id: replyingTo.id,
            sender: replyingTo.sender,
            text:
              replyingTo.kind === "audio"
                ? `Voice note (0:${String(replyingTo.audioDurationSec ?? 0).padStart(2, "0")})`
                : (replyingTo.text || "").slice(0, 100),
          }
        : undefined,
    };

    const next = [...messages, newMsg];
    setMessages(next);
    saveChatMessages(next);
    setDraft("");
    setReplyingTo(null);

    window.setTimeout(() => {
      const latest = loadChatMessages().map((m) =>
        m.id === msgId ? { ...m, delivery: "delivered" as const } : m
      );
      saveChatMessages(latest);
      setSending(false);
    }, 800);
  }

  async function handleDeleteMessage(msg: ChatMessage) {
    if (!activeThread || deletingMsgId) return;
    if (!canDeleteMessage(msg)) {
      toast.error("Messages can only be deleted within 15 minutes of sending.");
      setContextMenu(null);
      return;
    }
    setContextMenu(null);
    setDeletingMsgId(msg.id);
    try {
      if (liveUserId) {
        const backend = getBackendClient();
        const { data, error } = await backend.rpc("delete_message", {
          p_message_id: msg.id,
        });
        const res = data as { ok?: boolean; error?: string } | null;
        if (error || !res?.ok) {
          toast.error(
            getFriendlyErrorMessage(
              error ?? res?.error,
              "Could not delete this message."
            )
          );
          return;
        }
        await loadLiveMessages(liveUserId, activeThread.id);
        toast.success("Message deleted");
        return;
      }

      const next = loadChatMessages().filter((m) => m.id !== msg.id);
      setMessages(next);
      saveChatMessages(next);
      toast.success("Message deleted");
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, "Could not delete this message."));
    } finally {
      setDeletingMsgId(null);
    }
  }

  function stopPreviewPlayback() {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.src = "";
      previewAudioRef.current = null;
    }
    setPreviewPlaying(false);
    setPreviewProgress(0);
  }

  function discardPendingVoice() {
    stopPreviewPlayback();
    if (pendingVoice?.url) {
      URL.revokeObjectURL(pendingVoice.url);
      blobUrlsRef.current.delete(pendingVoice.url);
    }
    setPendingVoice(null);
    setRecordSeconds(0);
  }

  function togglePreviewPlayback() {
    if (!pendingVoice) return;
    if (!previewAudioRef.current) {
      const audio = new Audio(pendingVoice.url);
      audio.onended = () => {
        setPreviewPlaying(false);
        setPreviewProgress(0);
      };
      audio.ontimeupdate = () => {
        if (audio.duration) setPreviewProgress(audio.currentTime / audio.duration);
      };
      previewAudioRef.current = audio;
    }
    if (previewPlaying) {
      previewAudioRef.current.pause();
      setPreviewPlaying(false);
    } else {
      previewAudioRef.current.play().catch(() => setPreviewPlaying(false));
      setPreviewPlaying(true);
    }
  }

  async function startRecording() {
    if (!activeThread || isClosed) return;
    discardPendingVoice();
    setRecordSeconds(0);
    setLiveLevels(Array.from({ length: 20 }, () => 18));
    chunksRef.current = [];
    setRecording(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const { recorderMime, canonicalMime } = pickSupportedRecorderMime();
      recorderMimeRef.current = canonicalMime;
      const recorderOptions: MediaRecorderOptions = {
        audioBitsPerSecond: 24_000,
      };
      if (recorderMime) recorderOptions.mimeType = recorderMime;
      const recorder = new MediaRecorder(stream, recorderOptions);
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.start();
      recorderRef.current = recorder;

      // Real-time microphone level metering for live waveform bars
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const timer = window.setInterval(() => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) sum += dataArray[i] ?? 0;
            const avg = sum / Math.max(1, dataArray.length);
            const normalized = Math.round(
              Math.max(14, Math.min(100, (avg / 110) * 100))
            );
            setLiveLevels((prev) => [...prev.slice(1), normalized]);
          }, 95);
          meterStopRef.current = () => {
            window.clearInterval(timer);
            void ctx.close().catch(() => undefined);
          };
        }
      } catch {
        // Metering is decorative; recording still works cleanly
      }
    } catch {
      recorderRef.current = null;
      setRecording(false);
      setRecordSeconds(0);
      toast.error("Microphone access denied or unavailable.");
    }
  }

  function cancelRecording() {
    meterStopRef.current?.();
    meterStopRef.current = null;
    const rec = recorderRef.current;
    if (rec) {
      rec.stream.getTracks().forEach((t) => t.stop());
      if (rec.state !== "inactive") rec.stop();
      recorderRef.current = null;
    }
    setRecording(false);
    setRecordSeconds(0);
  }

  function stopAndPreviewRecording() {
    if (!activeThread || sendingAudio) return;
    meterStopRef.current?.();
    meterStopRef.current = null;
    const duration = Math.min(MAX_VOICE_SECONDS, Math.max(1, recordSeconds));
    const rec = recorderRef.current;
    const mime = recorderMimeRef.current;

    if (!rec) {
      setRecording(false);
      setRecordSeconds(0);
      toast.error("Microphone unavailable. Please try again.");
      return;
    }

    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mime });
      rec.stream.getTracks().forEach((t) => t.stop());
      recorderRef.current = null;
      setRecording(false);

      if (blob.size === 0) {
        setRecordSeconds(0);
        toast.error("No audio was captured.");
        return;
      }

      if (liveUserId && blob.size > MAX_VOICE_BYTES) {
        setRecordSeconds(0);
        toast.error("Voice note is too large. Keep clips under 60 seconds.");
        return;
      }

      const url = URL.createObjectURL(blob);
      blobUrlsRef.current.add(url);
      setPendingVoice({
        blob,
        url,
        mime: normalizeAudioMime(blob.type || mime),
        durationSec: duration,
        bars: DEFAULT_WAVE_BARS,
      });
      void decodeWaveformPeaks(url).then((peaks) => {
        setPendingVoice((prev) =>
          prev && prev.url === url ? { ...prev, bars: peaks } : prev
        );
      });
    };

    if (rec.state !== "inactive") {
      rec.stop();
    } else {
      rec.stream.getTracks().forEach((t) => t.stop());
      recorderRef.current = null;
      setRecording(false);
      setRecordSeconds(0);
      toast.error("No audio was captured.");
    }
  }

  async function sendPendingVoice() {
    if (!activeThread || !pendingVoice || sendingAudio) return;
    stopPreviewPlayback();
    setSendingAudio(true);
    const threadId = activeThread.id;
    const replyTargetId = replyingTo?.id ?? null;
    const currentLiveUserId = liveUserId;
    const { blob, url, mime, durationSec } = pendingVoice;

    try {
      if (currentLiveUserId) {
        const base64 = await blobToBase64(blob);
        const backend = getBackendClient();
        const { data, error } = await backend.rpc("send_voice_message", {
          p_request_id: threadId,
          p_audio_data: base64,
          p_audio_mime: mime,
          p_duration_sec: durationSec,
          p_reply_to_id: replyTargetId,
        });
        const res = data as { ok?: boolean; error?: string } | null;
        if (error || !res?.ok) {
          toast.error(
            getFriendlyErrorMessage(
              error ?? res?.error,
              "Could not send voice note."
            )
          );
          return;
        }
        URL.revokeObjectURL(url);
        blobUrlsRef.current.delete(url);
        setPendingVoice(null);
        setRecordSeconds(0);
        setReplyingTo(null);
        await loadLiveMessages(currentLiveUserId, threadId);
        toast.success("Voice note sent.");
        return;
      }

      const msgId = `m-${
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      }`;
      const newMsg: ChatMessage = {
        id: msgId,
        requestId: threadId,
        sender: "me",
        kind: "audio",
        audioDurationSec: durationSec,
        audioUrl: url,
        sentAt: new Date().toISOString(),
        delivery: "delivered",
        replyTo: replyingTo
          ? {
              id: replyingTo.id,
              sender: replyingTo.sender,
              text:
                replyingTo.kind === "audio"
                  ? `Voice note (0:${String(replyingTo.audioDurationSec ?? 0).padStart(2, "0")})`
                  : (replyingTo.text || "").slice(0, 100),
            }
          : undefined,
      };
      const next = [...loadChatMessages(), newMsg];
      saveChatMessages(next);
      setPendingVoice(null);
      setRecordSeconds(0);
      setReplyingTo(null);
      toast.success("Voice note sent.");
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, "Could not send voice note."));
    } finally {
      setSendingAudio(false);
    }
  }

  return (
    <AppShell borderless>
      <div className="flex h-[calc(100vh-3.5rem)] w-full flex-col px-4 py-6 sm:px-8 md:px-12 lg:px-16">
        <div className="mx-auto flex h-full w-full max-w-[780px] flex-col">
          {/* Segmented Active | Closed toggle */}
          <div className="flex flex-col items-center gap-3 pb-4">
            <div className="flex w-full items-center justify-center">
              <div className="inline-flex items-center rounded-full border border-[#E3DFD6] bg-white p-1 dark:border-[#2A2420] dark:bg-[#171412]">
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
                      className={`relative rounded-full px-5 py-1.5 text-[12.5px] font-bold capitalize transition-colors cursor-pointer ${
                        active
                          ? "text-[#111111]"
                          : "text-[#635E59] hover:text-[#0D0D0D] dark:text-[#A8A29C] dark:hover:text-[#FCFBF9]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="chat-tab-pill"
                          transition={{ duration: 0.2, ease: EASE_OUT }}
                          className="absolute inset-0 rounded-full bg-[#D8FF3E]"
                        />
                      )}
                      <span className="relative z-10">{key}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active tab thread switcher */}
            {tab === "active" && activeThread && (
              <Popover.Root open={switcherOpen} onOpenChange={setSwitcherOpen}>
                <Popover.Trigger asChild>
                  <button
                    type="button"
                    className="inline-flex max-w-full items-center gap-2.5 rounded-full border border-[#E3DFD6] bg-white px-3.5 py-1.5 transition-colors hover:bg-[#F5F2EB] dark:border-[#2A2420] dark:bg-[#171412] dark:hover:bg-[#211D1A] cursor-pointer"
                  >
                    <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[10px] font-bold text-[#D8FF3E] dark:bg-[#D8FF3E] dark:text-[#111111]">
                      {getInitials(partnerName)}
                      {partnerPresence?.peerId === activePeerId &&
                        formatPeerPresence(partnerPresence?.lastSeen ?? null)?.online && (
                          <span
                            aria-label="Online"
                            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#16A34A] ring-2 ring-white dark:bg-[#22C55E] dark:ring-[#171412]"
                          />
                        )}
                    </span>
                    <span className="truncate text-[13px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                      {partnerName}
                    </span>
                    {(() => {
                      if (!partnerPresence || partnerPresence.peerId !== activePeerId) {
                        return null;
                      }
                      const presence = formatPeerPresence(partnerPresence.lastSeen);
                      if (!presence) return null;
                      return (
                        <span
                          className={`hidden shrink-0 text-[11px] font-medium sm:inline ${
                            presence.online
                              ? "text-[#16A34A] dark:text-[#22C55E]"
                              : "text-[#7A736B] dark:text-[#9A938C]"
                          }`}
                        >
                          {presence.label}
                        </span>
                      );
                    })()}
                    <span className="text-[#CBC4B9] dark:text-[#4A423C]">·</span>
                    <span className="max-w-[200px] truncate text-[12.5px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                      {activeThread.title}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7A736B]" />
                  </button>
                </Popover.Trigger>

                <Popover.Portal>
                  <Popover.Content
                    align="center"
                    sideOffset={8}
                    className="gt-popover-content z-50 w-[340px] rounded-[22px] border border-[#E3DFD6] bg-white p-1.5 shadow-[0_20px_50px_-14px_rgba(17,17,17,0.22)] dark:border-[#2A2420] dark:bg-[#171412]"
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
                          className={`flex w-full items-center gap-3 rounded-[16px] px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? "bg-[#EFECE4] dark:bg-[#24201C]"
                              : "hover:bg-[#F5F2EB] dark:hover:bg-[#1E1A17]"
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                              active
                                ? "bg-[#111111] text-[#D8FF3E] dark:bg-[#D8FF3E] dark:text-[#111111]"
                                : "bg-[#EFECE4] text-[#0D0D0D] dark:bg-[#24201C] dark:text-[#FCFBF9]"
                            }`}
                          >
                            {getInitials(pName)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                              {pName}
                            </p>
                            <p className="truncate text-[12px] text-[#635E59] dark:text-[#A8A29C]">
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
              <div className="flex w-full flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setViewingClosedDetail(false);
                    setSelectedRequestId(null);
                  }}
                  className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#E3DFD6] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#0D0D0D] transition-colors hover:bg-[#F5F2EB] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#FCFBF9] dark:hover:bg-[#211D1A] cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span>Back to closed</span>
                </button>
                <div className="flex min-w-0 items-center gap-1.5 text-[12px] font-medium text-[#7A736B] dark:text-[#A8A29C] sm:max-w-[320px]">
                  <Link
                    href={getPeerProfileHref(
                      partnerName,
                      activeThread.isOwn
                        ? activeThread.helperId
                        : activeThread.requesterId
                    )}
                    className="shrink-0 font-semibold text-[#0D0D0D] underline-offset-2 hover:underline dark:text-[#FCFBF9]"
                  >
                    {partnerName}
                  </Link>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{activeThread.title}</span>
                </div>
              </div>
            )}

            {/* Honest security notice & quick partner profile link for active thread */}
            {activeThread && (tab === "active" || viewingClosedDetail) && (
              <div className="flex w-full flex-col items-center gap-1.5">
              <div className="flex w-full flex-col items-center gap-1.5 rounded-2xl border border-[#EAE6DD] bg-[#FAF9F5] px-3.5 py-2 text-center text-[11.5px] leading-snug text-[#635E59] dark:border-[#241F1C] dark:bg-[#171412] dark:text-[#A8A29C] sm:w-auto sm:flex-row sm:rounded-full sm:py-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3 w-3 shrink-0 text-[#4B4743] dark:text-[#A8A29C]" />
                  <span>
                    {liveUserId
                      ? "Encrypted in transit · Participant-only"
                      : "Stored on this device"}
                  </span>
                </span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <Link
                  href={getPeerProfileHref(
                    partnerName,
                    activeThread.isOwn
                      ? activeThread.helperId
                      : activeThread.requesterId
                  )}
                  className="font-semibold text-[#0D0D0D] underline underline-offset-2 hover:text-[#E5390D] dark:text-[#FCFBF9] dark:hover:text-[#D8FF3E]"
                >
                  View {partnerName.split(" ")[0]}&rsquo;s profile
                </Link>
                {!activeThread.isOwn && (
                  <>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({
                          id: activeThread.id,
                          title: activeThread.title,
                        })
                      }
                      className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#7D7873] transition-colors hover:text-[#DC2626] dark:text-[#A8A29C] dark:hover:text-[#F87171]"
                    >
                      <Flag className="h-3 w-3 shrink-0" />
                      <span>Report</span>
                    </button>
                  </>
                )}
                {((activeThread.isOwn && activeThread.helperId) ||
                  (!activeThread.isOwn && activeThread.requesterId)) && (
                  <>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <button
                      type="button"
                      disabled={blockingPartner}
                      onClick={async () => {
                        const targetUserId = activeThread.isOwn
                          ? activeThread.helperId
                          : activeThread.requesterId;
                        if (!targetUserId || blockingPartner) return;
                        if (
                          !window.confirm(
                            `Block ${partnerName.split(" ")[0]}? You will no longer see each other's open requests or be able to claim them.`
                          )
                        ) {
                          return;
                        }
                        setBlockingPartner(true);
                        try {
                          if (!hasLiveBackend() || !liveUserId) {
                            toast.success(`Blocked ${partnerName.split(" ")[0]}`);
                            return;
                          }
                          const backend = getBackendClient();
                          const { error } = await backend
                            .from("user_blocks")
                            .insert({ blocked_id: targetUserId });
                          if (error) {
                            const msg = `${error.message ?? ""} ${error.code ?? ""}`.toLowerCase();
                            if (msg.includes("23505") || msg.includes("duplicate")) {
                              toast.info(`${partnerName.split(" ")[0]} is already blocked.`);
                            } else {
                              toast.error(
                                getFriendlyErrorMessage(error, "Could not block this user.")
                              );
                            }
                            return;
                          }
                          if (activeThread.status === "claimed") {
                            await backend
                              .rpc("release_request", { p_request_id: activeThread.id })
                              .then(() => undefined, () => undefined);
                          }
                          setRequests((prev) =>
                            prev.filter((r) => r.id !== activeThread.id)
                          );
                          setSelectedRequestId(null);
                          toast.success(`Blocked ${partnerName.split(" ")[0]}.`);
                        } catch (err) {
                          toast.error(
                            getFriendlyErrorMessage(err, "Could not block this user.")
                          );
                        } finally {
                          setBlockingPartner(false);
                        }
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#7D7873] transition-colors hover:text-[#DC2626] disabled:opacity-50 dark:text-[#A8A29C] dark:hover:text-[#F87171]"
                    >
                      <Ban className="h-3 w-3 shrink-0" />
                      <span>{blockingPartner ? "Blocking" : "Block"}</span>
                    </button>
                  </>
                )}
              </div>
              {tab === "active" && (
                <p className="inline-flex items-center gap-1.5 text-center text-[11px] text-[#635E59] dark:text-[#A8A29C]">
                  <ShieldCheck className="h-3 w-3 shrink-0 text-[#16A34A] dark:text-[#22C55E]" />
                  <span>Meet in a public, well-lit campus spot. Share your Safety PIN only in person.</span>
                </p>
              )}
              </div>
            )}
          </div>

          {/* CLOSED TAB: Clean List View */}
          {hydrating ? (
            <ChatSkeleton />
          ) : tab === "closed" && !viewingClosedDetail ? (
            filteredThreads.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                <EmptyChatsArtwork variant="closed" />
                <h2 className="mt-5 text-[21px] font-extrabold tracking-[-0.03em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                  No closed chats yet
                </h2>
                <p className="mt-1.5 max-w-[310px] text-[13.5px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                  Completed PIN-verified handoffs live here as read-only reference records.
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto pt-2">
                <div className="overflow-hidden rounded-[26px] border border-[#E3DFD6] bg-white divide-y divide-[#EFECE4] dark:border-[#2A2420] dark:bg-[#171412] dark:divide-[#24201C]">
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
                          if (liveUserId) {
                            void loadLiveMessages(liveUserId, t.id);
                          }
                        }}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FAF8F4] dark:hover:bg-[#1E1A17] cursor-pointer"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFECE4] text-[12px] font-bold text-[#0D0D0D] dark:bg-[#24201C] dark:text-[#FCFBF9]">
                            {getInitials(pName)}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-[14.5px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                                {pName}
                              </p>
                              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#7A736B] dark:text-[#A8A29C]">
                                <Lock className="h-3 w-3" />
                                Closed
                              </span>
                            </div>
                            <p className="truncate text-[13px] font-semibold text-[#4E4944] dark:text-[#CFC8BF]">
                              {t.title}
                            </p>
                            {lastMsg && (
                              <p className="mt-0.5 truncate text-[12px] text-[#7A736B] dark:text-[#9A938C]">
                                {lastMsg.kind === "audio"
                                  ? `Voice note (0:${String(lastMsg.audioDurationSec ?? 0).padStart(2, "0")})`
                                  : lastMsg.text}
                              </p>
                            )}
                          </div>
                        </div>

                        <span className="shrink-0 text-[12px] font-medium text-[#7A736B] tabular-nums dark:text-[#A8A29C]">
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
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
              <EmptyChatsArtwork variant="active" />
              <h2 className="mt-5 text-[21px] font-extrabold tracking-[-0.03em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                No active handoff chats
              </h2>
              <p className="mt-1.5 max-w-[310px] text-[13.5px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                Claim a request or wait for a classmate to claim yours to open a temporary chat.
              </p>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-1 py-4 space-y-3">
                {threadMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                    <EmptyChatsArtwork variant="thread" />
                    <p className="mt-4 text-[16px] font-bold tracking-[-0.02em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                      Say hi to {partnerName}
                    </p>
                    <p className="mt-1 max-w-[280px] text-[13px] text-[#635E59] dark:text-[#A8A29C]">
                      This chat stays open only until your handoff PIN is verified.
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
                        className={`group relative flex flex-col ${
                          isMine ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          onContextMenu={(e) => handleContextMenu(e, msg)}
                          onTouchStart={(e) => handleTouchStart(e, msg)}
                          onTouchMove={handleTouchMove}
                          onTouchEnd={handleTouchEnd}
                          title="Right click or long-press to reply/edit"
                          className={`max-w-[78%] select-text rounded-[22px] px-4 py-2.5 text-[14px] leading-relaxed transition-shadow cursor-default ${
                            isMine
                              ? "rounded-br-md bg-[#111111] text-white dark:bg-[#D8FF3E] dark:text-[#111111]"
                              : "rounded-bl-md border border-[#E3DFD6] bg-white text-[#0D0D0D] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#FCFBF9]"
                          }`}
                        >
                          {/* WhatsApp-style quoted reply block */}
                          {msg.replyTo && (
                            <div
                              className={`mb-2 rounded-xl border-l-[3px] px-2.5 py-1 text-[12px] ${
                                isMine
                                  ? "border-[#D8FF3E] bg-white/10 text-white/95 dark:border-[#111111] dark:bg-black/10 dark:text-[#111111]"
                                  : "border-[#E5390D] bg-[#F5F2EB] text-[#4B4743] dark:border-[#E5390D] dark:bg-[#24201C] dark:text-[#A8A29C]"
                              }`}
                            >
                              <p className="font-bold text-[11px] leading-tight opacity-90">
                                {msg.replyTo.sender === "me" ? "You" : partnerName}
                              </p>
                              <p className="mt-0.5 truncate text-[11.5px] opacity-80">
                                {msg.replyTo.text}
                              </p>
                            </div>
                          )}

                          {msg.kind === "audio" ? (
                            <VoiceNoteBubble message={msg} isMine={isMine} />
                          ) : (
                            <p className="break-words [overflow-wrap:anywhere]">
                              {msg.text}
                            </p>
                          )}
                        </div>

                        <div className="mt-1 flex items-center gap-1 px-1 text-[11px] font-medium text-[#7A736B] tabular-nums dark:text-[#9A938C]">
                          <span>{formatClockTime(msg.sentAt)}</span>
                          {msg.editedAt && (
                            <span className="italic text-[10px] opacity-80">(edited)</span>
                          )}
                          {isMine && (
                            <span
                              aria-label={msg.delivery}
                              title={msg.delivery}
                              className="inline-flex items-center"
                            >
                              {msg.delivery === "sent" ? (
                                <Check className="h-3 w-3 text-[#7A736B]" />
                              ) : (
                                <CheckCheck
                                  className={`h-3 w-3 ${
                                    msg.delivery === "read"
                                      ? "text-[#16A34A] dark:text-[#22C55E]"
                                      : "text-[#4B4743] dark:text-[#B8B1A9]"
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
                  <div className="flex items-center justify-center gap-2 rounded-[22px] border border-[#E3DFD6] bg-[#F1EFE9] px-4 py-3.5 text-[13px] font-medium text-[#635E59] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#A8A29C]">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#7A736B]" />
                    <span>
                      Handoff completed — this chat is closed and read-only.
                    </span>
                  </div>
                ) : (
                  <form
                    onSubmit={sendTextMessage}
                    className="rounded-[24px] border border-[#E3DFD6] bg-white p-2.5 transition-colors focus-within:border-[#CFC9BE] dark:border-[#2A2420] dark:bg-[#171412] dark:focus-within:border-[#4A413A]"
                  >
                    {/* WhatsApp-style Replying Preview Banner */}
                    {replyingTo && (
                      <div className="mb-2 flex items-center justify-between rounded-2xl bg-[#FCFBF9] px-3 py-1.5 dark:bg-[#201C19]">
                        <div className="flex min-w-0 items-center gap-2.5 border-l-3 border-[#E5390D] pl-2 text-[12px]">
                          <div className="min-w-0">
                            <p className="font-bold text-[11px] text-[#E5390D]">
                              Replying to {replyingTo.sender === "me" ? "yourself" : partnerName}
                            </p>
                            <p className="truncate text-[#635E59] dark:text-[#A8A29C]">
                              {replyingTo.kind === "audio"
                                ? "Voice note"
                                : replyingTo.text}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          aria-label="Cancel reply"
                          className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7A736B] hover:bg-[#EFECE4] dark:hover:bg-[#2E2824]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {/* WhatsApp-style Editing Banner */}
                    {editingMessage && (
                      <div className="mb-2 flex items-center justify-between rounded-2xl bg-[#D8FF3E]/15 px-3 py-1.5 dark:bg-[#D8FF3E]/10">
                        <div className="flex min-w-0 items-center gap-2.5 border-l-3 border-[#D8FF3E] pl-2 text-[12px]">
                          <div className="min-w-0">
                            <p className="font-bold text-[11px] text-[#0D0D0D] dark:text-[#D8FF3E]">
                              Editing message
                            </p>
                            <p className="truncate text-[#635E59] dark:text-[#A8A29C]">
                              {editingMessage.text}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMessage(null);
                            setDraft("");
                          }}
                          aria-label="Cancel edit"
                          className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7A736B] hover:bg-[#EFECE4] dark:hover:bg-[#2E2824]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <AnimatePresence mode="wait">
                      {recording ? (
                        <motion.div
                          key="recording"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex h-11 items-center justify-between gap-2.5 px-1.5"
                        >
                          <button
                            type="button"
                            onClick={cancelRecording}
                            aria-label="Discard recording"
                            title="Discard"
                            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#DC2626] transition-colors hover:bg-[#DC2626]/10 dark:text-[#F87171]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>

                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <span
                              aria-hidden="true"
                              className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[#DC2626] dark:bg-[#F87171]"
                            />
                            <span className="shrink-0 text-[13px] font-bold tabular-nums text-[#0D0D0D] dark:text-[#FCFBF9]">
                              {Math.floor(recordSeconds / 60)}:
                              {String(recordSeconds % 60).padStart(2, "0")}
                            </span>
                            <div className="flex h-6 flex-1 items-center justify-end gap-[2.5px] overflow-hidden">
                              {liveLevels.map((lvl, idx) => (
                                <span
                                  key={idx}
                                  style={{
                                    height: `${Math.max(4, Math.min(22, Math.round((lvl / 100) * 22)))}px`,
                                  }}
                                  className="w-[2.5px] shrink-0 rounded-full bg-[#E5390D] transition-[height] duration-75"
                                />
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={stopAndPreviewRecording}
                            aria-label="Stop recording to preview"
                            title="Stop and listen"
                            className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#111111] px-3 text-[12px] font-bold text-white transition-transform hover:bg-[#262320] active:scale-95 dark:bg-[#FCFBF9] dark:text-[#111111]"
                          >
                            <Square className="h-2.5 w-2.5 fill-current" />
                            <span>Stop</span>
                          </button>
                        </motion.div>
                      ) : pendingVoice ? (
                        <motion.div
                          key="voice-preview"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex h-11 items-center justify-between gap-2.5 px-1.5"
                        >
                          <button
                            type="button"
                            disabled={sendingAudio}
                            onClick={discardPendingVoice}
                            aria-label="Delete voice note"
                            title="Delete"
                            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#DC2626] transition-colors hover:bg-[#DC2626]/10 disabled:opacity-50 dark:text-[#F87171]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>

                          <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-[#F5F2EB] px-2.5 py-1.5 dark:bg-[#24201C]">
                            <button
                              type="button"
                              onClick={togglePreviewPlayback}
                              aria-label={previewPlaying ? "Pause preview" : "Listen to voice note"}
                              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#E5390D] text-white transition-transform active:scale-95"
                            >
                              {previewPlaying ? (
                                <Pause className="h-3 w-3 fill-current" />
                              ) : (
                                <Play className="h-3 w-3 translate-x-[0.5px] fill-current" />
                              )}
                            </button>
                            <WaveformBars
                              bars={pendingVoice.bars}
                              progress={previewProgress}
                              variant="preview"
                            />
                            <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[#635E59] dark:text-[#A8A29C]">
                              {Math.floor(pendingVoice.durationSec / 60)}:
                              {String(pendingVoice.durationSec % 60).padStart(2, "0")}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={sendingAudio}
                            onClick={() => void sendPendingVoice()}
                            aria-label="Send voice note"
                            title="Send"
                            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#E5390D] text-white transition-[background-color,transform] hover:bg-[#C9300A] active:scale-95 disabled:opacity-60"
                          >
                            {sendingAudio ? (
                              <Check className="h-4 w-4" strokeWidth={2.5} />
                            ) : (
                              <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.3} />
                            )}
                          </button>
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
                            placeholder={
                              editingMessage
                                ? "Edit your message…"
                                : replyingTo
                                ? `Reply to ${replyingTo.sender === "me" ? "yourself" : partnerName}…`
                                : `Message ${partnerName}…`
                            }
                            className="max-h-28 flex-1 resize-none border-0 bg-transparent px-2.5 py-2 text-[14px] text-[#0D0D0D] placeholder:text-[#78716A] outline-none ring-0 shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 dark:text-[#FCFBF9]"
                          />

                          <div className="flex items-center gap-1.5 pb-0.5">
                            {!editingMessage && (
                              <button
                                type="button"
                                onClick={startRecording}
                                aria-label="Record voice note"
                                title="Voice note (max 60s)"
                                className="flex h-9 w-9 items-center justify-center rounded-full text-[#4B4743] transition-colors hover:bg-[#EFECE4] hover:text-[#0D0D0D] dark:text-[#B8B1A9] dark:hover:bg-[#24201C] dark:hover:text-[#FCFBF9] cursor-pointer"
                              >
                                <Mic className="h-[18px] w-[18px]" strokeWidth={1.9} />
                              </button>
                            )}

                            <button
                              type="submit"
                              disabled={!draft.trim() && !sending}
                              aria-label={
                                editingMessage
                                  ? "Save changes"
                                  : sending
                                  ? "Sending message"
                                  : "Send message"
                              }
                              className={`flex h-9 items-center justify-center rounded-full text-white transition-[background-color,opacity,transform] duration-150 active:scale-95 disabled:opacity-35 cursor-pointer ${
                                editingMessage
                                  ? "bg-[#15803D] px-3.5 gap-1.5 text-[12px] font-bold hover:bg-[#166534]"
                                  : "w-9 bg-[#E5390D] hover:bg-[#C9300A]"
                              }`}
                            >
                              {sending ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                              ) : editingMessage ? (
                                <>
                                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                                  <span>Save</span>
                                </>
                              ) : (
                                <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.3} />
                              )}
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

      {/* WhatsApp-style Long-press & Right-click Context Action Menu */}
      {contextMenu && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/10 backdrop-blur-[1px]"
            onClick={() => setContextMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu(null);
            }}
          />
          <div
            style={{ top: contextMenu.y, left: contextMenu.x }}
            className="fixed z-50 min-w-[160px] overflow-hidden rounded-[20px] border border-[#E3DFD6] bg-white p-1.5 shadow-[0_20px_50px_-12px_rgba(17,17,17,0.3)] dark:border-[#2A2420] dark:bg-[#1C1815]"
          >
            <button
              type="button"
              onClick={() => handleStartReply(contextMenu.message)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-bold text-[#111111] hover:bg-[#F5F2EB] dark:text-[#FCFBF9] dark:hover:bg-[#26211D]"
            >
              <Reply className="h-3.5 w-3.5 text-[#E5390D]" />
              <span>Reply</span>
            </button>

            {contextMenu.message.sender === "me" &&
              contextMenu.message.kind === "text" && (
                <button
                  type="button"
                  onClick={() => handleStartEdit(contextMenu.message)}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-bold text-[#111111] hover:bg-[#F5F2EB] dark:text-[#FCFBF9] dark:hover:bg-[#26211D]"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#4B4743] dark:text-[#D8FF3E]" />
                  <span>Edit message</span>
                </button>
              )}

            {contextMenu.message.kind === "text" && contextMenu.message.text && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(contextMenu.message.text || "");
                  toast.success("Copied to clipboard");
                  setContextMenu(null);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-bold text-[#111111] hover:bg-[#F5F2EB] dark:text-[#FCFBF9] dark:hover:bg-[#26211D]"
              >
                <Copy className="h-3.5 w-3.5 text-[#7A736B]" />
                <span>Copy text</span>
              </button>
            )}

            {canDeleteMessage(contextMenu.message) && (
              <button
                type="button"
                disabled={deletingMsgId === contextMenu.message.id}
                onClick={() => void handleDeleteMessage(contextMenu.message)}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-bold text-[#DC2626] hover:bg-[#DC2626]/10 disabled:opacity-50 dark:text-[#F87171] dark:hover:bg-[#F87171]/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </>
      )}
      <ReportRequestModal
        open={reportTarget !== null}
        requestId={reportTarget?.id ?? null}
        requestTitle={reportTarget?.title}
        onClose={() => setReportTarget(null)}
        onReported={(reportedId) => {
          const target = requests.find((r) => r.id === reportedId);
          setRequests((prev) => prev.filter((r) => r.id !== reportedId));
          setSelectedRequestId((prev) => (prev === reportedId ? null : prev));
          if (
            liveUserId &&
            target?.status === "claimed" &&
            target.claimedBy === "You"
          ) {
            void getBackendClient()
              .rpc("release_request", { p_request_id: reportedId })
              .then(() => undefined, () => undefined);
          }
        }}
      />
    </AppShell>
  );
}
