"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { OTPInput, SlotProps } from "input-otp";
import { toast } from "sonner";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flag,
  Flame,
  Leaf,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyFeedArtwork } from "@/components/EmptyStateArtwork";
import { ReportRequestModal } from "@/components/ReportRequestModal";
import { FeedSkeleton } from "@/components/Skeletons";
import { getBackendClient } from "@/lib/backend";
import { ensureProfileExists } from "@/lib/ensure-profile";
import { getFriendlyErrorMessage } from "@/lib/errors";
import { getPeerProfileHref } from "@/lib/peer-profiles";
import { readSwrCache, writeSwrCache } from "@/lib/swr-cache";
import { HelpRequest } from "@/lib/types";
import {
  DEFAULT_PREVIEW_REQUESTS,
  formatExpiryRemaining,
  formatRelativeTime,
  getDayGroupLabel,
  getInitials,
  isRequestExpired,
  loadPreviewRequests,
  previewDelay,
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
      "bg-[#DC2626] text-white border-[#DC2626]",
    textClass: "text-[#DC2626] dark:text-[#F87171]",
  },
  today: {
    label: "Today",
    icon: Clock,
    badgeClass:
      "bg-[#D97706] text-white border-[#D97706]",
    textClass: "text-[#B45309] dark:text-[#F59E0B]",
  },
  flexible: {
    label: "Flexible",
    icon: Leaf,
    badgeClass:
      "bg-[#EFECE4] text-[#4A4642] border-[#DDD8D0] dark:bg-[#2A2420] dark:text-[#D6CFC7] dark:border-[#3A322D]",
    textClass: "text-[#4B4743] dark:text-[#B8B1A9]",
  },
};

const STATUS_DOT = {
  open: { label: "Open", dot: "bg-[#16A34A] dark:bg-[#22C55E]" },
  claimed: { label: "Claimed", dot: "bg-[#D97706] dark:bg-[#F59E0B]" },
  completed: { label: "Done", dot: "bg-[#16A34A] dark:bg-[#22C55E]" },
} as const;

function PinSlot(props: SlotProps) {
  return (
    <div
      className={`relative flex h-[56px] w-[56px] items-center justify-center rounded-2xl border-[1.5px] bg-[#FCFBF9] text-xl font-bold text-[#0D0D0D] tabular-nums transition-[border-color,box-shadow,background-color] duration-150 dark:bg-[#211D1A] dark:text-[#FCFBF9] ${
        props.isActive
          ? "border-[#E5390D] bg-white ring-[3px] ring-[#E5390D]/18 dark:bg-[#171412]"
          : "border-[#DDD8D0] hover:border-[#C2BCB2] dark:border-[#3A322D] dark:hover:border-[#4F453E]"
      }`}
    >
      {props.char !== null ? (
        <span>{props.char}</span>
      ) : props.hasFakeCaret ? (
        <span className="h-5 w-0.5 animate-pulse bg-[#E5390D]" />
      ) : null}
    </div>
  );
}

export default function FeedPage() {
  const [items, setItems] = useState<PreviewRequestItem[]>(
    DEFAULT_PREVIEW_REQUESTS
  );
  const [urgencyFilter, setUrgencyFilter] = useState<Urgency | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [handoffsModalOpen, setHandoffsModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    id: number;
    title: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState<number | undefined>(() =>
    typeof window !== "undefined" ? Date.now() : undefined
  );

  // OTP panel state (only used when viewing/claiming someone else's request)
  const [pinValue, setPinValue] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [pinFailures, setPinFailures] = useState<Record<number, number>>({});
  const [pinLockUntil, setPinLockUntil] = useState<Record<number, number>>({});

  // Live Amplify Gen 3 mode state
  const [liveUserId, setLiveUserId] = useState<string | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const liveLimitRef = useRef(20);
  const [hasMoreLive, setHasMoreLive] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const actionBusy = busyAction !== null;

  const loadLiveFeed = useCallback(
    async (
      userId: string,
      options?: { includeHousekeeping?: boolean; limit?: number }
    ) => {
      const backend = getBackendClient();
      const targetLimit = options?.limit ?? liveLimitRef.current;
      if (options?.includeHousekeeping) {
        await backend.rpc("release_stale_claims");
      }

      const { data: reqData, error, count } = await backend
        .from("requests")
        .select(
          "id, school_id, requester_id, helper_id, title, description, rough_location, urgency, status, expires_at, created_at, claimed_at, claim_expires_at, completed_at, profiles!requests_requester_id_fkey(full_name), helper:profiles!requests_helper_id_fkey(full_name)",
          { count: "exact" }
        )
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
        .range(0, targetLimit - 1);

      if (error || !reqData) {
        if (error) {
          toast.error("Could not load campus requests. Please refresh.");
        }
        return;
      }
      const rows = reqData as FeedDbRow[];
      setHasMoreLive(typeof count === "number" ? count > rows.length : false);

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

    const mapped: PreviewRequestItem[] = rows
      .filter((r) => r.status !== "cancelled")
      .filter((r) => !reportedIds.has(r.id))
      .filter(
        (r) =>
          r.requester_id === userId ||
          r.helper_id === userId ||
          !hiddenUserIds.has(r.requester_id)
      )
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
          requesterId: r.requester_id,
          helperId: r.helper_id ?? undefined,
          claimedBy:
            r.helper_id === userId
              ? "You"
              : r.helper_id
                ? readJoinedName(r.helper, "Classmate")
                : null,
          pinCode: pinMap.get(r.id) ?? "",
          createdAt: r.created_at,
          expiresAt: r.expires_at,
        };
      });

    setItems(mapped);
    writeSwrCache(`goodturn_swr_feed_${userId}`, mapped);
    },
    []
  );

  // Detect live Amplify Gen 3 session; otherwise keep preview-store sync
  useEffect(() => {
    let active = true;
    let pollId: number | undefined;
    let unsubPreview: (() => void) | undefined;
    let activeUserId: string | null = null;

    const onFocus = () => {
      if (active && activeUserId) {
        void loadLiveFeed(activeUserId, { includeHousekeeping: true });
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
          const cached = readSwrCache<PreviewRequestItem[]>(
            `goodturn_swr_feed_${user.id}`
          );
          if (cached && cached.length > 0) {
            setItems(cached);
          } else {
            setLoadingLive(true);
          }
          try {
            await ensureProfileExists(backend, user);
            if (!active) return;
            await loadLiveFeed(user.id, { includeHousekeeping: true });
          } finally {
            if (active) setLoadingLive(false);
          }
          pollId = window.setInterval(() => {
            if (
              active &&
              activeUserId &&
              document.visibilityState === "visible"
            ) {
              void loadLiveFeed(activeUserId, { includeHousekeeping: true });
            }
          }, 15_000);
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
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Deep-link focus from top search bar
  useEffect(() => {
    const syncFocusFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const focusParam = params.get("focus");
      if (focusParam) {
        const idNum = Number(focusParam);
        if (Number.isFinite(idNum)) setSelectedId(idNum);
      }
    };
    const onCustomFocus = (e: Event) => {
      const idNum = Number((e as CustomEvent<number>).detail);
      if (Number.isFinite(idNum)) setSelectedId(idNum);
    };
    syncFocusFromUrl();
    window.addEventListener("popstate", syncFocusFromUrl);
    window.addEventListener("goodturn-focus-request", onCustomFocus);
    return () => {
      window.removeEventListener("popstate", syncFocusFromUrl);
      window.removeEventListener("goodturn-focus-request", onCustomFocus);
    };
  }, []);

  // If a deep-linked ?focus=<id> request isn't in the newest paged rows, fetch it directly
  useEffect(() => {
    if (!liveUserId || !selectedId) return;
    if (items.some((item) => item.id === selectedId)) return;

    let active = true;
    const targetId = selectedId;
    const userId = liveUserId;

    async function fetchFocusedRequest() {
      const backend = getBackendClient();
      const { data, error } = await backend
        .from("requests")
        .select(
          "id, school_id, requester_id, helper_id, title, description, rough_location, urgency, status, expires_at, created_at, claimed_at, claim_expires_at, completed_at, profiles!requests_requester_id_fkey(full_name), helper:profiles!requests_helper_id_fkey(full_name)"
        )
        .eq("id", targetId)
        .neq("status", "cancelled")
        .maybeSingle();

      if (!active || error || !data) return;
      const r = data as FeedDbRow;
      let pinCode = "";
      let meetupNote = "";

      if (
        r.requester_id === userId &&
        (r.status === "open" || r.status === "claimed")
      ) {
        const { data: pinData } = await backend
          .from("request_pins")
          .select("pin_code")
          .eq("request_id", r.id)
          .maybeSingle();
        pinCode = (pinData as { pin_code?: string } | null)?.pin_code ?? "";
      }

      if (
        r.status === "claimed" &&
        (r.requester_id === userId || r.helper_id === userId)
      ) {
        const { data: noteData } = await backend
          .from("request_handoff_details")
          .select("meetup_note")
          .eq("request_id", r.id)
          .maybeSingle();
        meetupNote =
          (noteData as { meetup_note?: string } | null)?.meetup_note ?? "";
      }

      if (!active) return;
      const requesterName = readJoinedName(r.profiles, "Classmate");
      const status =
        r.status === "completed"
          ? "completed"
          : r.status === "claimed"
            ? "claimed"
            : "open";
      const fetched: PreviewRequestItem = {
        id: r.id,
        title: r.title,
        descriptionHtml: r.description,
        roughLocation: r.rough_location,
        meetupNote,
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
        requesterId: r.requester_id,
        helperId: r.helper_id ?? undefined,
        claimedBy:
          r.helper_id === userId
            ? "You"
            : r.helper_id
              ? readJoinedName(r.helper, "Classmate")
              : null,
        pinCode,
        createdAt: r.created_at,
        expiresAt: r.expires_at,
      };

      setItems((prev) =>
        prev.some((item) => item.id === fetched.id) ? prev : [...prev, fetched]
      );
    }

    void fetchFocusedRequest();
    return () => {
      active = false;
    };
  }, [liveUserId, selectedId, items]);

  // Close open preview or handoffs modal on Escape
  useEffect(() => {
    if (!selectedId && !handoffsModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (handoffsModalOpen) setHandoffsModalOpen(false);
        else setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, handoffsModalOpen]);

  const visibleItems = useMemo(() => {
    const sorted = [...items]
      .filter((item) => !isRequestExpired(item, nowMs))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    return urgencyFilter
      ? sorted.filter((item) => item.urgency === urgencyFilter)
      : sorted;
  }, [items, urgencyFilter, nowMs]);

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

  // Active Handoffs Banner: only surface handoffs involving the signed-in user
  const claimedRequests = useMemo(() => {
    return items
      .filter(
        (item) =>
          item.status === "claimed" &&
          (item.isOwn ||
            (liveUserId
              ? item.helperId === liveUserId
              : item.claimedBy === "You"))
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [items, liveUserId]);

  const isSplit = Boolean(activeRequest);

  function handleRowSelect(item: PreviewRequestItem) {
    setSelectedId((prev) => (prev === item.id ? null : item.id));
    setPinValue("");
    setPinError(null);
  }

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
        setBusyAction(`claim-${item.id}`);
        try {
          const backend = getBackendClient();
          const { data, error } = await backend.rpc("claim_request", {
            p_request_id: item.id,
          });
          if (error) {
            toast.error(
              getFriendlyErrorMessage(error, "Could not claim this request.")
            );
            return;
          }
          if (data !== true) {
            toast.error("Already claimed by another student or expired.");
            await loadLiveFeed(liveUserId);
            return;
          }
          await loadLiveFeed(liveUserId);
          void fetch("/api/email/handoff", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ requestId: item.id, event: "claimed" }),
            keepalive: true,
          }).catch(() => undefined);
          toast.success(`Claimed "${item.title}"`);
        } finally {
          setBusyAction(null);
        }
      } else {
        if (actionBusy) return;
        setBusyAction(`claim-${item.id}`);
        await previewDelay(850);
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
        setBusyAction(null);
        toast.success(`Claimed "${item.title}"`);
      }
    }

    setSelectedId(item.id);
    setPinValue("");
    setPinError(null);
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
      setBusyAction("release");
      try {
        const backend = getBackendClient();
        const { data, error } = await backend.rpc("release_request", {
          p_request_id: activeRequest.id,
        });
        if (error || data !== true) {
          toast.error(
            getFriendlyErrorMessage(error, "Could not release this claim.")
          );
          return;
        }
        await loadLiveFeed(liveUserId);
        toast("Claim released — request is back on the feed.");
        handleClosePanel();
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (actionBusy) return;
    setBusyAction("release");
    await previewDelay(800);
    const next = items.map((row) =>
      row.id === activeRequest.id
        ? { ...row, status: "open" as const, claimedBy: null }
        : row
    );
    setItems(next);
    savePreviewRequests(next);
    setBusyAction(null);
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
      setBusyAction("verify");
      try {
        const backend = getBackendClient();
        const { data, error } = await backend.rpc("verify_handoff_pin", {
          p_request_id: activeRequest.id,
          p_pin: pinValue,
        });
        if (error) {
          setPinError(
            getFriendlyErrorMessage(error, "Could not verify PIN.")
          );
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
        void fetch("/api/email/handoff", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requestId: activeRequest.id, event: "completed" }),
          keepalive: true,
        }).catch(() => undefined);
        toast.success("Handoff verified and completed.");
        handleClosePanel();
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (actionBusy) return;
    const reqId = activeRequest.id;
    const lockUntil = pinLockUntil[reqId] ?? 0;
    const now = Date.now();
    if (lockUntil > now) {
      const minutesLeft = Math.max(1, Math.ceil((lockUntil - now) / 60_000));
      setPinError(
        `Too many wrong PIN attempts. Try again in ${minutesLeft} ${minutesLeft === 1 ? "minute" : "minutes"}.`
      );
      setShakeKey((k) => k + 1);
      setPinValue("");
      return;
    }

    setBusyAction("verify");
    await previewDelay(850);
    if (pinValue !== activeRequest.pinCode) {
      const priorFailures = lockUntil > 0 && lockUntil <= now ? 0 : (pinFailures[reqId] ?? 0);
      const next = priorFailures + 1;
      if (next >= 5) {
        const cooldownMs = 5 * 60_000;
        setPinFailures((prev) => ({ ...prev, [reqId]: 0 }));
        setPinLockUntil((prev) => ({ ...prev, [reqId]: Date.now() + cooldownMs }));
        setPinError("Too many wrong PIN attempts. Locked for 5 minutes.");
      } else {
        setPinFailures((prev) => ({ ...prev, [reqId]: next }));
        setPinLockUntil((prev) => ({ ...prev, [reqId]: 0 }));
        setPinError(
          `Wrong PIN. Try again (${5 - next} ${5 - next === 1 ? "attempt" : "attempts"} left before cooldown).`
        );
      }
      setShakeKey((k) => k + 1);
      setPinValue("");
      setBusyAction(null);
      return;
    }

    setPinFailures((prev) => ({ ...prev, [reqId]: 0 }));
    setPinLockUntil((prev) => ({ ...prev, [reqId]: 0 }));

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
    setBusyAction(null);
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
      <div className="min-h-[calc(100vh-3.5rem)] w-full overflow-x-clip px-4 py-7 sm:px-10 md:px-14 lg:px-16">
        <div
          className={`mx-auto flex flex-col gap-10 transition-[max-width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] lg:flex-row lg:items-start ${
            isSplit ? "max-w-[820px] lg:max-w-[1260px]" : "max-w-[820px]"
          }`}
        >
          {/* LEFT / MAIN PANE: Broad, Borderless Activity Timeline */}
          <motion.section
            layout
            transition={{ duration: 0.34, ease: EASE_OUT }}
            className="min-w-0 flex-1"
            onMouseLeave={() => setHoveredId(null)}
          >
            <header className="flex flex-wrap items-center justify-between gap-3 pb-6">
              <h1 className="text-[30px] font-extrabold tracking-[-0.035em] text-[#0D0D0D] leading-tight dark:text-[#FCFBF9] sm:text-[36px]">
                Campus feed
              </h1>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filter by urgency"
                  className="inline-flex items-center rounded-full border border-[#E3DFD6] bg-white p-1 dark:border-[#2A2420] dark:bg-[#171412]"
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
                        className={`relative cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors duration-150 ${
                          active
                            ? "text-[#111111]"
                            : "text-[#635E59] hover:text-[#111111] dark:text-[#A8A29C] dark:hover:text-[#FCFBF9]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="feed-urgency-pill"
                            transition={{ duration: 0.2, ease: EASE_OUT }}
                            className="absolute inset-0 rounded-full bg-[#D8FF3E]"
                          />
                        )}
                        <span className="relative z-10">
                          {URGENCY_META[key].label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </header>

            {claimedRequests.length > 0 && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                onClick={() => setHandoffsModalOpen(true)}
                className="mb-7 flex w-full cursor-pointer items-center justify-between gap-4 rounded-[24px] border border-[#E3DFD6] bg-white p-4 text-left shadow-[0_14px_38px_-24px_rgba(17,17,17,0.18)] transition-[border-color,background-color,transform] duration-150 hover:border-[#CFC9BE] hover:bg-[#FAF9F5] active:scale-[0.995] dark:border-[#2A2420] dark:bg-[#171412] dark:hover:border-[#3A322D] dark:hover:bg-[#1D1916]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#D8FF3E] text-[#111111]">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold text-[#0D0D0D] tabular-nums dark:text-[#FCFBF9]">
                      {claimedRequests.length}{" "}
                      {claimedRequests.length === 1
                        ? "active handoff"
                        : "active handoffs"}
                    </p>
                    <p className="truncate text-[12.5px] text-[#635E59] dark:text-[#A8A29C]">
                      {claimedRequests.length === 1
                        ? claimedRequests[0].title
                        : `${claimedRequests[0].title} and ${claimedRequests.length - 1} more`}
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center rounded-full bg-[#F4F1EA] px-3 py-1.5 text-[12px] font-semibold text-[#0D0D0D] dark:bg-[#24201C] dark:text-[#FCFBF9]">
                  <span>View all</span>
                </span>
              </motion.button>
            )}

            {loadingLive ? (
              <FeedSkeleton />
            ) : visibleItems.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: EASE_OUT }}
                className="flex flex-col items-center justify-center px-6 py-20 text-center"
              >
                <EmptyFeedArtwork />
                <h2 className="mt-5 text-[21px] font-extrabold tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                  Nothing brewing
                </h2>
                <p className="mt-1.5 max-w-[310px] text-[14px] leading-relaxed text-[#4B4743] dark:text-[#B8B1A9]">
                  {urgencyFilter
                    ? "No matching requests in this filter right now."
                    : "Nobody needs a charger right now. Suspiciously peaceful."}
                </p>
                {urgencyFilter && (
                  <button
                    type="button"
                    onClick={() => setUrgencyFilter(null)}
                    className="mt-6 cursor-pointer rounded-full bg-[#E5390D] px-6 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(229,57,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#C9300A] active:scale-[0.97]"
                  >
                    Show all requests
                  </button>
                )}
                {hasMoreLive && (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={async () => {
                      if (!liveUserId) return;
                      setLoadingMore(true);
                      try {
                        liveLimitRef.current += 20;
                        await loadLiveFeed(liveUserId);
                      } finally {
                        setLoadingMore(false);
                      }
                    }}
                    className="mt-3 cursor-pointer rounded-full border border-[#E3DFD6] bg-white px-5 py-2 text-[13px] font-semibold text-[#0D0D0D] transition-colors hover:bg-[#F3F0E9] disabled:opacity-60 dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#FCFBF9] dark:hover:bg-[#221D1A]"
                  >
                    {loadingMore ? "Loading" : "Load more requests"}
                  </button>
                )}
              </motion.div>
            ) : (
              <div className="space-y-8">
                {grouped.map((group) => (
                  <div key={group.label}>
                    <div className="mb-3 flex items-center gap-3 px-1">
                      <span className="text-[12px] font-bold tracking-[0.02em] text-[#7D7873] dark:text-[#9A938C]">
                        {group.label.charAt(0) + group.label.slice(1).toLowerCase()}
                      </span>
                      <div className="h-px flex-1 bg-[#E3DFD6] dark:bg-[#2A2420]" />
                    </div>

                    <div className="overflow-hidden rounded-[26px] border border-[#E3DFD6] bg-white divide-y divide-[#F0ECE4] dark:border-[#2A2420] dark:bg-[#171412] dark:divide-[#241F1C]">
                      {group.rows.map((item) => {
                        const isHovered = hoveredId === item.id;
                        const isActive = selectedId === item.id;
                        const urgency = URGENCY_META[item.urgency];
                        const UrgencyIcon = urgency.icon;

                        const showDetails =
                          isHovered || isActive || busyAction === `claim-${item.id}`;

                        return (
                          <div
                            key={item.id}
                            role="button"
                            tabIndex={0}
                            onMouseEnter={() => setHoveredId(item.id)}
                            onClick={() => handleRowSelect(item)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleRowSelect(item);
                              }
                            }}
                            className={`group relative flex cursor-pointer items-center justify-between gap-4 px-5 py-4 transition-colors duration-150 ${
                              isActive
                                ? "bg-[#F6F3EC] dark:bg-[#221D1A]"
                                : isHovered
                                  ? "bg-[#FAF9F5] dark:bg-[#1D1916]"
                                  : "bg-transparent"
                            }`}
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-4">
                              <div className="relative shrink-0">
                                <span
                                  className={`flex h-11 w-11 items-center justify-center rounded-full text-[12.5px] font-bold tracking-[-0.01em] ${item.avatarTone}`}
                                >
                                  {item.initials}
                                </span>

                                <span
                                  title={`${urgency.label} urgency`}
                                  className={`absolute -bottom-0.5 -right-0.5 flex h-[20px] w-[20px] items-center justify-center rounded-full border ring-2 ring-white transition-opacity duration-150 dark:ring-[#171412] ${
                                    showDetails ? "opacity-100" : "opacity-0"
                                  } ${urgency.badgeClass}`}
                                >
                                  <UrgencyIcon
                                    className="h-2.5 w-2.5"
                                    strokeWidth={2.5}
                                  />
                                </span>
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[14.5px] leading-snug text-[#635E59] dark:text-[#A8A29C]">
                                  <Link
                                    href={
                                      item.isOwn
                                        ? "/profile"
                                        : getPeerProfileHref(
                                            item.requesterName,
                                            item.requesterId
                                          )
                                    }
                                    onClick={(e) => e.stopPropagation()}
                                    onKeyDown={(e) => e.stopPropagation()}
                                    className="font-bold text-[#0D0D0D] underline-offset-2 hover:underline dark:text-[#FCFBF9]"
                                  >
                                    {item.requesterName}
                                  </Link>{" "}
                                  <span>{item.actionVerb}</span>{" "}
                                  <span className="font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
                                    {item.title}
                                  </span>
                                </p>

                                {/* Hover-revealed on desktop, tap-revealed on mobile */}
                                <div
                                  className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                                    showDetails
                                      ? "mt-1 grid-rows-[1fr] opacity-100"
                                      : "mt-0 grid-rows-[0fr] opacity-0"
                                  }`}
                                >
                                  <div className="overflow-hidden">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[#7D7873] dark:text-[#9A938C]">
                                      <span className="inline-flex min-w-0 items-center gap-1">
                                        <MapPin className="h-3 w-3 shrink-0 text-[#E5390D]" />
                                        <span className="max-w-[220px] truncate">
                                          {item.roughLocation}
                                        </span>
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span className={`font-semibold ${urgency.textClass}`}>
                                        {urgency.label}
                                      </span>
                                      {item.status === "open" && nowMs !== undefined && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="tabular-nums">
                                            {formatExpiryRemaining(
                                              item.createdAt,
                                              nowMs,
                                              item.expiresAt
                                            )}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="relative flex h-9 min-w-[104px] shrink-0 items-center justify-end">
                              <span
                                className={`whitespace-nowrap text-[12.5px] font-medium text-[#8E8881] tabular-nums transition-[opacity,transform] duration-150 ${
                                  showDetails
                                    ? "pointer-events-none translate-x-1 opacity-0"
                                    : "translate-x-0 opacity-100"
                                }`}
                              >
                                {formatRelativeTime(item.createdAt, nowMs)}
                              </span>

                              <div
                                className={`absolute right-0 flex items-center transition-[opacity,transform] duration-150 ${
                                  showDetails
                                    ? "translate-x-0 opacity-100"
                                    : "pointer-events-none translate-x-1.5 opacity-0"
                                }`}
                              >
                                {item.status === "completed" ? (
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#16A34A]/12 px-3 py-1.5 text-[12px] font-semibold text-[#15803D] dark:bg-[#22C55E]/15 dark:text-[#4ADE80]">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Done
                                  </span>
                                ) : item.isOwn ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleActionClick(item);
                                    }}
                                    className="cursor-pointer whitespace-nowrap rounded-full border-[1.5px] border-[#111111] bg-white px-4 py-1.5 text-[12.5px] font-semibold text-[#111111] transition-[background-color,transform] duration-150 hover:bg-[#F3F0E9] active:scale-[0.96] dark:border-[#FCFBF9]/50 dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2521]"
                                  >
                                    Manage
                                  </button>
                                ) : item.status === "claimed" ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleActionClick(item);
                                    }}
                                    className="cursor-pointer whitespace-nowrap rounded-full bg-[#D97706]/15 px-4 py-1.5 text-[12.5px] font-bold text-[#92400E] transition-[transform] duration-150 hover:bg-[#D97706]/25 active:scale-[0.96] dark:bg-[#F59E0B]/20 dark:text-[#FCD34D]"
                                  >
                                    Claimed
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyAction === `claim-${item.id}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleActionClick(item);
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[#E5390D] px-4 py-1.5 text-[12.5px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#C9300A] active:scale-[0.96] disabled:opacity-70"
                                  >
                                    <span>
                                      {busyAction === `claim-${item.id}`
                                        ? "Claimed"
                                        : "Claim"}
                                    </span>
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
                {liveUserId && hasMoreLive && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={async () => {
                        if (!liveUserId || loadingMore) return;
                        const nextLimit = liveLimitRef.current + 20;
                        setLoadingMore(true);
                        try {
                          liveLimitRef.current = nextLimit;
                          await loadLiveFeed(liveUserId, { limit: nextLimit });
                        } finally {
                          setLoadingMore(false);
                        }
                      }}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E3DFD6] bg-white px-5 py-2 text-[13px] font-semibold text-[#0D0D0D] transition-colors hover:border-[#111111] disabled:opacity-50 dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#FCFBF9] dark:hover:border-[#D8FF3E]"
                    >
                      <span>{loadingMore ? "Loading" : "Load more requests"}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </motion.section>

          {/* RIGHT PANE: Centered modal on phones/tablets, sticky side panel on desktop */}
          <AnimatePresence mode="popLayout">
            {activeRequest && (
              <motion.aside
                key={`side-${activeRequest.id}`}
                initial={{ opacity: 0, y: 12, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.985 }}
                transition={{ duration: 0.24, ease: EASE_OUT }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) handleClosePanel();
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px] lg:static lg:inset-auto lg:z-auto lg:sticky lg:top-20 lg:block lg:w-[416px] lg:shrink-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
              >
                {activeRequest.isOwn ? (
                  /* Requester Manage Preview right inside /feed */
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="max-h-[85vh] w-full max-w-[460px] min-w-0 overflow-y-auto rounded-[28px] border border-[#E3DFD6] bg-white p-6 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.32)] dark:border-[#2A2420] dark:bg-[#171412] lg:max-h-[calc(100vh-6.5rem)] lg:max-w-none lg:shadow-[0_22px_54px_-28px_rgba(17,17,17,0.2)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-[12.5px] font-semibold">
                        <span className="inline-flex items-center gap-1.5 text-[#0D0D0D] dark:text-[#FCFBF9]">
                          <span
                            className={`h-2 w-2 rounded-full ${STATUS_DOT[activeRequest.status].dot}`}
                          />
                          {STATUS_DOT[activeRequest.status].label}
                        </span>
                        <span className="text-[#D5D0C5] dark:text-[#3A322D]">·</span>
                        <span className={URGENCY_META[activeRequest.urgency].textClass}>
                          {URGENCY_META[activeRequest.urgency].label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleClosePanel}
                        aria-label="Close preview"
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <h2 className="mt-4 break-words [overflow-wrap:anywhere] text-[20px] font-extrabold leading-snug tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                      {activeRequest.title}
                    </h2>

                    <div className="mt-4">
                      <p className="text-[11.5px] font-semibold text-[#7D7873] dark:text-[#9A938C]">
                        Description
                      </p>
                      <div
                        className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-[#4A4642] dark:text-[#D1CAC2] [&_ul]:list-disc [&_ul]:pl-5"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeRichText(activeRequest.descriptionHtml),
                        }}
                      />
                    </div>

                    <div className="mt-4 flex items-start gap-2 text-[13.5px] font-medium text-[#4A4642] dark:text-[#D1CAC2]">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E5390D]" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                        {activeRequest.roughLocation}
                      </span>
                    </div>

                    <div className="mt-3 rounded-2xl bg-[#FCFBF9] p-3.5 dark:bg-[#211D1A]">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#4A4642] dark:text-[#D1CAC2]">
                        <Lock className="h-3.5 w-3.5 text-[#111111] dark:text-[#D8FF3E]" />
                        <span>Private meetup note</span>
                      </div>
                      <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-[#4A4642] dark:text-[#D1CAC2]">
                        {activeRequest.meetupNote}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[#111111] px-4 py-3.5 text-white dark:bg-[#26211D]">
                      <div>
                        <p className="text-[11px] font-medium text-[#A8A29C]">
                          Your Safety PIN
                        </p>
                        <p className="font-mono text-[24px] font-bold leading-tight tracking-[0.22em] text-[#D8FF3E] tabular-nums">
                          {activeRequest.pinCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyPin(activeRequest.pinCode, activeRequest.id)}
                        className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/12 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20"
                      >
                        {copiedId === activeRequest.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#D8FF3E]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    {activeRequest.claimedBy && (
                      <Link
                        href={`/chat?request=${activeRequest.id}`}
                        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#E5390D] text-[13.5px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>Chat with {activeRequest.claimedBy}</span>
                      </Link>
                    )}

                    <p className="mt-3 text-center text-[12px] text-[#7D7873] dark:text-[#9A938C]">
                      {activeRequest.claimedBy ? (
                        <>
                          Claimed by{" "}
                          <Link
                            href={
                              activeRequest.claimedBy === "You"
                                ? "/profile"
                                : getPeerProfileHref(
                                    activeRequest.claimedBy,
                                    activeRequest.helperId
                                  )
                            }
                            className="font-semibold text-[#0D0D0D] underline-offset-2 hover:underline dark:text-[#FCFBF9]"
                          >
                            {activeRequest.claimedBy}
                          </Link>{" "}
                          — share PIN in person only.
                        </>
                      ) : (
                        "Waiting for a classmate to claim this request."
                      )}
                    </p>
                    <p className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-[#FAF9F5] px-3 py-2 text-center text-[11.5px] text-[#635E59] dark:bg-[#211D1A] dark:text-[#A8A29C]">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16A34A] dark:text-[#22C55E]" />
                      <span>Meet in a public, well-lit campus spot. Leave if you feel unsafe.</span>
                    </p>
                  </div>
                ) : activeRequest.status === "open" ||
                  activeRequest.status === "completed" ||
                  (activeRequest.status === "claimed" &&
                    activeRequest.claimedBy !== "You") ? (
                  /* Classmate request detail preview (tap-friendly for mobile & desktop) */
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="max-h-[85vh] w-full max-w-[460px] min-w-0 overflow-y-auto rounded-[28px] border border-[#E3DFD6] bg-white p-6 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.32)] dark:border-[#2A2420] dark:bg-[#171412] lg:max-h-[calc(100vh-6.5rem)] lg:max-w-none lg:shadow-[0_22px_54px_-28px_rgba(17,17,17,0.2)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-[12.5px] font-semibold">
                        <span className="inline-flex items-center gap-1.5 text-[#0D0D0D] dark:text-[#FCFBF9]">
                          <span
                            className={`h-2 w-2 rounded-full ${STATUS_DOT[activeRequest.status].dot}`}
                          />
                          {STATUS_DOT[activeRequest.status].label}
                        </span>
                        <span className="text-[#D5D0C5] dark:text-[#3A322D]">·</span>
                        <span className={URGENCY_META[activeRequest.urgency].textClass}>
                          {URGENCY_META[activeRequest.urgency].label}
                        </span>
                        {activeRequest.status === "open" && nowMs !== undefined && (
                          <>
                            <span className="text-[#D5D0C5] dark:text-[#3A322D]">·</span>
                            <span className="text-[#4B4743] tabular-nums dark:text-[#B8B1A9]">
                              {formatExpiryRemaining(
                                activeRequest.createdAt,
                                nowMs,
                                activeRequest.expiresAt
                              )}
                            </span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleClosePanel}
                        aria-label="Close preview"
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <h2 className="mt-4 break-words [overflow-wrap:anywhere] text-[20px] font-extrabold leading-snug tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                      {activeRequest.title}
                    </h2>
                    <p className="mt-1 text-[13px] text-[#4B4743] dark:text-[#B8B1A9]">
                      Posted by{" "}
                      <Link
                        href={getPeerProfileHref(
                          activeRequest.requesterName,
                          activeRequest.requesterId
                        )}
                        className="font-semibold text-[#0D0D0D] underline-offset-2 hover:underline dark:text-[#FCFBF9]"
                      >
                        {activeRequest.requesterName}
                      </Link>{" "}
                      · {formatRelativeTime(activeRequest.createdAt, nowMs)}
                    </p>

                    <div className="mt-4">
                      <p className="text-[11.5px] font-semibold text-[#7D7873] dark:text-[#9A938C]">
                        Description
                      </p>
                      <div
                        className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-[#4A4642] dark:text-[#D1CAC2] [&_ul]:list-disc [&_ul]:pl-5"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeRichText(activeRequest.descriptionHtml),
                        }}
                      />
                    </div>

                    <div className="mt-4 flex items-start gap-2 text-[13.5px] font-medium text-[#4A4642] dark:text-[#D1CAC2]">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E5390D]" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                        {activeRequest.roughLocation}
                      </span>
                    </div>

                    {activeRequest.status === "open" ? (
                      <div className="mt-6 space-y-2.5 border-t border-[#EFECE4] pt-4 dark:border-[#2A2420]">
                        <button
                          type="button"
                          disabled={busyAction === `claim-${activeRequest.id}`}
                          onClick={() => void handleActionClick(activeRequest)}
                          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#E5390D] text-[14.5px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(229,57,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#C9300A] active:scale-[0.985] disabled:opacity-70"
                        >
                          <span>
                            {busyAction === `claim-${activeRequest.id}`
                              ? "Claimed"
                              : "Claim request"}
                          </span>
                        </button>
                        <p className="text-center text-[12px] text-[#4B4743] dark:text-[#B8B1A9]">
                          Claiming unlocks the private meetup note & chat for 4 hours.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-5 flex items-center gap-2 rounded-2xl bg-[#FCFBF9] px-3.5 py-3 text-[12.5px] text-[#4B4743] dark:bg-[#211D1A] dark:text-[#B8B1A9]">
                        {activeRequest.status === "completed" ? (
                          <>
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#22C55E]" />
                            <span>Handoff completed and verified with Safety PIN.</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-4 w-4 shrink-0 text-[#D97706] dark:text-[#F59E0B]" />
                            <span>
                              Currently claimed by {activeRequest.claimedBy || "a classmate"}.
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    <div className="mt-4 flex justify-center border-t border-[#EFECE4] pt-3 dark:border-[#2A2420]">
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({
                            id: activeRequest.id,
                            title: activeRequest.title,
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#7D7873] transition-colors hover:bg-[#FEE2E2]/60 hover:text-[#DC2626] dark:text-[#9A938C] dark:hover:bg-[#3A1C1C]/70 dark:hover:text-[#F87171]"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span>Report request</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Helper OTP Verification Panel */
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="max-h-[85vh] w-full max-w-[460px] min-w-0 overflow-y-auto rounded-[28px] border border-[#E3DFD6] bg-white p-7 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.32)] dark:border-[#2A2420] dark:bg-[#171412] lg:max-h-[calc(100vh-6.5rem)] lg:max-w-none lg:shadow-[0_22px_54px_-28px_rgba(17,17,17,0.2)]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                          PIN verification
                        </h2>
                        <p className="mt-1 text-[13.5px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                          Enter the 4-digit code from{" "}
                          <Link
                            href={getPeerProfileHref(
                              activeRequest.requesterName,
                              activeRequest.requesterId
                            )}
                            className="font-semibold text-[#0D0D0D] underline-offset-2 hover:underline dark:text-[#FCFBF9]"
                          >
                            {activeRequest.requesterName}
                          </Link>
                          .
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleClosePanel}
                        aria-label="Close verification panel"
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <form onSubmit={handleVerifyPin} className="mt-7">
                      <p className="text-center text-[13px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                        Confirm handoff in person
                      </p>

                      <motion.div
                        key={shakeKey}
                        className={`mt-4 flex justify-center ${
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
                        className={`mt-4 text-center text-[12.5px] ${
                          pinError
                            ? "font-semibold text-[#DC2626] dark:text-[#F87171]"
                            : "text-[#4B4743] dark:text-[#B8B1A9]"
                        }`}
                      >
                        {pinError ? (
                          pinError
                        ) : !liveUserId && activeRequest.pinCode ? (
                          <>
                            Preview PIN for testing:{" "}
                            <span className="font-mono font-bold text-[#0D0D0D] tabular-nums dark:text-[#D8FF3E]">
                              {activeRequest.pinCode}
                            </span>
                          </>
                        ) : (
                          "Ask the requester for their 4-digit Safety PIN."
                        )}
                      </p>

                      <div className="mt-6 space-y-2.5">
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#E5390D] text-[14.5px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(229,57,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#C9300A] active:scale-[0.985] disabled:opacity-70"
                        >
                          <span>
                            {busyAction === "verify" ? "Verified" : "Verify PIN"}
                          </span>
                        </button>

                        <Link
                          href={`/chat?request=${activeRequest.id}`}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#111111] bg-white text-[13.5px] font-semibold text-[#111111] transition-colors hover:bg-[#F3F0E9] dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2521]"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>Message {activeRequest.requesterName}</span>
                        </Link>

                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={handleReleaseClaim}
                          className="flex h-10 w-full cursor-pointer items-center justify-between rounded-full bg-[#FCFBF9] px-4 text-[12.5px] font-medium text-[#4B4743] transition-colors hover:bg-[#EFECE4] hover:text-[#111111] disabled:opacity-60 dark:bg-[#211D1A] dark:text-[#B8B1A9] dark:hover:bg-[#2B2521] dark:hover:text-[#FCFBF9]"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span>
                              {busyAction === "release" ? "Released" : "Release claim"}
                            </span>
                          </span>
                          <span className="text-[11.5px] text-[#4B4743] tabular-nums dark:text-[#B8B1A9]">
                            4h window
                          </span>
                        </button>
                      </div>
                    </form>

                    <div className="mt-6 space-y-4 border-t border-[#EFECE4] pt-5 dark:border-[#2A2420]">
                      <div>
                        <p className="text-[11.5px] font-semibold text-[#7D7873] dark:text-[#9A938C]">
                          Request
                        </p>
                        <p className="mt-1 break-words [overflow-wrap:anywhere] text-[14.5px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                          {activeRequest.title}
                        </p>
                        <div
                          className="mt-1 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-[#635E59] dark:text-[#A8A29C] [&_ul]:list-disc [&_ul]:pl-5"
                          dangerouslySetInnerHTML={{
                            __html: sanitizeRichText(
                              activeRequest.descriptionHtml
                            ),
                          }}
                        />
                      </div>

                      <div className="rounded-2xl bg-[#FCFBF9] p-3.5 dark:bg-[#211D1A]">
                        <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#4A4642] dark:text-[#D1CAC2]">
                          <Lock className="h-3.5 w-3.5 text-[#111111] dark:text-[#D8FF3E]" />
                          <span>Private meetup note</span>
                        </div>
                        <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-[#4A4642] dark:text-[#D1CAC2]">
                          {activeRequest.meetupNote}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[12.5px] text-[#4B4743] dark:text-[#B8B1A9]">
                        <span className="inline-flex min-w-0 items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E5390D]" />
                          <span className="truncate">
                            {activeRequest.roughLocation}
                          </span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#16A34A] dark:text-[#22C55E]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Verified
                        </span>
                      </div>

                      <p className="flex items-center gap-1.5 rounded-xl bg-[#FAF9F5] px-3 py-2 text-[11.5px] text-[#635E59] dark:bg-[#211D1A] dark:text-[#A8A29C]">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#16A34A] dark:text-[#22C55E]" />
                        <span>Meet in a public, well-lit campus spot. Leave if you feel unsafe.</span>
                      </p>

                      <div className="flex justify-center border-t border-[#EFECE4] pt-3 dark:border-[#2A2420]">
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({
                              id: activeRequest.id,
                              title: activeRequest.title,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-[#7D7873] transition-colors hover:bg-[#FEE2E2]/60 hover:text-[#DC2626] dark:text-[#9A938C] dark:hover:bg-[#3A1C1C]/70 dark:hover:text-[#F87171]"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          <span>Report request</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </motion.aside>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Active Handoffs List Modal */}
      <AnimatePresence>
        {handoffsModalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="active-handoffs-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setHandoffsModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[min(82vh,640px)] w-full max-w-[540px] flex-col overflow-hidden rounded-[28px] border border-[#E3DFD6] bg-white shadow-[0_28px_80px_-20px_rgba(17,17,17,0.3)] dark:border-[#2A2420] dark:bg-[#171412]"
            >
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#EFECE4] px-6 py-4 dark:border-[#2A2420]">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D8FF3E] text-[#111111]">
                    <ShieldCheck className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <h2
                      id="active-handoffs-title"
                      className="text-[18px] font-extrabold tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]"
                    >
                      Active handoffs ({claimedRequests.length})
                    </h2>
                    <p className="text-[12px] text-[#4B4743] dark:text-[#B8B1A9]">
                      All currently claimed requests across your feed
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHandoffsModalOpen(false)}
                  aria-label="Close active handoffs modal"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 divide-y divide-[#F0ECE4] overflow-y-auto px-2 py-2 dark:divide-[#241F1C]">
                {claimedRequests.map((item) => {
                  const urgency = URGENCY_META[item.urgency];
                  const isParticipant = item.isOwn || item.claimedBy === "You";
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 rounded-2xl px-4 py-3.5 transition-colors hover:bg-[#FAF9F5] dark:hover:bg-[#1D1916]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-semibold">
                            <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-[#FCD34D]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#D97706] dark:bg-[#F59E0B]" />
                              {item.isOwn
                                ? `Claimed by ${item.claimedBy ?? "classmate"}`
                                : item.claimedBy === "You"
                                  ? "Claimed by you"
                                  : `Claimed by ${item.claimedBy ?? "classmate"}`}
                            </span>
                            <span className="text-[#D5D0C5] dark:text-[#3A322D]">·</span>
                            <span className={urgency.textClass}>{urgency.label}</span>
                          </div>
                          <p className="mt-1 text-[14.5px] font-bold leading-snug text-[#0D0D0D] dark:text-[#FCFBF9]">
                            {item.title}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-[#4B4743] dark:text-[#B8B1A9]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E5390D]" />
                              {item.roughLocation}
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">
                              {formatRelativeTime(item.createdAt, nowMs)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isParticipant && (
                          <Link
                            href={`/chat?request=${item.id}`}
                            onClick={() => setHandoffsModalOpen(false)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] border-[#111111] bg-white px-3.5 text-[12px] font-semibold text-[#111111] transition-colors hover:bg-[#F3F0E9] dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2A2420]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Chat</span>
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setHandoffsModalOpen(false);
                            setSelectedId(item.id);
                            setPinValue("");
                            setPinError(null);
                          }}
                          className="inline-flex h-8 cursor-pointer items-center rounded-full bg-[#E5390D] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
                        >
                          {item.isOwn
                            ? "View PIN"
                            : item.claimedBy === "You"
                              ? "Verify PIN"
                              : "View details"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <ReportRequestModal
        open={reportTarget !== null}
        requestId={reportTarget?.id ?? null}
        requestTitle={reportTarget?.title}
        onClose={() => setReportTarget(null)}
        onReported={(reportedId) => {
          const target = items.find((item) => item.id === reportedId);
          setItems((prev) => prev.filter((item) => item.id !== reportedId));
          setSelectedId((prev) => (prev === reportedId ? null : prev));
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
