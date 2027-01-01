"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import * as Popover from "@radix-ui/react-popover";
import * as Tooltip from "@radix-ui/react-tooltip";
import { toast } from "sonner";
import {
  Bold,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Flame,
  Info,
  Italic,
  Leaf,
  List,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Quote,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EmptyRequestsArtwork } from "@/components/EmptyStateArtwork";
import {
  AI_DRAFT_EVENT,
  PENDING_AI_DRAFT_KEY,
} from "@/components/GoodTurnAssistantDrawer";
import { CreateTableSkeleton } from "@/components/Skeletons";
import { getBackendClient } from "@/lib/backend";
import { getFriendlyErrorMessage } from "@/lib/errors";
import { HelpRequest } from "@/lib/types";
import {
  countOwnRequestsToday,
  DEFAULT_PREVIEW_REQUESTS,
  formatRelativeTime,
  generatePreviewPin,
  getInitials,
  isRequestExpired,
  loadPreviewProfile,
  loadPreviewRequests,
  MAX_DAILY_OWN_REQUESTS,
  previewDelay,
  PreviewRequestItem,
  pushNotification,
  RequestStatus,
  sanitizeRichText,
  savePreviewRequests,
  stripHtmlToText,
  subscribePreviewRequests,
  Urgency,
} from "@/lib/preview-store";

type ContentTab = "description" | "location" | "meetup";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const URGENCY_OPTIONS: {
  value: Urgency;
  label: string;
  hint: string;
  icon: typeof Flame;
  iconWrap: string;
  iconText: string;
}[] = [
  {
    value: "urgent",
    label: "Urgent",
    hint: "Need a hand right now (within ~1 hour)",
    icon: Flame,
    iconWrap: "bg-[#DC2626] text-white border-[#DC2626]",
    iconText: "text-[#DC2626] dark:text-[#F87171]",
  },
  {
    value: "today",
    label: "Today",
    hint: "Anytime before campus wraps up today",
    icon: Clock,
    iconWrap: "bg-[#D97706] text-white border-[#D97706]",
    iconText: "text-[#B45309] dark:text-[#F59E0B]",
  },
  {
    value: "flexible",
    label: "Flexible",
    hint: "No rush — whenever someone is nearby",
    icon: Leaf,
    iconWrap:
      "bg-[#EFECE4] text-[#4A4642] border-[#DDD8D0] dark:bg-[#2A2420] dark:text-[#D6CFC7] dark:border-[#3A322D]",
    iconText: "text-[#4B4743] dark:text-[#B8B1A9]",
  },
];

const STATUS_META: Record<
  RequestStatus,
  { label: string; dot: string; text: string }
> = {
  open: {
    label: "Open",
    dot: "bg-[#16A34A] dark:bg-[#22C55E]",
    text: "text-[#15803D] dark:text-[#4ADE80]",
  },
  claimed: {
    label: "Claimed",
    dot: "bg-[#D97706] dark:bg-[#F59E0B]",
    text: "text-[#B45309] dark:text-[#FCD34D]",
  },
  completed: {
    label: "Done",
    dot: "bg-[#16A34A] dark:bg-[#22C55E]",
    text: "text-[#15803D] dark:text-[#4ADE80]",
  },
};

function getUrgencyOption(value: Urgency) {
  return URGENCY_OPTIONS.find((opt) => opt.value === value) ?? URGENCY_OPTIONS[1];
}

function FieldInfoTip({ text }: { text: string }) {
  return (
    <Tooltip.Root delayDuration={120}>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          aria-label={text}
          className="inline-flex h-4 w-4 items-center justify-center rounded-full text-zinc-400 transition-colors hover:text-[#09090B] dark:hover:text-white cursor-help"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="top"
          sideOffset={6}
          className="z-[80] max-w-[260px] rounded-lg bg-[#09090B] px-2.5 py-1.5 text-[11.5px] leading-snug text-white shadow-lg dark:bg-zinc-100 dark:text-[#09090B]"
        >
          {text}
          <Tooltip.Arrow className="fill-[#09090B] dark:fill-zinc-100" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export default function CreateRequestPage() {
  const [allItems, setAllItems] = useState<PreviewRequestItem[]>(
    DEFAULT_PREVIEW_REQUESTS
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number | undefined>(() =>
    typeof window !== "undefined" ? Date.now() : undefined
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [successItem, setSuccessItem] = useState<PreviewRequestItem | null>(
    null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [descriptionHtml, setDescriptionHtml] = useState("");
  const [roughLocation, setRoughLocation] = useState("");
  const [meetupNote, setMeetupNote] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("today");
  const [urgencyMenuOpen, setUrgencyMenuOpen] = useState(false);
  const [contentTab, setContentTab] = useState<ContentTab>("description");
  const [formError, setFormError] = useState<string | null>(null);

  const [liveUserId, setLiveUserId] = useState<string | null>(null);
  const [liveUserName, setLiveUserName] = useState<string>("You");
  const [loadingLive, setLoadingLive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [editorSyncKey, setEditorSyncKey] = useState<string>("");
  const lastSyncedEditorKeyRef = useRef<string>("");
  const [editorMounted, setEditorMounted] = useState(false);
  const aiDraftSeqRef = useRef(0);

  const escapePlainTextToHtml = useCallback((raw: string): string => {
    return raw
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }, []);

  const applyDraftHandoff = useCallback(
    (draft: {
      title?: string;
      description?: string;
      roughLocation?: string;
      meetupNote?: string;
      urgency?: Urgency;
    }) => {
      if (draft.title) setTitle(draft.title);
      if (draft.description) {
        setDescriptionHtml(escapePlainTextToHtml(draft.description));
      }
      if (draft.roughLocation) setRoughLocation(draft.roughLocation);
      if (draft.meetupNote) setMeetupNote(draft.meetupNote);
      if (
        draft.urgency === "urgent" ||
        draft.urgency === "today" ||
        draft.urgency === "flexible"
      ) {
        setUrgency(draft.urgency);
      }
      aiDraftSeqRef.current += 1;
      setEditorSyncKey(`handoff-${aiDraftSeqRef.current}`);
      setEditingId(null);
      setContentTab("description");
      setComposerOpen(true);
    },
    [escapePlainTextToHtml]
  );

  // Load draft handed off from the sidebar GoodTurn Assistant (cross-page & same-page)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onCustomDraft = (e: Event) => {
      const detail = (e as CustomEvent<{
        title?: string;
        description?: string;
        roughLocation?: string;
        meetupNote?: string;
        urgency?: Urgency;
      }>).detail;
      if (detail) {
        try {
          window.sessionStorage.removeItem(PENDING_AI_DRAFT_KEY);
        } catch {
          // Ignore storage errors
        }
        applyDraftHandoff(detail);
      }
    };

    window.addEventListener(AI_DRAFT_EVENT, onCustomDraft);

    const params = new URLSearchParams(window.location.search);
    let timer: number | undefined;
    if (params.get("draft") === "ai") {
      let raw: string | null = null;
      try {
        raw = window.sessionStorage.getItem(PENDING_AI_DRAFT_KEY);
        if (raw) window.sessionStorage.removeItem(PENDING_AI_DRAFT_KEY);
      } catch {
        raw = null;
      }
      if (raw) {
        timer = window.setTimeout(() => {
          try {
            const draft = JSON.parse(raw!) as {
              title?: string;
              description?: string;
              roughLocation?: string;
              meetupNote?: string;
              urgency?: Urgency;
            };
            applyDraftHandoff(draft);
            params.delete("draft");
            const nextSearch = params.toString();
            window.history.replaceState(
              null,
              "",
              `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`
            );
          } catch {
            // Ignore malformed draft payload
          }
        }, 0);
      }
    }

    return () => {
      window.removeEventListener(AI_DRAFT_EVENT, onCustomDraft);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [applyDraftHandoff]);

  async function handleAiDraft() {
    const trimmed = aiPrompt.trim();
    if (trimmed.length < 5 || aiLoading) {
      setFormError("Describe what you need in at least 5 characters.");
      return;
    }
    setAiLoading(true);
    setFormError(null);
    setAiWarnings([]);
    setAiNotice(null);
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "draft", prompt: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        action?: "draft" | "clarify" | "refuse" | "answer";
        message?: string;
        error?: string;
        warnings?: string[];
        draft?: {
          title: string;
          description: string;
          roughLocation: string;
          meetupNote: string;
          urgency: Urgency;
        };
      };
      if (!res.ok || !data.ok) {
        setFormError(data.error || "Could not generate a draft right now.");
        return;
      }
      if (data.action === "clarify" || data.action === "answer") {
        setAiNotice(
          data.message ||
            "Add a bit more detail — what do you need and which campus area are you near?"
        );
        return;
      }
      if (data.action === "refuse") {
        setFormError(
          data.message || "That request cannot be drafted under GoodTurn rules."
        );
        return;
      }
      if (!data.draft) {
        setFormError("Could not generate a draft right now.");
        return;
      }
      setTitle(data.draft.title);
      setDescriptionHtml(escapePlainTextToHtml(data.draft.description));
      aiDraftSeqRef.current += 1;
      setEditorSyncKey(`ai-${aiDraftSeqRef.current}`);
      if (data.draft.roughLocation) {
        setRoughLocation(data.draft.roughLocation);
      }
      if (data.draft.meetupNote) {
        setMeetupNote(data.draft.meetupNote);
      }
      setUrgency(data.draft.urgency);
      setContentTab("description");
      setAiWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      setAiNotice(null);
      setAiOpen(false);
      toast.success("Draft ready. Review and edit before posting.");
    } catch {
      setFormError("Could not reach the draft assistant.");
    } finally {
      setAiLoading(false);
    }
  }

  const editorRef = useRef<HTMLDivElement>(null);

  const loadLiveOwnRequests = useCallback(async (userId: string) => {
    const backend = getBackendClient();
    const { data: profData } = await backend
      .from("profiles")
      .select("full_name")
      .eq("user_id", userId)
      .maybeSingle();
    const displayName =
      (profData as { full_name?: string } | null)?.full_name ?? "You";
    setLiveUserName(displayName);

    const { data: reqData, error } = await backend
      .from("requests")
      .select(
        "id, school_id, requester_id, helper_id, title, description, rough_location, urgency, status, expires_at, created_at, claimed_at, claim_expires_at, completed_at, helper:profiles!requests_helper_id_fkey(full_name)"
      )
      .eq("requester_id", userId)
      .order("created_at", { ascending: false });

    if (error || !reqData) return;
    const rows = reqData as (HelpRequest & {
      helper?: { full_name?: string } | { full_name?: string }[] | null;
    })[];

    const activeIds = rows
      .filter((r) => r.status === "open" || r.status === "claimed")
      .map((r) => r.id);

    const pinMap = new Map<number, string>();
    const noteMap = new Map<number, string>();

    if (activeIds.length > 0) {
      const [{ data: pins }, { data: notes }] = await Promise.all([
        backend
          .from("request_pins")
          .select("request_id, pin_code")
          .in("request_id", activeIds),
        backend
          .from("request_handoff_details")
          .select("request_id, meetup_note")
          .in("request_id", activeIds),
      ]);
      for (const p of (pins as { request_id: number; pin_code: string }[] | null) ?? []) {
        pinMap.set(p.request_id, p.pin_code);
      }
      for (const n of (notes as { request_id: number; meetup_note: string }[] | null) ?? []) {
        noteMap.set(n.request_id, n.meetup_note);
      }
    }

    const mapped: PreviewRequestItem[] = rows
      .filter((r) => r.status !== "cancelled")
      .map((r) => {
        const helperName = Array.isArray(r.helper)
          ? r.helper[0]?.full_name
          : r.helper?.full_name;
        const status =
          r.status === "completed"
            ? "completed"
            : r.status === "claimed"
              ? "claimed"
              : "open";
        return {
          id: r.id,
          requesterName: displayName,
          initials: getInitials(displayName),
          avatarTone: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
          actionVerb: "posted",
          title: r.title,
          descriptionHtml: r.description,
          roughLocation: r.rough_location,
          meetupNote: noteMap.get(r.id) ?? "",
          urgency: r.urgency,
          status,
          claimedBy: r.helper_id ? helperName || "Classmate" : null,
          createdAt: r.created_at,
          isOwn: true,
          pinCode: pinMap.get(r.id) ?? "",
          expiresAt: r.expires_at,
        };
      });

    setAllItems(mapped);
  }, []);

  useEffect(() => {
    let active = true;
    let unsubPreview: (() => void) | undefined;

    async function initCreate() {
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;
        if (active && user && user.emailVerified !== false) {
          setLiveUserId(user.id);
          setLoadingLive(true);
          try {
            await loadLiveOwnRequests(user.id);
          } finally {
            if (active) setLoadingLive(false);
          }
          return;
        }
      } catch {
        // Preview mode when backend env is unavailable locally
      }

      if (!active) return;
      setAllItems(loadPreviewRequests());
      unsubPreview = subscribePreviewRequests(() => {
        setAllItems(loadPreviewRequests());
      });
    }

    void initCreate();
    return () => {
      active = false;
      unsubPreview?.();
    };
  }, [loadLiveOwnRequests]);

  useEffect(() => {
    if (!composerOpen || contentTab !== "description" || !editorMounted || !editorRef.current) {
      lastSyncedEditorKeyRef.current = "";
      return;
    }
    const syncKey = `${composerOpen}:${contentTab}:${editorSyncKey}`;
    if (lastSyncedEditorKeyRef.current !== syncKey) {
      lastSyncedEditorKeyRef.current = syncKey;
      editorRef.current.innerHTML = sanitizeRichText(descriptionHtml);
    }
  }, [composerOpen, contentTab, editorSyncKey, descriptionHtml, editorMounted]);

  // Always sort newest requests to the top and hide 7-day expired open posts
  const ownRequests = useMemo(
    () =>
      allItems
        .filter((item) => item.isOwn && !isRequestExpired(item, nowMs))
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [allItems, nowMs]
  );

  const requestsTodayCount = useMemo(
    () => countOwnRequestsToday(ownRequests, nowMs),
    [ownRequests, nowMs]
  );

  const remainingSlots = Math.max(
    0,
    MAX_DAILY_OWN_REQUESTS - requestsTodayCount
  );

  const selectedRequest = useMemo(
    () => ownRequests.find((item) => item.id === selectedId) ?? null,
    [ownRequests, selectedId]
  );

  const selectedUrgency = useMemo(() => getUrgencyOption(urgency), [urgency]);
  const SelectedUrgencyIcon = selectedUrgency.icon;

  const isSplit = Boolean(selectedRequest);
  const descriptionCharCount = useMemo(
    () => stripHtmlToText(descriptionHtml).length,
    [descriptionHtml]
  );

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

  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !composerOpen && !successItem) {
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, composerOpen, successItem]);

  function resetForm() {
    setTitle("");
    setDescriptionHtml("");
    setRoughLocation("");
    setMeetupNote("");
    setUrgency("today");
    setContentTab("description");
    setFormError(null);
    setEditingId(null);
  }

  function openNewComposer() {
    if (remainingSlots <= 0) {
      toast.error(
        `You’ve reached today’s limit of ${MAX_DAILY_OWN_REQUESTS} requests. Try again tomorrow.`
      );
      return;
    }
    resetForm();
    setComposerOpen(true);
  }

  function openEditComposer(item: PreviewRequestItem) {
    if (item.status !== "open") {
      toast.error(
        "Requests cannot be edited after a classmate claims or completes them."
      );
      return;
    }
    setEditingId(item.id);
    setTitle(item.title);
    setDescriptionHtml(item.descriptionHtml);
    setEditorSyncKey(`edit-${item.id}-${Date.now()}`);
    setRoughLocation(item.roughLocation);
    setMeetupNote(item.meetupNote);
    setUrgency(item.urgency);
    setContentTab("description");
    setFormError(null);
    setComposerOpen(true);
  }

  function execFormat(
    command: "bold" | "italic" | "insertUnorderedList" | "blockquote"
  ) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (command === "blockquote") {
      document.execCommand("formatBlock", false, "BLOCKQUOTE");
    } else {
      document.execCommand(command, false);
    }
    setDescriptionHtml(sanitizeRichText(el.innerHTML));
  }

  async function copyPin(pin: string, key: string) {
    try {
      await navigator.clipboard.writeText(pin);
      setCopiedId(key);
      toast.success("Safety PIN copied to clipboard.");
      window.setTimeout(() => {
        setCopiedId((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      toast.error("Could not copy automatically — copy manually.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDescHtml = sanitizeRichText(
      editorRef.current?.innerHTML ?? descriptionHtml
    );
    const plainDesc = stripHtmlToText(cleanDescHtml);
    const cleanLoc = roughLocation.trim();
    const cleanNote = meetupNote.trim();

    if (cleanTitle.length < 3) {
      setFormError("Add a short title (at least 3 characters).");
      return;
    }
    if (plainDesc.length < 5) {
      setContentTab("description");
      setFormError("Add a short description so classmates know what you need.");
      return;
    }
    if (plainDesc.length > 600) {
      setContentTab("description");
      setFormError("Keep your description within 600 characters.");
      return;
    }
    if (cleanLoc.length < 3) {
      setContentTab("location");
      setFormError("Add a rough public location (e.g. Robarts Library).");
      return;
    }
    if (cleanNote.length < 3) {
      setContentTab("meetup");
      setFormError(
        "Add a private meetup note (only revealed after someone claims it)."
      );
      return;
    }

    if (editingId !== null) {
      const target = allItems.find((row) => row.id === editingId);
      if (target && target.status !== "open") {
        setComposerOpen(false);
        toast.error("This request is locked because it is already claimed.");
        return;
      }

      if (liveUserId) {
        setSubmitting(true);
        try {
          const backend = getBackendClient();
          const { data: rpcData, error } = await backend.rpc("update_request", {
            p_request_id: editingId,
            p_title: cleanTitle,
            p_description: plainDesc,
            p_rough_location: cleanLoc,
            p_urgency: urgency,
            p_meetup_note: cleanNote,
          });
          if (error) {
            setFormError(
              getFriendlyErrorMessage(error, "Could not update your request.")
            );
            return;
          }
          const result = rpcData as { ok?: boolean; error?: string } | null;
          if (!result?.ok) {
            setFormError(
              getFriendlyErrorMessage(
                result?.error,
                "Could not update your request."
              )
            );
            return;
          }
          await loadLiveOwnRequests(liveUserId);
          setSelectedId(editingId);
          setComposerOpen(false);
          resetForm();
          toast.success("Request updated on your list and campus feed.");
        } catch (err) {
          setFormError(
            getFriendlyErrorMessage(err, "Could not update your request.")
          );
        } finally {
          setSubmitting(false);
        }
        return;
      }

      setSubmitting(true);
      await previewDelay(850);
      const next = allItems.map((row) =>
        row.id === editingId
          ? {
              ...row,
              title: cleanTitle,
              descriptionHtml: cleanDescHtml,
              roughLocation: cleanLoc,
              meetupNote: cleanNote,
              urgency,
            }
          : row
      );
      setAllItems(next);
      savePreviewRequests(next);
      setSelectedId(editingId);
      setComposerOpen(false);
      resetForm();
      setSubmitting(false);
      toast.success("Request updated on your list and campus feed.");
      return;
    }

    if (remainingSlots <= 0) {
      setFormError(
        `You’ve reached your daily limit of ${MAX_DAILY_OWN_REQUESTS} requests. Try again tomorrow.`
      );
      return;
    }

    if (liveUserId) {
      setSubmitting(true);
      try {
        const backend = getBackendClient();
        const { data: rpcData, error } = await backend.rpc("create_request", {
          p_title: cleanTitle,
          p_description: plainDesc,
          p_rough_location: cleanLoc,
          p_urgency: urgency,
          p_meetup_note: cleanNote,
        });

        if (error) {
          setFormError(
            getFriendlyErrorMessage(error, "Could not post your request.")
          );
          return;
        }

        const result = rpcData as {
          ok?: boolean;
          error?: string;
          request_id?: number;
          pin_code?: string;
        } | null;

        if (!result?.ok || !result.request_id) {
          setFormError(
            getFriendlyErrorMessage(
              result?.error,
              "Could not post your request."
            )
          );
          return;
        }

        const created: PreviewRequestItem = {
          id: result.request_id,
          requesterName: liveUserName,
          initials: getInitials(liveUserName),
          avatarTone: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
          actionVerb: "posted",
          title: cleanTitle,
          descriptionHtml: cleanDescHtml,
          roughLocation: cleanLoc,
          meetupNote: cleanNote,
          urgency,
          status: "open",
          claimedBy: null,
          createdAt: new Date().toISOString(),
          isOwn: true,
          pinCode: result.pin_code ?? "",
        };

        await loadLiveOwnRequests(liveUserId);
        setSelectedId(created.id);
        setComposerOpen(false);
        resetForm();
        setSuccessItem(created);
      } catch (err) {
        setFormError(
          getFriendlyErrorMessage(err, "Could not post your request.")
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    await previewDelay(850);
    const profile = loadPreviewProfile();
    const newItem: PreviewRequestItem = {
      id: Date.now(),
      requesterName: profile.fullName,
      initials: getInitials(profile.fullName),
      avatarTone: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
      actionVerb: "posted",
      title: cleanTitle,
      descriptionHtml: cleanDescHtml,
      roughLocation: cleanLoc,
      meetupNote: cleanNote,
      urgency,
      status: "open",
      claimedBy: null,
      createdAt: new Date().toISOString(),
      isOwn: true,
      pinCode: generatePreviewPin(),
    };

    const next = [newItem, ...allItems];
    setAllItems(next);
    savePreviewRequests(next);
    pushNotification(
      "Request posted to campus feed",
      `“${cleanTitle}” is now live for nearby classmates.`,
      "/feed"
    );
    setSelectedId(newItem.id);
    setComposerOpen(false);
    resetForm();
    setSubmitting(false);
    setSuccessItem(newItem);
  }

  async function handleDelete(item: PreviewRequestItem) {
    if (item.status !== "open") {
      toast.error("Cannot delete a request once it has been claimed.");
      return;
    }

    if (liveUserId) {
      if (deletingId !== null) return;
      setDeletingId(item.id);
      try {
        const backend = getBackendClient();
        const { data, error } = await backend.rpc("cancel_request", {
          p_request_id: item.id,
        });
        if (error || data !== true) {
          toast.error(
            getFriendlyErrorMessage(error, "Could not cancel this request.")
          );
          return;
        }
        await loadLiveOwnRequests(liveUserId);
        if (selectedId === item.id) setSelectedId(null);
        toast("Request cancelled and removed from the campus feed.");
      } catch (err) {
        toast.error(
          getFriendlyErrorMessage(err, "Could not cancel this request.")
        );
      } finally {
        setDeletingId(null);
      }
      return;
    }

    if (deletingId !== null) return;
    setDeletingId(item.id);
    await previewDelay(800);
    const next = allItems.filter((row) => row.id !== item.id);
    setAllItems(next);
    savePreviewRequests(next);
    if (selectedId === item.id) setSelectedId(null);
    setDeletingId(null);
    toast("Request removed from your list and campus feed.");
  }

  return (
    <Tooltip.Provider skipDelayDuration={120}>
      <AppShell borderless>
        <div className="min-h-[calc(100vh-3.5rem)] w-full px-6 py-8 sm:px-10 md:px-14 lg:px-16">
          <div
            className={`mx-auto flex flex-col gap-8 transition-[max-width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] lg:flex-row lg:items-start ${
              isSplit ? "max-w-[920px] lg:max-w-[1260px]" : "max-w-[920px]"
            }`}
          >
            {/* LEFT / MAIN PANE: Clean 3-Column Table */}
            <motion.section
              layout
              transition={{ duration: 0.32, ease: EASE_OUT }}
              className="min-w-0 flex-1"
            >
              <header className="flex flex-wrap items-center justify-between gap-4 pb-7">
                <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.035em] text-[#0D0D0D] dark:text-[#FCFBF9] sm:text-[36px]">
                  Your requests
                </h1>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {ownRequests.length > 0 && !loadingLive && (
                    <span className="text-[12.5px] font-semibold text-[#4B4743] tabular-nums dark:text-[#B8B1A9]">
                      {remainingSlots} of {MAX_DAILY_OWN_REQUESTS} daily left
                    </span>
                  )}
                  {ownRequests.length > 0 && !loadingLive && (
                    <button
                      type="button"
                      onClick={openNewComposer}
                      disabled={remainingSlots <= 0}
                      className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[#E5390D] px-5 py-2 text-[13px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(229,57,13,0.6)] transition-[background-color,transform,opacity] duration-150 hover:bg-[#C9300A] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
                      <span>New request</span>
                    </button>
                  )}
                </div>
              </header>

              {loadingLive ? (
                <CreateTableSkeleton />
              ) : ownRequests.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: EASE_OUT }}
                  className="flex flex-col items-center justify-center px-6 py-20 text-center"
                >
                  <EmptyRequestsArtwork />
                  <h2 className="mt-5 text-[21px] font-extrabold tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                    No requests yet
                  </h2>
                  <p className="mt-1.5 max-w-[330px] text-[14px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                    Go on, ask for that charger before your laptop hits 1%. You
                    can post up to {MAX_DAILY_OWN_REQUESTS} requests per day.
                  </p>
                  <button
                    type="button"
                    onClick={openNewComposer}
                    className="mt-6 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#E5390D] px-6 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(229,57,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#C9300A] active:scale-[0.97]"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.5} />
                    <span>New request</span>
                  </button>
                </motion.div>
              ) : (
                <div className="w-full overflow-x-auto rounded-[26px] border border-[#E3DFD6] bg-white dark:border-[#2A2420] dark:bg-[#171412]">
                  <table className="w-full table-fixed border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#EFECE4] text-[12px] font-semibold text-[#7D7873] dark:border-[#2A2420] dark:text-[#9A938C]">
                        <th className="w-[54%] px-5 py-3.5 font-semibold">
                          Request
                        </th>
                        <th className="w-[22%] py-3.5 pr-4 font-semibold">
                          Status
                        </th>
                        <th className="w-[24%] py-3.5 pr-5 font-semibold">
                          Claimed by
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0ECE4] dark:divide-[#241F1C]">
                      {ownRequests.map((item) => {
                        const urgencyOpt = getUrgencyOption(item.urgency);
                        const UrgencyIcon = urgencyOpt.icon;
                        const statusMeta = STATUS_META[item.status];
                        const active = selectedId === item.id;

                        return (
                          <tr
                            key={item.id}
                            onClick={() =>
                              setSelectedId((prev) =>
                                prev === item.id ? null : item.id
                              )
                            }
                            className={`group cursor-pointer transition-colors duration-150 ${
                              active
                                ? "bg-[#F6F3EC] dark:bg-[#221D1A]"
                                : "hover:bg-[#FAF9F5] dark:hover:bg-[#1D1916]"
                            }`}
                          >
                            <td className="px-5 py-4 align-middle">
                              <div className="flex min-w-0 items-center gap-3.5">
                                <span
                                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${urgencyOpt.iconWrap}`}
                                >
                                  <UrgencyIcon
                                    className="h-4 w-4"
                                    strokeWidth={2.2}
                                  />
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-[14.5px] font-bold tracking-[-0.015em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                                    {item.title}
                                  </p>
                                  <div
                                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                                      active
                                        ? "grid-rows-[1fr] opacity-100"
                                        : "grid-rows-[0fr] opacity-0 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-within:grid-rows-[1fr] group-focus-within:opacity-100"
                                    }`}
                                  >
                                    <p className="overflow-hidden truncate text-[12.5px] text-[#7D7873] dark:text-[#9A938C]">
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin className="h-3 w-3 shrink-0 text-[#E5390D]" />
                                        {item.roughLocation}
                                      </span>{" "}
                                      · {formatRelativeTime(item.createdAt, nowMs)}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-4 pr-4 align-middle">
                              <span
                                className={`inline-flex items-center gap-2 text-[13px] font-semibold ${statusMeta.text}`}
                              >
                                <span
                                  className={`h-2 w-2 rounded-full ${statusMeta.dot}`}
                                />
                                {statusMeta.label}
                              </span>
                            </td>

                            <td className="py-4 pr-5 align-middle text-[13.5px]">
                              {item.claimedBy ? (
                                <span className="block truncate font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
                                  {item.claimedBy}
                                </span>
                              ) : (
                                <span className="text-[#8E8881]">
                                  Waiting…
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.section>

            {/* RIGHT PANE: Centered modal on phones/tablets, sticky side panel on desktop */}
            <AnimatePresence mode="popLayout">
              {selectedRequest && (
                <motion.aside
                  key={`detail-${selectedRequest.id}`}
                  initial={{ opacity: 0, y: 12, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.985 }}
                  transition={{ duration: 0.24, ease: EASE_OUT }}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setSelectedId(null);
                  }}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px] lg:static lg:inset-auto lg:z-auto lg:sticky lg:top-20 lg:block lg:w-[400px] lg:shrink-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none xl:w-[420px]"
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="max-h-[85vh] w-full max-w-[460px] min-w-0 overflow-y-auto rounded-[28px] border border-[#E3DFD6] bg-white p-6 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.32)] dark:border-[#2A2420] dark:bg-[#171412] lg:max-h-[calc(100vh-6.5rem)] lg:max-w-none lg:shadow-[0_22px_54px_-28px_rgba(17,17,17,0.2)]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-[12.5px] font-semibold">
                        <span
                          className={`inline-flex items-center gap-1.5 ${STATUS_META[selectedRequest.status].text}`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${STATUS_META[selectedRequest.status].dot}`}
                          />
                          {STATUS_META[selectedRequest.status].label}
                        </span>
                        <span className="text-[#D5D0C5] dark:text-[#3A322D]">
                          ·
                        </span>
                        <span className={getUrgencyOption(selectedRequest.urgency).iconText}>
                          {getUrgencyOption(selectedRequest.urgency).label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        aria-label="Close preview"
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <h2 className="mt-4 break-words [overflow-wrap:anywhere] text-[20px] font-extrabold leading-snug tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                      {selectedRequest.title}
                    </h2>

                    <div className="mt-4">
                      <p className="text-[11.5px] font-semibold text-[#7D7873] dark:text-[#9A938C]">
                        Description
                      </p>
                      <div
                        className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-[#4A4642] dark:text-[#D1CAC2] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeRichText(
                            selectedRequest.descriptionHtml
                          ),
                        }}
                      />
                    </div>

                    <div className="mt-4 flex items-start gap-2 text-[13.5px] font-medium text-[#4A4642] dark:text-[#D1CAC2]">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E5390D]" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                        {selectedRequest.roughLocation}
                      </span>
                    </div>

                    <div className="mt-3 rounded-2xl bg-[#FCFBF9] p-3.5 dark:bg-[#211D1A]">
                      <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#4A4642] dark:text-[#D1CAC2]">
                        <Lock className="h-3.5 w-3.5 text-[#111111] dark:text-[#D8FF3E]" />
                        <span>Private meetup note</span>
                      </div>
                      <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-[#4A4642] dark:text-[#D1CAC2]">
                        {selectedRequest.meetupNote}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[#111111] px-4 py-3.5 text-white dark:bg-[#26211D]">
                      <div>
                        <p className="text-[11px] font-medium text-[#A8A29C]">
                          Safety PIN
                        </p>
                        <p className="font-mono text-[24px] font-bold leading-tight tracking-[0.22em] text-[#D8FF3E] tabular-nums">
                          {selectedRequest.pinCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          copyPin(
                            selectedRequest.pinCode,
                            `panel-${selectedRequest.id}`
                          )
                        }
                        className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/12 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20"
                      >
                        {copiedId === `panel-${selectedRequest.id}` ? (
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

                    <div className="mt-5 border-t border-[#EFECE4] pt-4 dark:border-[#2A2420]">
                      {selectedRequest.status !== "open" ? (
                        <div className="flex items-center gap-2 rounded-2xl bg-[#FCFBF9] px-3.5 py-2.5 text-[12.5px] text-[#635E59] dark:bg-[#211D1A] dark:text-[#A8A29C]">
                          <Lock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {selectedRequest.status === "claimed"
                              ? `Locked while claimed by ${selectedRequest.claimedBy}.`
                              : "Completed request — editing disabled."}
                          </span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => openEditComposer(selectedRequest)}
                            className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#111111] text-[13px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#262320] active:scale-[0.98] dark:bg-[#D8FF3E] dark:text-[#111111]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === selectedRequest.id}
                            onClick={() => handleDelete(selectedRequest)}
                            className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#E3DFD6] bg-white text-[13px] font-semibold text-[#DC2626] transition-colors hover:border-[#DC2626] hover:bg-[#DC2626]/8 disabled:opacity-60 dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#F87171]"
                          >
                            {deletingId !== selectedRequest.id && (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {deletingId === selectedRequest.id ? "Deleted" : "Delete"}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.aside>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* CREATE / EDIT MODAL (Strictly 3 tooltips: Title, Details, Urgency) */}
        <AnimatePresence>
          {composerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setComposerOpen(false)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[540px] rounded-[28px] border border-[#E3DFD6] bg-white p-6 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.3)] dark:border-[#2A2420] dark:bg-[#171412]"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-[21px] font-extrabold tracking-[-0.03em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                    {editingId !== null ? "Edit request" : "Create a request"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    aria-label="Close modal"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  {editingId === null && (
                    <div className="rounded-2xl border border-[#E3DFD6] bg-[#FAF9F5] p-3 dark:border-[#2E2824] dark:bg-[#1B1715]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
                          <Sparkles className="h-3.5 w-3.5 text-[#E5390D]" />
                          <span>Need help wording it?</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setAiOpen((prev) => !prev)}
                          className="cursor-pointer rounded-full border border-[#DDD8D0] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#0D0D0D] transition-colors hover:bg-[#F3F0E9] dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2521]"
                        >
                          {aiOpen ? "Hide" : "Draft with AI"}
                        </button>
                      </div>
                      {aiOpen && (
                        <div className="mt-2.5 space-y-2">
                          <textarea
                            rows={2}
                            maxLength={400}
                            value={aiPrompt}
                            disabled={aiLoading}
                            onChange={(e) => {
                              setAiPrompt(e.target.value);
                              if (formError) setFormError(null);
                            }}
                            placeholder="Say it naturally, e.g. my phone is dying at Main Library, need a USB-C charger at desk 2 asap"
                            className="w-full resize-none rounded-xl border border-[#DDD8D0] bg-white px-3 py-2 text-[13px] text-[#0D0D0D] placeholder:text-[#8E8881] focus:border-[#BFB8AC] focus:outline-none dark:border-[#3A322D] dark:bg-[#171412] dark:text-[#FCFBF9]"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-[#635E59] dark:text-[#A8A29C]">
                              Private details are moved to Meetup Note automatically.
                            </span>
                            <button
                              type="button"
                              disabled={aiLoading || aiPrompt.trim().length < 5}
                              onClick={() => void handleAiDraft()}
                              className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full bg-[#111111] px-3.5 text-[12px] font-semibold text-[#D8FF3E] transition-colors hover:bg-[#262626] disabled:opacity-50 dark:bg-[#D8FF3E] dark:text-[#111111]"
                            >
                              {aiLoading ? "Drafting" : "Generate draft"}
                            </button>
                          </div>
                        </div>
                      )}
                      {aiNotice && (
                        <p className="mt-2 border-t border-[#E8E2D8] pt-2 text-[11.5px] font-medium text-[#4B4743] dark:border-[#2E2824] dark:text-[#CFC8BF]">
                          {aiNotice}
                        </p>
                      )}
                      {aiWarnings.length > 0 && (
                        <ul className="mt-2 space-y-1 border-t border-[#E8E2D8] pt-2 text-[11.5px] font-medium text-[#B45309] dark:border-[#2E2824] dark:text-[#FCD34D]">
                          {aiWarnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Tooltip 1: Title */}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[13px] font-semibold text-[#1C1A19] dark:text-[#E5DFD7]">
                        Title <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
                      </label>
                      <FieldInfoTip text="Short headline shown on the campus feed (3–80 chars). Keep exact meetup spots for the private tab." />
                    </div>
                    <div className="relative mt-1.5">
                      <input
                        type="text"
                        maxLength={80}
                        value={title}
                        onChange={(e) => {
                          setTitle(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="e.g. Borrow a USB-C charger for 1 hour"
                        className="h-11 w-full rounded-xl border border-[#DDD8D0] bg-[#FCFBF9] pl-3.5 pr-14 text-[14px] text-[#0D0D0D] placeholder:text-[#78716A] transition-[border-color,background-color] outline-none focus:border-[#BFB8AC] focus:bg-white focus:outline-none focus-visible:outline-none dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:placeholder:text-[#8E8881] dark:focus:border-[#4A413A] dark:focus:bg-[#26211D]"
                      />
                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#4B4743] tabular-nums dark:text-[#B8B1A9]">
                        {title.length}/80
                      </span>
                    </div>
                  </div>

                  {/* Tooltip 2: Details */}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[13px] font-semibold text-[#1C1A19] dark:text-[#E5DFD7]">
                        Details <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
                      </label>
                      <FieldInfoTip text="Description: public info about what you need. Location: broad campus area shown on hover. Meetup Note: exact private spot revealed only after a classmate claims." />
                    </div>
                    <div className="mt-1.5 overflow-hidden rounded-2xl border border-[#DDD8D0] bg-white transition-colors focus-within:border-[#BFB8AC] dark:border-[#3A322D] dark:bg-[#211D1A] dark:focus-within:border-[#4A413A]">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] bg-[#FCFBF9] px-2.5 py-2 dark:border-[#2E2824] dark:bg-[#1B1715]">
                        <div className="inline-flex items-center gap-1">
                          {(
                            [
                              { id: "description", label: "Description" },
                              { id: "location", label: "Location" },
                              { id: "meetup", label: "Meetup Note" },
                            ] as { id: ContentTab; label: string }[]
                          ).map((tab) => {
                            const active = contentTab === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => setContentTab(tab.id)}
                                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                                  active
                                    ? "bg-[#D8FF3E] text-[#111111]"
                                    : "text-[#635E59] hover:text-[#111111] dark:text-[#A8A29C] dark:hover:text-[#FCFBF9]"
                                }`}
                              >
                                {tab.id === "meetup" && (
                                  <Lock className="h-3 w-3" />
                                )}
                                {tab.label}
                              </button>
                            );
                          })}
                        </div>

                        {contentTab === "description" && (
                          <div className="flex items-center gap-0.5 text-[#635E59] dark:text-[#A8A29C]">
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                execFormat("bold");
                              }}
                              aria-label="Bold"
                              title="Bold"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md hover:bg-[#EAE6DD] hover:text-[#111111] dark:hover:bg-[#2B2521] dark:hover:text-[#FCFBF9]"
                            >
                              <Bold className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                execFormat("italic");
                              }}
                              aria-label="Italic"
                              title="Italic"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md hover:bg-[#EAE6DD] hover:text-[#111111] dark:hover:bg-[#2B2521] dark:hover:text-[#FCFBF9]"
                            >
                              <Italic className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                execFormat("insertUnorderedList");
                              }}
                              aria-label="Bullet list"
                              title="Bullet list"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md hover:bg-[#EAE6DD] hover:text-[#111111] dark:hover:bg-[#2B2521] dark:hover:text-[#FCFBF9]"
                            >
                              <List className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                execFormat("blockquote");
                              }}
                              aria-label="Quote"
                              title="Quote"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md hover:bg-[#EAE6DD] hover:text-[#111111] dark:hover:bg-[#2B2521] dark:hover:text-[#FCFBF9]"
                            >
                              <Quote className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {contentTab === "description" && (
                        <div className="p-3.5">
                          <div
                            ref={(node) => {
                              editorRef.current = node;
                              const isMounted = node !== null;
                              setEditorMounted((prev) =>
                                prev === isMounted ? prev : isMounted
                              );
                            }}
                            contentEditable
                            suppressContentEditableWarning
                            role="textbox"
                            aria-multiline="true"
                            aria-label="Request description"
                            onInput={(e) => {
                              setDescriptionHtml(
                                sanitizeRichText(e.currentTarget.innerHTML)
                              );
                              if (formError) setFormError(null);
                            }}
                            data-placeholder="Describe what you need — highlight text and click B, I, list, or quote to format."
                            className="min-h-[104px] max-h-[180px] overflow-y-auto break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-[#0D0D0D] outline-none focus:outline-none focus-visible:outline-none empty:before:text-[#9C968F] empty:before:content-[attr(data-placeholder)] dark:text-[#FCFBF9] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                          />
                          <div className="flex items-center justify-between pt-2 text-[11px] text-[#8E8881]">
                            <span>Public on campus feed</span>
                            <span className="tabular-nums">
                              {descriptionCharCount}/600
                            </span>
                          </div>
                        </div>
                      )}

                      {contentTab === "location" && (
                        <div className="p-3.5">
                          <input
                            type="text"
                            maxLength={80}
                            value={roughLocation}
                            onChange={(e) => {
                              setRoughLocation(e.target.value);
                              if (formError) setFormError(null);
                            }}
                            placeholder="e.g. Main Library, 2nd floor"
                            className="h-10 w-full border-0 bg-transparent text-[13.5px] text-[#0D0D0D] placeholder:text-[#9C968F] outline-none ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 dark:text-[#FCFBF9]"
                          />
                          <div className="flex items-center justify-between pt-3 text-[11px] text-[#8E8881]">
                            <span>General area shown on feed</span>
                            <span className="tabular-nums">
                              {roughLocation.length}/80
                            </span>
                          </div>
                        </div>
                      )}

                      {contentTab === "meetup" && (
                        <div className="p-3.5">
                          <textarea
                            rows={3}
                            maxLength={300}
                            value={meetupNote}
                            onChange={(e) => {
                              setMeetupNote(e.target.value);
                              if (formError) setFormError(null);
                            }}
                            placeholder="Exact table, outfit, or door — unlocked ONLY after someone claims your request."
                            className="w-full resize-none border-0 bg-transparent text-[13.5px] leading-relaxed text-[#0D0D0D] placeholder:text-[#9C968F] outline-none ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 dark:text-[#FCFBF9]"
                          />
                          <div className="flex items-center justify-between pt-1 text-[11px] text-[#635E59] dark:text-[#D8FF3E]">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <Lock className="h-3 w-3" />
                              Hidden until claimed
                            </span>
                            <span className="tabular-nums text-[#8E8881]">
                              {meetupNote.length}/300
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tooltip 3: Urgency */}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[13px] font-semibold text-[#1C1A19] dark:text-[#E5DFD7]">
                        Urgency <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
                      </label>
                      <FieldInfoTip text="Pick how quickly you need help so nearby classmates can prioritize." />
                    </div>
                    <Popover.Root
                      open={urgencyMenuOpen}
                      onOpenChange={setUrgencyMenuOpen}
                    >
                      <Popover.Trigger asChild>
                        <button
                          type="button"
                          className="mt-1.5 flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-[#DDD8D0] bg-[#FCFBF9] px-3 text-[13.5px] font-semibold text-[#0D0D0D] transition-colors hover:bg-[#EFECE4] dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2521]"
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-lg border ${selectedUrgency.iconWrap}`}
                            >
                              <SelectedUrgencyIcon className="h-3.5 w-3.5" />
                            </span>
                            <span>{selectedUrgency.label}</span>
                          </span>
                          <ChevronDown className="h-4 w-4 text-[#7D7873]" />
                        </button>
                      </Popover.Trigger>

                      <Popover.Portal>
                        <Popover.Content
                          align="start"
                          sideOffset={6}
                          style={{
                            width: "var(--radix-popover-trigger-width)",
                          }}
                          className="gt-popover-content z-[60] rounded-2xl border border-[#E3DFD6] bg-white p-1.5 shadow-[0_20px_50px_-16px_rgba(17,17,17,0.22)] dark:border-[#2A2420] dark:bg-[#171412]"
                        >
                          {URGENCY_OPTIONS.map((opt) => {
                            const Icon = opt.icon;
                            const active = urgency === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setUrgency(opt.value);
                                  setUrgencyMenuOpen(false);
                                }}
                                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                                  active
                                    ? "bg-[#F4F1EA] dark:bg-[#26211D]"
                                    : "hover:bg-[#FCFBF9] dark:hover:bg-[#211D1A]"
                                }`}
                              >
                                <span className="flex items-center gap-2.5">
                                  <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${opt.iconWrap}`}
                                  >
                                    <Icon className="h-3.5 w-3.5" />
                                  </span>
                                  <span>
                                    <span className="block text-[13px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                                      {opt.label}
                                    </span>
                                    <span className="block text-[11.5px] text-[#635E59] dark:text-[#A8A29C]">
                                      {opt.hint}
                                    </span>
                                  </span>
                                </span>
                                {active && (
                                  <Check className="h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#22C55E]" />
                                )}
                              </button>
                            );
                          })}
                        </Popover.Content>
                      </Popover.Portal>
                    </Popover.Root>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="text-[12.5px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setComposerOpen(false)}
                      className="h-10 cursor-pointer rounded-full bg-[#F1EFE9] px-5 text-[13px] font-semibold text-[#4A4642] transition-colors hover:bg-[#E3DFD6] disabled:opacity-60 dark:bg-[#26211D] dark:text-[#D1CAC2] dark:hover:bg-[#332C27]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#E5390D] px-6 text-[13.5px] font-semibold text-white shadow-[0_10px_22px_-10px_rgba(229,57,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#C9300A] active:scale-[0.98] disabled:opacity-70"
                    >
                      <span>
                        {submitting
                          ? editingId !== null
                            ? "Saved"
                            : "Posted"
                          : editingId !== null
                            ? "Save changes"
                            : "Post request"}
                      </span>
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* POST SUCCESS MODAL */}
        <AnimatePresence>
          {successItem && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setSuccessItem(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-[420px] rounded-[28px] border border-[#E3DFD6] bg-white p-8 text-center shadow-[0_28px_80px_-20px_rgba(17,17,17,0.3)] dark:border-[#2A2420] dark:bg-[#171412]"
              >
                <button
                  type="button"
                  onClick={() => setSuccessItem(null)}
                  aria-label="Close"
                  className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#D8FF3E] text-[#111111] border-[2.5px] border-[#111111]">
                  <Check className="h-7 w-7" strokeWidth={3} />
                </div>

                <h2 className="mt-4 text-[22px] font-extrabold tracking-[-0.03em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                  Request live!
                </h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                  Share this Safety PIN in person only when handing off.
                </p>

                <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[#111111] px-4 py-3.5 text-white dark:bg-[#26211D]">
                  <div className="text-left">
                    <p className="text-[11px] font-medium text-[#A8A29C]">
                      Safety PIN
                    </p>
                    <p className="font-mono text-[24px] font-bold leading-tight tracking-[0.24em] text-[#D8FF3E] tabular-nums">
                      {successItem.pinCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyPin(successItem.pinCode, "success-modal")}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/12 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20"
                  >
                    {copiedId === "success-modal" ? (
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

                <div className="mt-6 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSuccessItem(null)}
                    className="h-11 cursor-pointer rounded-full border-[1.5px] border-[#111111] bg-white text-[13.5px] font-semibold text-[#111111] transition-colors hover:bg-[#F3F0E9] dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9]"
                  >
                    Manage here
                  </button>
                  <Link
                    href="/feed"
                    onClick={() => setSuccessItem(null)}
                    className="flex h-11 items-center justify-center rounded-full bg-[#E5390D] text-[13.5px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
                  >
                    View feed
                  </Link>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </AppShell>
    </Tooltip.Provider>
  );
}
