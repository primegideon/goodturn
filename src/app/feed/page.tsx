"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { OTPInput, SlotProps } from "input-otp";
import { toast } from "sonner";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Leaf,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getBackendClient } from "@/lib/backend";
import { HelpRequest } from "@/lib/types";
import {
  DEFAULT_PREVIEW_REQUESTS,
  formatExpiryRemaining,
  formatRelativeTime,
  getDayGroupLabel,
  getInitials,
  isRequestExpired,
  loadPreviewRequests,
  PreviewRequestItem,
  pushNotification,
  sanitizeRichText,
  savePreviewRequests,
  subscribePreviewRequests,
  Urgency,
} from "@/lib/preview-store";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

interface FeedDbRow extends HelpRequest {
  profiles?: { full_name?: string } | { full_name?: string }[] | null;
  helper?: { full_name?: string } | { full_name?: string }[] | null;
}

function readJoinedName(
  joined: { full_name?: string } | { full_name?: string }[] | null | undefined,
  fallback: string
): string {
  if (!joined) return fallback;
  if (Array.isArray(joined)) return joined[0]?.full_name || fallback;
  return joined.full_name || fallback;
}

const URGENCY_META: Record<
  Urgency,
  {
    label: string;
    icon: typeof Flame;
    badgeClass: string;
    textClass: string;
  }
> = {
  urgent: {
    label: "Urgent",
    icon: Flame,
    badgeClass:
      "bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-950/70 dark:text-rose-400 dark:border-rose-900",
    textClass: "text-rose-600 dark:text-rose-400",
  },
  today: {
    label: "Today",
    icon: Clock,
    badgeClass:
      "bg-amber-50 text-amber-600 border-amber-200/80 dark:bg-amber-950/70 dark:text-amber-400 dark:border-amber-900",
    textClass: "text-amber-600 dark:text-amber-400",
  },
  flexible: {
    label: "Flexible",
    icon: Leaf,
    badgeClass:
      "bg-emerald-50 text-emerald-600 border-emerald-200/80 dark:bg-emerald-950/70 dark:text-emerald-400 dark:border-emerald-900",
    textClass: "text-emerald-600 dark:text-emerald-400",
  },
};

const STATUS_DOT = {
  open: { label: "Open", dot: "bg-emerald-500" },
  claimed: { label: "Claimed", dot: "bg-amber-500" },
  completed: { label: "Done", dot: "bg-zinc-300 dark:bg-zinc-600" },
} as const;

function PinSlot(props: SlotProps) {
  return (
    <div
      className={`relative flex h-[56px] w-[56px] items-center justify-center rounded-xl border bg-white text-xl font-semibold text-[#09090B] tabular-nums transition-[border-color,box-shadow,transform] duration-150 dark:bg-zinc-950 dark:text-white ${
        props.isActive
          ? "border-[#09090B] ring-[3px] ring-zinc-900/10 dark:border-white dark:ring-white/15"
          : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
      }`}
    >
      {props.char !== null ? (
        <span>{props.char}</span>
      ) : props.hasFakeCaret ? (
        <span className="h-5 w-px animate-pulse bg-[#09090B] dark:bg-white" />
      ) : null}
    </div>
  );
}

function EmptyCampusIllustration() {
  return (
    <div className="relative mx-auto h-28 w-28 select-none" aria-hidden="true">
      <div className="absolute inset-x-2 bottom-2 top-5 rounded-[22px] border border-zinc-200/70 bg-white shadow-[0_14px_34px_-14px_rgba(9,9,11,0.14),0_2px_6px_rgba(9,9,11,0.04)] p-3.5 flex flex-col gap-2 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="h-2.5 w-14 rounded-full bg-zinc-200/75 dark:bg-zinc-800" />
        <div className="flex items-center gap-2 mt-0.5">
          <div className="h-3.5 w-4 rounded-md bg-zinc-100 dark:bg-zinc-800/70" />
          <div className="h-6 w-6 rounded-lg bg-zinc-200/70 dark:bg-zinc-800" />
        </div>
        <div className="flex items-center justify-between mt-auto">
          <div className="flex items-center gap-1.5">
            <div className="h-6 w-6 rounded-lg bg-zinc-200/70 dark:bg-zinc-800" />
            <div className="h-2.5 w-6 rounded-full bg-zinc-100 dark:bg-zinc-800/70" />
          </div>
          <div className="h-6 w-6 rounded-lg bg-zinc-200/60 dark:bg-zinc-800" />
        </div>
      </div>

      <div className="absolute right-0 top-1.5 flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-200/70 bg-white text-[22px] font-bold tracking-[-0.04em] text-zinc-400 shadow-[0_8px_20px_-6px_rgba(9,9,11,0.16)] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-500">
        0
      </div>
    </div>
  );
}

export default function FeedPage() {
  const [items, setItems] = useState<PreviewRequestItem[]>(
    DEFAULT_PREVIEW_REQUESTS
  );
  const [showEmptyPreview, setShowEmptyPreview] = useState(false);
  const [urgencyFilter, setUrgencyFilter] = useState<Urgency | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);

  // OTP panel state (only used when viewing/claiming someone else's request)
  const [pinValue, setPinValue] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);

  // Live Amplify Gen 3 mode state
  const [liveUserId, setLiveUserId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadLiveFeed = useCallback(async (userId: string) => {
    const backend = getBackendClient();
    await backend.rpc("release_stale_claims");

    const { data: reqData, error } = await backend
      .from("requests")
      .select(
        "id, school_id, requester_id, helper_id, title, description, rough_location, urgency, status, expires_at, created_at, claimed_at, claim_expires_at, completed_at, profiles!requests_requester_id_fkey(full_name), helper:profiles!requests_helper_id_fkey(full_name)"
      )
      .order("created_at", { ascending: false });

    if (error || !reqData) return;
    const rows = reqData as FeedDbRow[];

    const ownActiveIds = rows
      .filter(
        (r) =>
          r.requester_id === userId &&
          (r.status === "open" || r.status === "claimed")
      )
      .map((r) => r.id);

    const claimedParticipantIds = rows
      .filter(
        (r) =>
          r.status === "claimed" &&
          (r.requester_id === userId || r.helper_id === userId)
      )
      .map((r) => r.id);

    const pinMap = new Map<number, string>();
    if (ownActiveIds.length > 0) {
      const { data: pins } = await backend
        .from("request_pins")
        .select("request_id, pin_code")
        .in("request_id", ownActiveIds);
      for (const p of (pins as { request_id: number; pin_code: string }[] | null) ?? []) {
        pinMap.set(p.request_id, p.pin_code);
      }
    }

    const noteMap = new Map<number, string>();
    if (claimedParticipantIds.length > 0) {
      const { data: notes } = await backend
        .from("request_handoff_details")
        .select("request_id, meetup_note")
        .in("request_id", claimedParticipantIds);
      for (const n of (notes as { request_id: number; meetup_note: string }[] | null) ?? []) {
        noteMap.set(n.request_id, n.meetup_note);
      }
    }

    const mapped: PreviewRequestItem[] = rows
      .filter((r) => r.status !== "cancelled")
      .map((r) => {
        const requesterName = readJoinedName(r.profiles, "Classmate");
        const status =
          r.status === "completed"
            ? "completed"
            : r.status === "claimed"
              ? "claimed"
              : "open";
        return {
          id: r.id,
          title: r.title,
          description: r.description,
          descriptionHtml: r.description,
          roughLocation: r.rough_location,
          meetupNote: noteMap.get(r.id) ?? "",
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
          actionVerb:
            status === "completed"
              ? "completed a handoff for"
              : status === "claimed"
                ? "had a peer claim"
                : "posted a request for",
          isOwn: r.requester_id === userId,
          claimedBy:
            r.helper_id === userId
              ? "You"
              : r.helper_id
                ? readJoinedName(r.helper, "Classmate")
                : null,
          pinCode: pinMap.get(r.id) ?? "",
          createdAt: r.created_at,
        };
      });

    setItems(mapped);
  }, []);

  // Detect live Amplify Gen 3 session; otherwise keep preview-store sync
  useEffect(() => {
    let active = true;
    let pollId: number | undefined;
    let unsubPreview: (() => void) | undefined;
    let activeUserId: string | null = null;

    const onFocus = () => {
      if (active && activeUserId) {
        void loadLiveFeed(activeUserId);
      }
    };

    async function initFeed() {
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;
        if (active && user && user.emailVerified !== false) {
          activeUserId = user.id;
          setLiveUserId(user.id);
          await loadLiveFeed(user.id);
          pollId = window.setInterval(() => {
            if (active && activeUserId) void loadLiveFeed(activeUserId);
          }, 8000);
          window.addEventListener("focus", onFocus);
          return;
        }
      } catch {
        // Backend env unavailable locally; fall back to preview store
      }

      if (!active) return;
      setItems(loadPreviewRequests());
      unsubPreview = subscribePreviewRequests(() => {
        setItems(loadPreviewRequests());
      });
    }

    void initFeed();
    return () => {
      active = false;
      if (pollId !== undefined) window.clearInterval(pollId);
      window.removeEventListener("focus", onFocus);
      unsubPreview?.();
    };
  }, [loadLiveFeed]);

  // Recompute relative timestamps, day groups, and 7-day auto-expiry client-side
  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Deep-link focus from top search bar
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const focusParam = params.get("focus");
    if (focusParam) {
      const idNum = Number(focusParam);
      if (Number.isFinite(idNum)) setSelectedId(idNum);
    }
  }, []);

  const visibleItems = useMemo(() => {
    if (showEmptyPreview) return [];
    const sorted = [...items]
      .filter((item) => !isRequestExpired(item, nowMs))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    return urgencyFilter
      ? sorted.filter((item) => item.urgency === urgencyFilter)
      : sorted;
  }, [items, showEmptyPreview, urgencyFilter, nowMs]);

  // Dynamically group by real local day label preserving newest-first order
  const grouped = useMemo(() => {
    const map = new Map<string, PreviewRequestItem[]>();
    for (const item of visibleItems) {
      const label = getDayGroupLabel(item.createdAt, nowMs);
      const list = map.get(label) ?? [];
      list.push(item);
      map.set(label, list);
    }
    return Array.from(map.entries()).map(([label, rows]) => ({ label, rows }));
  }, [visibleItems, nowMs]);

  const activeRequest = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [selectedId, items]
  );

  // Active Handoff Banner: surfaces an active claimed handoff the user is part of
  const activeHandoff = useMemo(() => {
    if (showEmptyPreview) return null;
    return (
      items.find(
        (item) =>
          item.status === "claimed" &&
          (item.isOwn || item.claimedBy === "You")
      ) ?? null
    );
  }, [items, showEmptyPreview]);

  const isSplit = Boolean(activeRequest);

  async function handleActionClick(item: PreviewRequestItem) {
    // Own request -> open requester Manage preview right inside /feed
    if (item.isOwn) {
      setSelectedId(item.id);
      setPinValue("");
      setPinError(null);
      return;
    }

    if (item.status === "completed") {
      toast.success("This handoff is already completed.");
      return;
    }

    if (item.status === "open") {
      if (liveUserId) {
        if (actionBusy) return;
        setActionBusy(true);
        try {
          const backend = getBackendClient();
          const { data, error } = await backend.rpc("claim_request", {
            p_request_id: item.id,
          });
          if (error) {
            toast.error(error.message || "Could not claim this request.");
            return;
          }
          if (data !== true) {
            toast.error("Already claimed by another student or expired.");
            await loadLiveFeed(liveUserId);
            return;
          }
          await loadLiveFeed(liveUserId);
          toast.success(`Claimed "${item.title}"`);
        } finally {
          setActionBusy(false);
        }
      } else {
        const next = items.map((row) =>
          row.id === item.id
            ? { ...row, status: "claimed" as const, claimedBy: "You" }
            : row
        );
        setItems(next);
        savePreviewRequests(next);
        pushNotification(
          `You claimed "${item.title}"`,
          `Meetup note unlocked for ${item.requesterName}. Open Chat if you need to coordinate.`,
          "/chat"
        );
        toast.success(`Claimed "${item.title}"`);
      }
    }

    setSelectedId(item.id);
    setPinValue("");
    setPinError(null);
    setFailedAttempts(0);
  }

  function handleClosePanel() {
    setSelectedId(null);
    setPinValue("");
    setPinError(null);
  }

  async function handleReleaseClaim() {
    if (!activeRequest) return;
    if (liveUserId) {
      if (actionBusy) return;
      setActionBusy(true);
      try {
        const backend = getBackendClient();
        const { data, error } = await backend.rpc("release_request", {
          p_request_id: activeRequest.id,
        });
        if (error || data !== true) {
          toast.error(error?.message || "Could not release this claim.");
          return;
        }
        await loadLiveFeed(liveUserId);
        toast("Claim released — request is back on the feed.");
        handleClosePanel();
      } finally {
        setActionBusy(false);
      }
      return;
    }

    const next = items.map((row) =>
      row.id === activeRequest.id
        ? { ...row, status: "open" as const, claimedBy: null }
        : row
    );
    setItems(next);
    savePreviewRequests(next);
    toast("Claim released — request is back on the feed.");
    handleClosePanel();
  }

  async function handleVerifyPin(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRequest) return;

    if (pinValue.length !== 4) {
      setPinError("Enter all 4 digits from the requester.");
      setShakeKey((k) => k + 1);
      return;
    }

    if (liveUserId) {
      if (actionBusy) return;
      setActionBusy(true);
      try {
        const backend = getBackendClient();
        const { data, error } = await backend.rpc("verify_handoff_pin", {
          p_request_id: activeRequest.id,
          p_pin: pinValue,
        });
        if (error) {
          setPinError(error.message || "Could not verify PIN.");
          return;
        }
        const result = data as {
          ok?: boolean;
          error?: string;
          attempts_remaining?: number;
        } | null;
        if (!result?.ok) {
          const remainingNote =
            typeof result?.attempts_remaining === "number" &&
            result.attempts_remaining > 0
              ? ` (${result.attempts_remaining} attempts left before cooldown)`
              : "";
          setPinError(`${result?.error || "Incorrect PIN"}${remainingNote}`);
          setShakeKey((k) => k + 1);
          setPinValue("");
          return;
        }
        await loadLiveFeed(liveUserId);
        toast.success("Handoff verified and completed.");
        handleClosePanel();
      } finally {
        setActionBusy(false);
      }
      return;
    }

    if (pinValue !== activeRequest.pinCode) {
      const next = failedAttempts + 1;
      setFailedAttempts(next);
      setPinError(
        `Wrong PIN. Try again (${Math.max(0, 5 - next)} attempts left before cooldown).`
      );
      setShakeKey((k) => k + 1);
      setPinValue("");
      return;
    }

    const next = items.map((row) =>
      row.id === activeRequest.id
        ? { ...row, status: "completed" as const }
        : row
    );
    setItems(next);
    savePreviewRequests(next);
    pushNotification(
      "Handoff completed",
      `Verified "${activeRequest.title}" with Safety PIN. Chat is now closed.`,
      "/chat"
    );
    toast.success("Handoff verified and completed.");
    handleClosePanel();
  }

  async function copyPin(pin: string, id: number) {
    try {
      await navigator.clipboard.writeText(pin);
      setCopiedId(id);
      toast.success("Safety PIN copied.");
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      toast.error("Could not copy automatically.");
    }
  }

  return (
    <AppShell borderless>
      <div className="min-h-[calc(100vh-3.5rem)] w-full px-6 py-8 sm:px-10 md:px-14 lg:px-16">
        <div
          className={`mx-auto flex flex-col gap-10 transition-[max-width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] lg:flex-row lg:items-start ${
            isSplit ? "max-w-[1260px]" : "max-w-[820px]"
          }`}
        >
          {/* LEFT / MAIN PANE: Broad, Borderless Activity Timeline */}
          <motion.section
            layout
            transition={{ duration: 0.34, ease: EASE_OUT }}
            className="min-w-0 flex-1"
            onMouseLeave={() => setHoveredId(null)}
          >
            <header className="flex flex-wrap items-start justify-between gap-4 pb-8">
              <div>
                <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[#09090B] dark:text-white leading-tight">
                  Activity
                </h1>
                <p className="mt-1 text-[14px] text-zinc-500 dark:text-zinc-400">
                  Live requests from students around your campus.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1 shrink-0">
                <div
                  role="group"
                  aria-label="Filter by urgency"
                  className="inline-flex items-center rounded-xl bg-zinc-100/90 p-1 dark:bg-zinc-900"
                >
                  {(["urgent", "today", "flexible"] as Urgency[]).map((key) => {
                    const active = urgencyFilter === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setUrgencyFilter((prev) =>
                            prev === key ? null : key
                          )
                        }
                        className={`relative rounded-lg px-3 py-1 text-[12.5px] font-medium transition-colors duration-150 cursor-pointer ${
                          active
                            ? "text-[#09090B] dark:text-white"
                            : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="feed-urgency-pill"
                            transition={{ duration: 0.2, ease: EASE_OUT }}
                            className="absolute inset-0 rounded-lg bg-white shadow-[0_1px_2px_rgba(9,9,11,0.08)] dark:bg-zinc-800"
                          />
                        )}
                        <span className="relative z-10">
                          {URGENCY_META[key].label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowEmptyPreview((prev) => !prev);
                    setSelectedId(null);
                  }}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-[12px] font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-[#09090B] dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  {showEmptyPreview ? "Show feed" : "Empty"}
                </button>
              </div>
            </header>

            {activeHandoff && selectedId !== activeHandoff.id && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/90 bg-emerald-50/70 px-4 py-3 dark:border-emerald-900/70 dark:bg-emerald-950/35"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-emerald-950 dark:text-emerald-100 truncate">
                      {activeHandoff.isOwn
                        ? `Your request was claimed by ${activeHandoff.claimedBy ?? "a classmate"}`
                        : `Active handoff: ${activeHandoff.title}`}
                    </p>
                    <p className="text-[11.5px] text-emerald-900/80 dark:text-emerald-300/85 truncate">
                      {activeHandoff.isOwn
                        ? "Share your 4-digit Safety PIN in person when they arrive."
                        : "Enter the requester's 4-digit Safety PIN to complete this handoff."}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={`/chat?request=${activeHandoff.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-300/80 bg-white px-2.5 text-[11.5px] font-medium text-emerald-900 transition-colors hover:bg-emerald-50 dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-200 dark:hover:bg-zinc-800"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Chat</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleActionClick(activeHandoff)}
                    className="inline-flex h-8 items-center rounded-lg bg-[#09090B] px-3 text-[11.5px] font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                  >
                    {activeHandoff.isOwn ? "View PIN" : "Verify PIN"}
                  </button>
                </div>
              </motion.div>
            )}

            {visibleItems.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: EASE_OUT }}
                className="flex flex-col items-center justify-center py-20 text-center"
              >
                <EmptyCampusIllustration />
                <h2 className="mt-6 text-[18px] font-semibold tracking-[-0.02em] text-zinc-800 dark:text-zinc-100">
                  Nothing brewing
                </h2>
                <p className="mt-1.5 max-w-[300px] text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Nobody needs a charger right now. Suspiciously peaceful.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowEmptyPreview(false);
                    setUrgencyFilter(null);
                  }}
                  className="mt-6 rounded-full bg-[#09090B] px-5 py-2 text-[13px] font-medium text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.97] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                >
                  Show all requests
                </button>
              </motion.div>
            ) : (
              <div className="space-y-9">
                {grouped.map((group) => (
                  <div key={group.label}>
                    <div className="mb-5 flex items-center gap-4">
                      <div className="h-px flex-1 bg-zinc-100 dark:bg-zinc-900" />
                      <span className="text-[11px] font-semibold tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                        {group.label}
                      </span>
                      <div className="h-px flex-1 bg-zinc-100 dark:bg-zinc-900" />
                    </div>

                    <div className="relative">
                      {group.rows.map((item, idx) => {
                        const isLast = idx === group.rows.length - 1;
                        const isHovered = hoveredId === item.id;
                        const isActive = selectedId === item.id;
                        const urgency = URGENCY_META[item.urgency];
                        const UrgencyIcon = urgency.icon;

                        return (
                          <div
                            key={item.id}
                            onMouseEnter={() => setHoveredId(item.id)}
                            className={`group relative flex items-center justify-between gap-4 rounded-2xl px-3 py-3.5 transition-colors duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                              isActive
                                ? "bg-zinc-100/80 dark:bg-zinc-900"
                                : isHovered
                                  ? "bg-zinc-50/90 dark:bg-zinc-900/55"
                                  : "bg-transparent"
                            }`}
                          >
                            {!isLast && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute left-[31px] top-[56px] bottom-[-16px] w-px bg-zinc-200/75 dark:bg-zinc-800"
                              />
                            )}

                            <div className="flex min-w-0 flex-1 items-center gap-4">
                              <div className="relative shrink-0">
                                <span
                                  className={`flex h-10 w-10 items-center justify-center rounded-full text-[12px] font-semibold tracking-[-0.01em] ${item.avatarTone}`}
                                >
                                  {item.initials}
                                </span>

                                <span
                                  title={`${urgency.label} urgency`}
                                  className={`absolute -bottom-0.5 -right-0.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border ring-2 ring-white dark:ring-[#09090B] ${urgency.badgeClass}`}
                                >
                                  <UrgencyIcon
                                    className="h-2.5 w-2.5"
                                    strokeWidth={2.4}
                                  />
                                </span>
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[14.5px] leading-snug text-zinc-500 dark:text-zinc-400">
                                  <span className="font-semibold text-[#09090B] dark:text-zinc-100">
                                    {item.requesterName}
                                  </span>{" "}
                                  <span>{item.actionVerb}</span>{" "}
                                  <span className="font-semibold text-[#09090B] dark:text-zinc-100">
                                    {item.title}
                                  </span>
                                </p>

                                <div
                                  className={`flex items-center gap-3 overflow-hidden transition-[max-height,opacity,margin] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                                    isHovered || isActive
                                      ? "mt-1 max-h-6 opacity-100"
                                      : "mt-0 max-h-0 opacity-0"
                                  }`}
                                >
                                  <span className="inline-flex min-w-0 items-center gap-1 text-[12.5px] font-medium text-zinc-500 dark:text-zinc-400">
                                    <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                                    <span className="truncate">
                                      {item.roughLocation}
                                    </span>
                                  </span>
                                  <span className="text-[12px] text-zinc-300 dark:text-zinc-700">
                                    •
                                  </span>
                                  <span className="shrink-0 text-[12px] text-zinc-400 dark:text-zinc-500">
                                    {urgency.label}
                                  </span>
                                  {item.status === "open" && nowMs !== undefined && (
                                    <>
                                      <span className="text-[12px] text-zinc-300 dark:text-zinc-700">
                                        •
                                      </span>
                                      <span className="shrink-0 text-[12px] text-zinc-400 tabular-nums">
                                        {formatExpiryRemaining(item.createdAt, nowMs)}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="relative flex h-8 min-w-[104px] shrink-0 items-center justify-end">
                              <span
                                className={`whitespace-nowrap text-[13px] text-zinc-400 dark:text-zinc-500 tabular-nums transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                                  isHovered || isActive
                                    ? "pointer-events-none opacity-0 translate-x-1"
                                    : "opacity-100 translate-x-0"
                                }`}
                              >
                                {formatRelativeTime(item.createdAt, nowMs)}
                              </span>

                              <div
                                className={`absolute right-0 flex items-center transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                                  isHovered || isActive
                                    ? "opacity-100 translate-x-0"
                                    : "pointer-events-none opacity-0 translate-x-1.5"
                                }`}
                              >
                                {item.status === "completed" ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[12px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                    Done
                                  </span>
                                ) : item.isOwn ? (
                                  <button
                                    type="button"
                                    onClick={() => handleActionClick(item)}
                                    className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-zinc-800 transition-[background-color,transform] duration-150 hover:bg-zinc-100 active:scale-[0.96] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    Manage
                                  </button>
                                ) : item.status === "claimed" ? (
                                  <button
                                    type="button"
                                    onClick={() => handleActionClick(item)}
                                    className="rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-[12.5px] font-semibold text-emerald-700 transition-[background-color,transform] duration-150 hover:bg-emerald-100 active:scale-[0.96] dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-400 cursor-pointer"
                                  >
                                    Claimed
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleActionClick(item)}
                                    className="rounded-full bg-[#09090B] px-4 py-1.5 text-[12.5px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.96] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                                  >
                                    Claim
                                  </button>
                                )}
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
          </motion.section>

          {/* RIGHT PANE: Either In-Page Manage Preview (own post) OR OTP Verification (classmate's post) */}
          <AnimatePresence mode="popLayout">
            {activeRequest && (
              <motion.aside
                key={`side-${activeRequest.id}`}
                initial={{ opacity: 0, x: 24, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 20, scale: 0.985 }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
                className="w-full shrink-0 lg:sticky lg:top-20 lg:w-[416px]"
              >
                {activeRequest.isOwn ? (
                  /* Requester Manage Preview right inside /feed */
                  <div className="min-w-0 rounded-[24px] border border-zinc-200/90 bg-white p-6 shadow-[0_20px_50px_-24px_rgba(9,9,11,0.14),0_1px_3px_rgba(9,9,11,0.04)] dark:border-zinc-800 dark:bg-[#111113]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-[12.5px] font-medium">
                        <span className="inline-flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200">
                          <span
                            className={`h-2 w-2 rounded-full ${STATUS_DOT[activeRequest.status].dot}`}
                          />
                          {STATUS_DOT[activeRequest.status].label}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        <span className={URGENCY_META[activeRequest.urgency].textClass}>
                          {URGENCY_META[activeRequest.urgency].label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleClosePanel}
                        aria-label="Close preview"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <h2 className="mt-4 break-words [overflow-wrap:anywhere] text-[18px] font-semibold tracking-[-0.02em] leading-snug text-[#09090B] dark:text-white">
                      {activeRequest.title}
                    </h2>

                    <div className="mt-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                        Description
                      </p>
                      <div
                        className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-zinc-700 dark:text-zinc-300 [&_blockquote]:border-l-2 [&_blockquote]:border-zinc-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_ul]:list-disc [&_ul]:pl-5"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeRichText(activeRequest.descriptionHtml),
                        }}
                      />
                    </div>

                    <div className="mt-4 flex items-start gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                        {activeRequest.roughLocation}
                      </span>
                    </div>

                    <div className="mt-3 rounded-xl border border-zinc-200/80 bg-zinc-50/75 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">
                        <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Private Meetup Note</span>
                      </div>
                      <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                        {activeRequest.meetupNote}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
                      <div>
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                          Your Safety PIN
                        </p>
                        <p className="font-mono text-[22px] font-bold tracking-[0.22em] text-[#09090B] dark:text-white tabular-nums leading-tight">
                          {activeRequest.pinCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyPin(activeRequest.pinCode, activeRequest.id)}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[12.5px] font-medium text-[#09090B] transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {copiedId === activeRequest.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-zinc-500" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    {activeRequest.claimedBy && (
                      <Link
                        href={`/chat?request=${activeRequest.id}`}
                        className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#09090B] text-[13px] font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>Chat with {activeRequest.claimedBy}</span>
                      </Link>
                    )}

                    <p className="mt-3 text-center text-[12px] text-zinc-400">
                      {activeRequest.claimedBy
                        ? `Claimed by ${activeRequest.claimedBy} — share PIN in person only.`
                        : "Waiting for a classmate to claim this request."}
                    </p>
                  </div>
                ) : (
                  /* Helper OTP Verification Panel */
                  <div className="min-w-0 rounded-[24px] border border-zinc-200/90 bg-white p-7 shadow-[0_20px_50px_-24px_rgba(9,9,11,0.14),0_1px_3px_rgba(9,9,11,0.04)] dark:border-zinc-800 dark:bg-[#111113]">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="text-[20px] font-semibold tracking-[-0.025em] text-[#09090B] dark:text-white">
                          PIN Verification
                        </h2>
                        <p className="mt-1 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                          Enter the 4-digit code from{" "}
                          <span className="font-semibold text-[#09090B] dark:text-white">
                            {activeRequest.requesterName}
                          </span>
                          .
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleClosePanel}
                        aria-label="Close verification panel"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <form onSubmit={handleVerifyPin} className="mt-8">
                      <p className="text-center text-[13px] font-medium text-zinc-500 dark:text-zinc-400">
                        Step 1 of 1: Confirm handoff in person
                      </p>

                      <motion.div
                        key={shakeKey}
                        className={`mt-5 flex justify-center ${
                          pinError ? "animate-shake" : ""
                        }`}
                      >
                        <OTPInput
                          maxLength={4}
                          value={pinValue}
                          onChange={(val) => {
                            setPinValue(val.replace(/\D/g, ""));
                            if (pinError) setPinError(null);
                          }}
                          containerClassName="flex items-center gap-3"
                          render={({ slots }) => (
                            <>
                              {slots.map((slot, idx) => (
                                <PinSlot key={idx} {...slot} />
                              ))}
                            </>
                          )}
                        />
                      </motion.div>

                      <p
                        className={`mt-5 text-center text-[12.5px] ${
                          pinError
                            ? "font-medium text-rose-600 dark:text-rose-400"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {pinError ? (
                          pinError
                        ) : (
                          <>
                            Preview PIN for testing:{" "}
                            <span className="font-mono font-semibold text-[#09090B] dark:text-white tabular-nums">
                              {activeRequest.pinCode}
                            </span>
                          </>
                        )}
                      </p>

                      <div className="mt-6 space-y-2.5">
                        <button
                          type="submit"
                          className="flex h-11 w-full items-center justify-center rounded-xl bg-[#09090B] text-[13.5px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.985] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                        >
                          Verify PIN
                        </button>

                        <Link
                          href={`/chat?request=${activeRequest.id}`}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white text-[13px] font-medium text-[#09090B] transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:hover:bg-zinc-900"
                        >
                          <MessageCircle className="h-4 w-4 text-zinc-500" />
                          <span>Message {activeRequest.requesterName}</span>
                        </Link>

                        <button
                          type="button"
                          onClick={handleReleaseClaim}
                          className="flex h-10 w-full items-center justify-between rounded-xl bg-zinc-50 px-4 text-[12.5px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-[#09090B] dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                        >
                          <span>Release Claim</span>
                          <span className="text-[11.5px] text-zinc-400 tabular-nums">
                            4h window
                          </span>
                        </button>
                      </div>
                    </form>

                    <div className="mt-6 border-t border-zinc-100 pt-5 space-y-4 dark:border-zinc-800">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                          Request
                        </p>
                        <p className="mt-1 break-words [overflow-wrap:anywhere] text-[14px] font-semibold text-[#09090B] dark:text-white">
                          {activeRequest.title}
                        </p>
                        <div
                          className="mt-1 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400 [&_blockquote]:border-l-2 [&_blockquote]:border-zinc-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_ul]:list-disc [&_ul]:pl-5"
                          dangerouslySetInnerHTML={{
                            __html: sanitizeRichText(
                              activeRequest.descriptionHtml
                            ),
                          }}
                        />
                      </div>

                      <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/75 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">
                          <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                          <span>Private Meetup Note</span>
                        </div>
                        <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {activeRequest.meetupNote}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex min-w-0 items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                          <span className="truncate">
                            {activeRequest.roughLocation}
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Verified
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </motion.aside>
            )}
          </AnimatePresence>
        </div>
      </div>
    </AppShell>
  );
}
