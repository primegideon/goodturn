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
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getBackendClient } from "@/lib/backend";
import { HelpRequest } from "@/lib/types";
import {
  DEFAULT_PREVIEW_REQUESTS,
  formatRelativeTime,
  generatePreviewPin,
  getInitials,
  loadPreviewProfile,
  loadPreviewRequests,
  MAX_OPEN_OWN_REQUESTS,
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
    iconWrap:
      "bg-zinc-50 text-rose-600 border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800 dark:text-rose-400",
    iconText: "text-rose-600 dark:text-rose-400",
  },
  {
    value: "today",
    label: "Today",
    hint: "Anytime before campus wraps up today",
    icon: Clock,
    iconWrap:
      "bg-zinc-50 text-amber-600 border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800 dark:text-amber-400",
    iconText: "text-amber-600 dark:text-amber-400",
  },
  {
    value: "flexible",
    label: "Flexible",
    hint: "No rush — whenever someone is nearby",
    icon: Leaf,
    iconWrap:
      "bg-zinc-50 text-emerald-600 border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800 dark:text-emerald-400",
    iconText: "text-emerald-600 dark:text-emerald-400",
  },
];

const STATUS_META: Record<
  RequestStatus,
  { label: string; dot: string; text: string }
> = {
  open: {
    label: "Open",
    dot: "bg-emerald-500",
    text: "text-zinc-800 dark:text-zinc-200",
  },
  claimed: {
    label: "Claimed",
    dot: "bg-amber-500",
    text: "text-zinc-800 dark:text-zinc-200",
  },
  completed: {
    label: "Done",
    dot: "bg-zinc-300 dark:bg-zinc-600",
    text: "text-zinc-500 dark:text-zinc-400",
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

function EmptyPencilMascot() {
  return (
    <svg
      width="92"
      height="78"
      viewBox="0 0 92 78"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="mx-auto select-none text-[#09090B] dark:text-zinc-100"
    >
      <line x1="10" y1="30" x2="82" y2="30" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="6" y="21" width="5.5" height="18" rx="2.75" fill="currentColor" />
      <rect x="13" y="24" width="4" height="12" rx="2" fill="currentColor" />
      <rect x="80.5" y="21" width="5.5" height="18" rx="2.75" fill="currentColor" />
      <rect x="75" y="24" width="4" height="12" rx="2" fill="currentColor" />
      <path d="M31 41C25 41 21 37 21 30M61 41C67 41 71 37 71 30" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M46 10L60 28V57C60 59.2 58.2 61 56 61H36C33.8 61 32 59.2 32 57V28L46 10Z" className="fill-white dark:fill-[#09090B]" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M42.2 15L46 10L49.8 15H42.2Z" fill="currentColor" />
      <rect x="32" y="51" width="28" height="10" rx="2" fill="currentColor" />
      <circle cx="41.5" cy="36" r="3.4" className="fill-white dark:fill-[#09090B]" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="50.5" cy="36" r="3.4" className="fill-white dark:fill-[#09090B]" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="42.1" cy="36" r="1.25" fill="currentColor" />
      <circle cx="51.1" cy="36" r="1.25" fill="currentColor" />
      <path d="M42.5 44C44.5 45.8 47.5 45.8 49.5 44" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M40 61V69C40 70.6 38.6 72 37 72H35M52 61V69C52 70.6 53.4 72 55 72H57" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default function CreateRequestPage() {
  const [allItems, setAllItems] = useState<PreviewRequestItem[]>(
    DEFAULT_PREVIEW_REQUESTS
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);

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
        };
      });

    setAllItems(mapped);
  }, []);

  useEffect(() => {
    let active = true;
    let unsubPreview: (() => void) | undefined;
    setNowMs(Date.now());

    async function initCreate() {
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;
        if (active && user && user.emailVerified !== false) {
          setLiveUserId(user.id);
          await loadLiveOwnRequests(user.id);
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
    if (composerOpen && contentTab === "description" && editorRef.current) {
      if (editorRef.current.innerHTML !== descriptionHtml) {
        editorRef.current.innerHTML = descriptionHtml;
      }
    }
  }, [composerOpen, contentTab, descriptionHtml]);

  // Always sort newest requests to the top of the table
  const ownRequests = useMemo(
    () =>
      allItems
        .filter((item) => item.isOwn)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [allItems]
  );

  const openOwnCount = useMemo(
    () => ownRequests.filter((item) => item.status === "open").length,
    [ownRequests]
  );

  const remainingSlots = Math.max(0, MAX_OPEN_OWN_REQUESTS - openOwnCount);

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
        "You already have 3 open requests. Complete or remove one first."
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
      toast.success("Request updated on your list and campus feed.");
      return;
    }

    if (liveUserId) {
      try {
        const backend = getBackendClient();
        const plainDesc =
          cleanDescHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() ||
          cleanTitle;
        const { data: rpcData, error } = await backend.rpc("create_request", {
          p_title: cleanTitle,
          p_description: plainDesc,
          p_rough_location: cleanLoc,
          p_urgency: urgency,
          p_meetup_note: cleanNote,
        });

        if (error) {
          setFormError(error.message || "Could not post your request.");
          return;
        }

        const result = rpcData as {
          ok?: boolean;
          error?: string;
          request_id?: number;
          pin_code?: string;
        } | null;

        if (!result?.ok || !result.request_id) {
          setFormError(result?.error || "Could not post your request.");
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
          err instanceof Error ? err.message : "Could not post your request."
        );
      }
      return;
    }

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
    setSuccessItem(newItem);
  }

  async function handleDelete(item: PreviewRequestItem) {
    if (item.status !== "open") {
      toast.error("Cannot delete a request once it has been claimed.");
      return;
    }

    if (liveUserId) {
      try {
        const backend = getBackendClient();
        const { data, error } = await backend.rpc("cancel_request", {
          p_request_id: item.id,
        });
        if (error || data !== true) {
          toast.error(error?.message || "Could not cancel this request.");
          return;
        }
        await loadLiveOwnRequests(liveUserId);
        if (selectedId === item.id) setSelectedId(null);
        toast("Request cancelled and removed from the campus feed.");
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not cancel this request."
        );
      }
      return;
    }

    const next = allItems.filter((row) => row.id !== item.id);
    setAllItems(next);
    savePreviewRequests(next);
    if (selectedId === item.id) setSelectedId(null);
    toast("Request removed from your list and campus feed.");
  }

  return (
    <Tooltip.Provider skipDelayDuration={120}>
      <AppShell borderless>
        <div className="min-h-[calc(100vh-3.5rem)] w-full px-6 py-8 sm:px-10 md:px-14 lg:px-16">
          <div
            className={`mx-auto flex flex-col gap-8 transition-[max-width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] lg:flex-row lg:items-start ${
              isSplit ? "max-w-[1260px]" : "max-w-[920px]"
            }`}
          >
            {/* LEFT / MAIN PANE: Clean 3-Column Table */}
            <motion.section
              layout
              transition={{ duration: 0.32, ease: EASE_OUT }}
              className="min-w-0 flex-1"
            >
              <header className="flex flex-wrap items-start justify-between gap-4 pb-7">
                <div>
                  <h1 className="text-[28px] font-bold tracking-[-0.03em] text-[#09090B] dark:text-white leading-tight">
                    Your Requests
                  </h1>
                  <p className="mt-1 text-[14px] text-zinc-500 dark:text-zinc-400">
                    Manage your posts, check who claimed them, and share your
                    Safety PIN in person.
                  </p>
                </div>

                {ownRequests.length > 0 && (
                  <div className="flex items-center gap-4 pt-1 shrink-0">
                    <span className="text-[12.5px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {remainingSlots} open{" "}
                      {remainingSlots === 1 ? "slot" : "slots"} left
                    </span>
                    <button
                      type="button"
                      onClick={openNewComposer}
                      disabled={remainingSlots <= 0}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#09090B] px-4 py-1.5 text-[12.5px] font-semibold text-white transition-[background-color,transform,opacity] duration-150 hover:bg-zinc-800 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
                      <span>New request</span>
                    </button>
                  </div>
                )}
              </header>

              {ownRequests.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: EASE_OUT }}
                  className="flex flex-col items-center justify-center py-24 text-center"
                >
                  <EmptyPencilMascot />
                  <h2 className="mt-6 text-[18px] font-semibold tracking-[-0.02em] text-[#09090B] dark:text-white">
                    No requests yet
                  </h2>
                  <p className="mt-1.5 max-w-[330px] text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Go on, ask for that charger before your laptop hits 1%. You
                    can keep up to 3 open requests at a time.
                  </p>
                  <button
                    type="button"
                    onClick={openNewComposer}
                    className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#09090B] px-5 py-2.5 text-[13px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.97] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.3} />
                    <span>New request</span>
                  </button>
                </motion.div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="w-full table-fixed border-collapse text-left">
                    <thead>
                      <tr className="border-b border-zinc-200/80 text-[11.5px] font-semibold uppercase tracking-[0.07em] text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
                        <th className="w-[54%] pb-3 pr-4 font-semibold">
                          Request
                        </th>
                        <th className="w-[22%] pb-3 pr-4 font-semibold">
                          Status
                        </th>
                        <th className="w-[24%] pb-3 font-semibold">
                          Claimed by
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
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
                                ? "bg-zinc-100/85 dark:bg-zinc-900"
                                : "hover:bg-zinc-50/90 dark:hover:bg-zinc-900/50"
                            }`}
                          >
                            <td className="py-4 pr-4 align-middle">
                              <div className="flex min-w-0 items-center gap-3.5">
                                <span
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${urgencyOpt.iconWrap}`}
                                >
                                  <UrgencyIcon
                                    className="h-4 w-4"
                                    strokeWidth={2.1}
                                  />
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-[14px] font-semibold tracking-[-0.01em] text-[#09090B] dark:text-zinc-100">
                                    {item.title}
                                  </p>
                                  <p className="truncate text-[12.5px] text-zinc-500 dark:text-zinc-400">
                                    {item.roughLocation} ·{" "}
                                    {formatRelativeTime(item.createdAt, nowMs)}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-4 pr-4 align-middle">
                              <span
                                className={`inline-flex items-center gap-2 text-[13px] font-medium ${statusMeta.text}`}
                              >
                                <span
                                  className={`h-2 w-2 rounded-full ${statusMeta.dot}`}
                                />
                                {statusMeta.label}
                              </span>
                            </td>

                            <td className="py-4 align-middle text-[13.5px]">
                              {item.claimedBy ? (
                                <span className="block truncate font-medium text-[#09090B] dark:text-zinc-100">
                                  {item.claimedBy}
                                </span>
                              ) : (
                                <span className="text-zinc-400 dark:text-zinc-500">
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

            {/* RIGHT PANE: Preview & Manage Panel */}
            <AnimatePresence mode="popLayout">
              {selectedRequest && (
                <motion.aside
                  key={`detail-${selectedRequest.id}`}
                  initial={{ opacity: 0, x: 24, scale: 0.985 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 20, scale: 0.985 }}
                  transition={{ duration: 0.28, ease: EASE_OUT }}
                  className="w-full shrink-0 lg:sticky lg:top-20 lg:w-[400px] xl:w-[420px]"
                >
                  <div className="min-w-0 rounded-[24px] border border-zinc-200/90 bg-white p-6 shadow-[0_20px_50px_-24px_rgba(9,9,11,0.14),0_1px_3px_rgba(9,9,11,0.04)] dark:border-zinc-800 dark:bg-[#111113]">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 text-[12.5px] font-medium">
                        <span
                          className={`inline-flex items-center gap-1.5 ${STATUS_META[selectedRequest.status].text}`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${STATUS_META[selectedRequest.status].dot}`}
                          />
                          {STATUS_META[selectedRequest.status].label}
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-700">
                          ·
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 ${getUrgencyOption(selectedRequest.urgency).iconText}`}
                        >
                          {getUrgencyOption(selectedRequest.urgency).label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        aria-label="Close preview"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <h2 className="mt-4 break-words [overflow-wrap:anywhere] text-[18px] font-semibold tracking-[-0.02em] leading-snug text-[#09090B] dark:text-white">
                      {selectedRequest.title}
                    </h2>

                    <div className="mt-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
                        Description
                      </p>
                      <div
                        className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-zinc-700 dark:text-zinc-300 [&_blockquote]:border-l-2 [&_blockquote]:border-zinc-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-zinc-500 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeRichText(
                            selectedRequest.descriptionHtml
                          ),
                        }}
                      />
                    </div>

                    <div className="mt-4 flex items-start gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                        {selectedRequest.roughLocation}
                      </span>
                    </div>

                    <div className="mt-3 rounded-xl border border-zinc-200/80 bg-zinc-50/75 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500 dark:text-zinc-400">
                        <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Private Meetup Note</span>
                      </div>
                      <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                        {selectedRequest.meetupNote}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
                      <div>
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                          Safety PIN
                        </p>
                        <p className="font-mono text-[22px] font-bold tracking-[0.22em] text-[#09090B] dark:text-white tabular-nums leading-tight">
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
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-[12.5px] font-medium text-[#09090B] transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        {copiedId === `panel-${selectedRequest.id}` ? (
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

                    <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                      {selectedRequest.status !== "open" ? (
                        <div className="flex items-center gap-2 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-[12.5px] text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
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
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#09090B] text-[13px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.98] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(selectedRequest)}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white text-[13px] font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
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
                className="w-full max-w-[540px] rounded-[24px] border border-zinc-200/80 bg-white p-6 shadow-[0_28px_80px_-20px_rgba(9,9,11,0.28)] dark:border-zinc-800 dark:bg-[#111113]"
              >
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-[19px] font-semibold tracking-[-0.025em] text-[#09090B] dark:text-white">
                    {editingId !== null ? "Edit request" : "Create a request"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    aria-label="Close modal"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  {/* Tooltip 1: Title */}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
                        Title <span className="text-rose-500">*</span>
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
                        className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pl-3.5 pr-14 text-[14px] text-[#09090B] placeholder:text-zinc-400 transition-[border-color,background-color] focus:border-[#09090B] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-zinc-500 dark:focus:bg-zinc-950"
                      />
                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-zinc-100 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-400 tabular-nums dark:border-zinc-800 dark:bg-zinc-950">
                        {title.length}/80
                      </span>
                    </div>
                  </div>

                  {/* Tooltip 2: Details (single tooltip explains all 3 tabs) */}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
                        Details <span className="text-rose-500">*</span>
                      </label>
                      <FieldInfoTip text="Description: public info about what you need. Location: broad campus area shown on hover. Meetup Note: exact private spot revealed only after a classmate claims." />
                    </div>
                    <div className="mt-1.5 overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors focus-within:border-[#09090B] dark:border-zinc-800 dark:bg-zinc-950 dark:focus-within:border-zinc-500">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 bg-zinc-50/75 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900">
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
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                                  active
                                    ? "bg-white text-[#09090B] shadow-[0_1px_2px_rgba(9,9,11,0.08)] dark:bg-zinc-800 dark:text-white"
                                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                                }`}
                              >
                                {tab.id === "meetup" && (
                                  <Lock className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                )}
                                {tab.label}
                              </button>
                            );
                          })}
                        </div>

                        {contentTab === "description" && (
                          <div className="flex items-center gap-0.5 text-zinc-500 dark:text-zinc-400">
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                execFormat("bold");
                              }}
                              aria-label="Bold"
                              title="Bold"
                              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-200/70 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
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
                              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-200/70 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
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
                              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-200/70 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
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
                              className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-zinc-200/70 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                            >
                              <Quote className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      {contentTab === "description" && (
                        <div className="p-3">
                          <div
                            ref={editorRef}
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
                            className="min-h-[104px] max-h-[180px] overflow-y-auto break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-[#09090B] focus:outline-none empty:before:text-zinc-400 empty:before:content-[attr(data-placeholder)] dark:text-zinc-100 [&_blockquote]:border-l-2 [&_blockquote]:border-zinc-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-zinc-500 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                          />
                          <div className="flex items-center justify-between pt-2 text-[11px] text-zinc-400">
                            <span>Public on campus feed</span>
                            <span className="tabular-nums">
                              {descriptionCharCount}/600
                            </span>
                          </div>
                        </div>
                      )}

                      {contentTab === "location" && (
                        <div className="p-3">
                          <input
                            type="text"
                            maxLength={80}
                            value={roughLocation}
                            onChange={(e) => {
                              setRoughLocation(e.target.value);
                              if (formError) setFormError(null);
                            }}
                            placeholder="e.g. Robarts Library, 2nd floor"
                            className="h-10 w-full bg-transparent text-[13.5px] text-[#09090B] placeholder:text-zinc-400 focus:outline-none dark:text-white"
                          />
                          <div className="flex items-center justify-between pt-3 text-[11px] text-zinc-400">
                            <span>General area shown on feed hover</span>
                            <span className="tabular-nums">
                              {roughLocation.length}/80
                            </span>
                          </div>
                        </div>
                      )}

                      {contentTab === "meetup" && (
                        <div className="p-3">
                          <textarea
                            rows={3}
                            maxLength={300}
                            value={meetupNote}
                            onChange={(e) => {
                              setMeetupNote(e.target.value);
                              if (formError) setFormError(null);
                            }}
                            placeholder="Exact table, outfit, or door — unlocked ONLY after someone claims your request."
                            className="w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-[#09090B] placeholder:text-zinc-400 focus:outline-none dark:text-white"
                          />
                          <div className="flex items-center justify-between pt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                            <span className="inline-flex items-center gap-1">
                              <Lock className="h-3 w-3" />
                              Hidden until claimed
                            </span>
                            <span className="tabular-nums text-zinc-400">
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
                      <label className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
                        Urgency <span className="text-rose-500">*</span>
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
                          className="mt-1.5 flex h-11 w-full items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-[13.5px] font-medium text-[#09090B] transition-colors hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-md border ${selectedUrgency.iconWrap}`}
                            >
                              <SelectedUrgencyIcon className="h-3.5 w-3.5" />
                            </span>
                            <span>{selectedUrgency.label}</span>
                          </span>
                          <ChevronDown className="h-4 w-4 text-zinc-400" />
                        </button>
                      </Popover.Trigger>

                      <Popover.Portal>
                        <Popover.Content
                          align="start"
                          sideOffset={6}
                          style={{
                            width: "var(--radix-popover-trigger-width)",
                          }}
                          className="gt-popover-content z-[60] rounded-xl border border-zinc-200/90 bg-white p-1.5 shadow-[0_18px_48px_-14px_rgba(9,9,11,0.22)] dark:border-zinc-800 dark:bg-[#111113]"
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
                                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                  active
                                    ? "bg-zinc-100 dark:bg-zinc-800"
                                    : "hover:bg-zinc-50 dark:hover:bg-zinc-900"
                                }`}
                              >
                                <span className="flex items-center gap-2.5">
                                  <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${opt.iconWrap}`}
                                  >
                                    <Icon className="h-3.5 w-3.5" />
                                  </span>
                                  <span>
                                    <span className="block text-[13px] font-semibold text-[#09090B] dark:text-white">
                                      {opt.label}
                                    </span>
                                    <span className="block text-[11.5px] text-zinc-500 dark:text-zinc-400">
                                      {opt.hint}
                                    </span>
                                  </span>
                                </span>
                                {active && (
                                  <Check className="h-4 w-4 shrink-0 text-[#09090B] dark:text-white" />
                                )}
                              </button>
                            );
                          })}
                        </Popover.Content>
                      </Popover.Portal>
                    </Popover.Root>
                  </div>

                  {formError && (
                    <p className="text-[12.5px] font-medium text-rose-600 dark:text-rose-400">
                      {formError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setComposerOpen(false)}
                      className="h-10 rounded-xl bg-zinc-100 px-4 text-[13px] font-medium text-zinc-700 transition-colors hover:bg-zinc-200/80 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="h-10 rounded-xl bg-[#09090B] px-5 text-[13px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.98] dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                    >
                      {editingId !== null ? "Save changes" : "Post request"}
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
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-[420px] rounded-[24px] border border-zinc-200/80 bg-white p-8 text-center shadow-[0_28px_80px_-20px_rgba(9,9,11,0.28)] dark:border-zinc-800 dark:bg-[#111113]"
              >
                <button
                  type="button"
                  onClick={() => setSuccessItem(null)}
                  aria-label="Close"
                  className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-200/70 bg-emerald-50 text-emerald-600 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <Check className="h-6 w-6" strokeWidth={2.4} />
                </div>

                <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.025em] text-[#09090B] dark:text-white">
                  Request live.
                </h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Your request is now live on the campus feed. Share this PIN in
                  person only when handing off.
                </p>

                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="text-left">
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                      Safety PIN
                    </p>
                    <p className="font-mono text-[22px] font-bold tracking-[0.24em] text-[#09090B] dark:text-white tabular-nums leading-tight">
                      {successItem.pinCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyPin(successItem.pinCode, "success-modal")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[12.5px] font-medium text-[#09090B] transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {copiedId === "success-modal" ? (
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

                <div className="mt-6 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSuccessItem(null)}
                    className="h-10 rounded-xl bg-zinc-100 text-[13px] font-medium text-zinc-700 transition-colors hover:bg-zinc-200/80 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    Manage here
                  </button>
                  <Link
                    href="/feed"
                    onClick={() => setSuccessItem(null)}
                    className="flex h-10 items-center justify-center rounded-xl border border-zinc-200 bg-white text-[13px] font-semibold text-[#09090B] transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:hover:bg-zinc-900"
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
