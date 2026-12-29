"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  Copy,
  Lock,
  MapPin,
  MessageCircle,
  Pencil,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CampusBadgeGrid } from "@/components/CampusBadgeGrid";
import { VerifiedCheckmark } from "@/components/VerifiedBadge";
import { EmptyProfileArtwork } from "@/components/EmptyStateArtwork";
import { ProfileSkeleton } from "@/components/Skeletons";
import { evaluateCampusBadges } from "@/lib/badges";
import { getBackendClient } from "@/lib/backend";
import { getFriendlyErrorMessage } from "@/lib/errors";
import { readStreakState } from "@/lib/streak";
import {
  DEFAULT_PREVIEW_PROFILE,
  DEFAULT_PREVIEW_REQUESTS,
  deletePreviewAccount,
  formatRelativeTime,
  getInitials,
  hasLiveBackend,
  isRequestExpired,
  loadPreviewProfile,
  loadPreviewRequests,
  previewDelay,
  PreviewProfile,
  PreviewRequestItem,
  sanitizeRichText,
  savePreviewProfile,
  subscribePreviewRequests,
} from "@/lib/preview-store";

type ProfileTab = "posted" | "helped" | "completed";
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const STATUS_DOT = {
  open: { label: "Open", dot: "bg-[#16A34A] dark:bg-[#22C55E]" },
  claimed: { label: "Claimed", dot: "bg-[#D97706] dark:bg-[#F59E0B]" },
  completed: { label: "Done", dot: "bg-[#16A34A] dark:bg-[#22C55E]" },
} as const;

const URGENCY_TEXT = {
  urgent: { label: "Urgent", className: "text-[#DC2626] dark:text-[#F87171]" },
  today: { label: "Today", className: "text-[#B45309] dark:text-[#F59E0B]" },
  flexible: { label: "Flexible", className: "text-[#4B4743] dark:text-[#B8B1A9]" },
} as const;

function EmptyProfileTabArt({ tab }: { tab: ProfileTab }) {
  return (
    <div className="mt-5 flex flex-col items-center justify-center px-6 py-16 text-center">
      <EmptyProfileArtwork tab={tab} />
      <h2 className="mt-5 text-[20px] font-extrabold tracking-[-0.03em] text-[#0D0D0D] dark:text-[#FCFBF9]">
        {tab === "posted"
          ? "No requests posted yet"
          : tab === "helped"
            ? "No assists yet"
            : "Nothing completed yet"}
      </h2>
      <p className="mt-1.5 max-w-[300px] text-[13.5px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
        {tab === "posted"
          ? "Your campus requests will appear here once you post one."
          : tab === "helped"
            ? "Claim a classmate’s request on the feed to see it here."
            : "Finished PIN-verified handoffs show up here for reference."}
      </p>
    </div>
  );
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<PreviewProfile>(
    DEFAULT_PREVIEW_PROFILE
  );
  const [requests, setRequests] = useState<PreviewRequestItem[]>(
    DEFAULT_PREVIEW_REQUESTS
  );
  const [tab, setTab] = useState<ProfileTab>("posted");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveUserId, setLiveUserId] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<
    { user_id: string; full_name: string; created_at: string }[]
  >([]);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const streakDays = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("storage", onStoreChange);
      return () => window.removeEventListener("storage", onStoreChange);
    },
    () => readStreakState(new Date(), liveUserId ?? undefined).currentStreak,
    () => 0
  );
  const [nowMs] = useState<number | undefined>(() =>
    typeof window !== "undefined" ? Date.now() : undefined
  );

  // Edit profile modal
  const [editOpen, setEditOpen] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftHandle, setDraftHandle] = useState("");
  const [draftBio, setDraftBio] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Account deletion modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const openDeleteModal = () => {
      setDeleteConfirmText("");
      setDeleteError(null);
      setDeleteOpen(true);
    };

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("action") === "delete") {
        openDeleteModal();
        params.delete("action");
        const nextSearch = params.toString();
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`
        );
      }
      window.addEventListener("goodturn-open-delete-account", openDeleteModal);
      return () => {
        window.removeEventListener("goodturn-open-delete-account", openDeleteModal);
      };
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubPreview: (() => void) | undefined;

    async function hydrateProfile() {
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;
        if (active && user && user.emailVerified !== false) {
          setLiveUserId(user.id);
          setLoadingLive(true);
          try {
            const { data: profData } = await backend
              .from("profiles")
              .select("user_id, school_id, full_name, created_at")
              .eq("user_id", user.id)
              .maybeSingle();

          const prof = profData as {
            user_id: string;
            school_id: number;
            full_name: string;
            created_at: string;
          } | null;

          let resolvedSchool = "Demo Campus";
          let resolvedSandbox = true;
          if (prof?.school_id) {
            const { data: schoolData } = await backend
              .from("schools")
              .select("name, is_sandbox")
              .eq("id", prof.school_id)
              .maybeSingle();
            const row = schoolData as { name?: string; is_sandbox?: boolean } | null;
            if (row?.name) {
              resolvedSchool = row.name;
            }
            if (typeof row?.is_sandbox === "boolean") {
              resolvedSandbox = row.is_sandbox;
            }
          }

          if (active && prof) {
            const joined = new Date(prof.created_at).toLocaleDateString(
              undefined,
              { month: "short", year: "numeric" }
            );
            setProfile({
              fullName: prof.full_name,
              handle: prof.full_name.toLowerCase().replace(/[^a-z0-9]+/g, ""),
              schoolName: resolvedSchool,
              isSandbox: resolvedSandbox,
              email: user.email ?? "",
              joinedLabel: `Joined ${joined}`,
              bio: "",
            });
          }

          const { data: reqData } = await backend
            .from("requests")
            .select(
              "id, requester_id, helper_id, title, description, rough_location, urgency, status, expires_at, created_at"
            )
            .or(`requester_id.eq.${user.id},helper_id.eq.${user.id}`)
            .order("created_at", { ascending: false });

          const { data: blockedData } = await backend.rpc("get_my_blocked_users");
          if (active && Array.isArray(blockedData)) {
            setBlockedUsers(
              blockedData as {
                user_id: string;
                full_name: string;
                created_at: string;
              }[]
            );
          }

          if (active && reqData) {
            setRequests(
              (
                reqData as {
                  id: number;
                  requester_id: string;
                  helper_id: string | null;
                  title: string;
                  description: string;
                  rough_location: string;
                  urgency: "urgent" | "today" | "flexible";
                  status: "open" | "claimed" | "completed" | "cancelled";
                  expires_at: string | null;
                  created_at: string;
                }[]
              )
                .filter((r) => r.status !== "cancelled")
                .map((r) => {
                  const requesterName =
                    r.requester_id === user.id
                      ? prof?.full_name || "You"
                      : "Classmate";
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
                    meetupNote: "",
                    urgency: r.urgency,
                    status,
                    requesterName,
                    initials: getInitials(requesterName),
                    avatarTone: "bg-zinc-900 text-white",
                    actionVerb:
                      status === "completed"
                        ? "completed"
                        : status === "claimed"
                          ? "claimed"
                          : "posted",
                    isOwn: r.requester_id === user.id,
                    claimedBy:
                      r.helper_id === user.id
                        ? "You"
                        : r.helper_id
                          ? "Classmate"
                          : null,
                    pinCode: "",
                    createdAt: r.created_at,
                    expiresAt: r.expires_at ?? undefined,
                  };
                })
            );
          }
          } finally {
            if (active) setLoadingLive(false);
          }
          return;
        }
      } catch {
        // Preview mode when backend env is unavailable locally
      }

      if (!active) return;
      setProfile(loadPreviewProfile());
      setRequests(loadPreviewRequests());
      unsubPreview = subscribePreviewRequests(() => {
        setProfile(loadPreviewProfile());
        setRequests(loadPreviewRequests());
      });
    }

    void hydrateProfile();
    return () => {
      active = false;
      unsubPreview?.();
    };
  }, []);

  const posted = useMemo(
    () =>
      requests
        .filter((r) => r.isOwn && !isRequestExpired(r, nowMs))
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [requests, nowMs]
  );

  const helped = useMemo(
    () =>
      requests
        .filter(
          (r) => !r.isOwn && r.claimedBy === "You" && !isRequestExpired(r, nowMs)
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [requests, nowMs]
  );

  const completed = useMemo(
    () =>
      requests
        .filter(
          (r) =>
            r.status === "completed" &&
            (r.isOwn || r.claimedBy === "You") &&
            !isRequestExpired(r, nowMs)
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [requests, nowMs]
  );

  const activeList = useMemo(
    () =>
      tab === "posted" ? posted : tab === "helped" ? helped : completed,
    [tab, posted, helped, completed]
  );

  const selectedRequest = useMemo(
    () => activeList.find((item) => item.id === selectedId) ?? null,
    [activeList, selectedId]
  );

  const isSplit = Boolean(selectedRequest);

  const ownBadges = useMemo(() => {
    const helpsDone = requests.filter(
      (r) => !r.isOwn && r.claimedBy === "You" && r.status === "completed"
    ).length;
    const urgentHelpsDone = requests.filter(
      (r) =>
        !r.isOwn &&
        r.claimedBy === "You" &&
        r.status === "completed" &&
        r.urgency === "urgent"
    ).length;
    return evaluateCampusBadges({
      helpsCompleted: helpsDone,
      handoffsCompleted: completed.length,
      urgentHelpsCompleted: urgentHelpsDone,
      streakDays,
      isSandbox: profile.isSandbox,
    });
  }, [requests, completed.length, streakDays, profile.isSandbox]);

  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !editOpen) {
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, editOpen]);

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

  function openEditModal() {
    setDraftName(profile.fullName);
    setDraftHandle(profile.handle);
    setDraftBio(profile.bio);
    setFormError(null);
    setEditOpen(true);
  }

  const [savingProfile, setSavingProfile] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (savingProfile) return;
    const cleanName = draftName.trim();
    const cleanHandle = draftHandle
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "");

    if (cleanName.length < 2 || cleanName.length > 80) {
      setFormError("Display name must be between 2 and 80 characters.");
      return;
    }
    if (cleanHandle.length < 2) {
      setFormError("Handle must be at least 2 characters.");
      return;
    }

    setSavingProfile(true);
    setFormError(null);
    try {
      const liveMode = hasLiveBackend();
      if (liveMode) {
        const backend = getBackendClient();
        const { data: sessionData, error: sessionError } =
          await backend.auth.getSession();
        if (sessionError || !sessionData?.session?.user) {
          setFormError("Your session expired. Please sign in again.");
          return;
        }
        const { data: rpcData, error } = await backend.rpc("update_profile", {
          p_full_name: cleanName,
        });
        if (error) {
          setFormError(
            getFriendlyErrorMessage(error, "Could not update your display name.")
          );
          return;
        }
        const result = rpcData as { ok?: boolean; error?: string } | null;
        if (!result?.ok) {
          setFormError(
            getFriendlyErrorMessage(
              result?.error,
              "Could not update your display name."
            )
          );
          return;
        }
      } else {
        await previewDelay(850);
      }

      const updated: PreviewProfile = {
        ...profile,
        fullName: cleanName,
        handle: cleanHandle,
        bio: draftBio.trim(),
      };
      const localOnlyChanged =
        liveMode &&
        (cleanHandle !== profile.handle ||
          draftBio.trim() !== profile.bio.trim());
      setProfile(updated);
      savePreviewProfile(updated);
      setEditOpen(false);
      toast.success(
        localOnlyChanged
          ? "Display name saved. Handle and bio are currently saved on this device only."
          : "Profile updated."
      );
    } catch (err) {
      setFormError(
        getFriendlyErrorMessage(err, "Could not update your profile.")
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (deletingAccount) return;
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setDeleteError("Type DELETE to confirm permanent account removal.");
      return;
    }

    setDeletingAccount(true);
    setDeleteError(null);
    try {
      if (hasLiveBackend()) {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const accessToken = (
          sessionData?.session as { access_token?: string } | undefined
        )?.access_token;

        const deleteRes = await fetch("/api/account/delete", {
          method: "POST",
          credentials: "same-origin",
          headers: accessToken
            ? { Authorization: `Bearer ${accessToken}` }
            : undefined,
        });
        if (!deleteRes.ok) {
          const body = (await deleteRes.json().catch(() => null)) as {
            error?: string;
          } | null;
          setDeleteError(
            getFriendlyErrorMessage(
              body?.error,
              "Could not delete your account."
            )
          );
          return;
        }

        try {
          await backend.auth.signOut();
        } catch {
          // User row already deleted cleanly
        }
      } else {
        await previewDelay(750);
      }

      deletePreviewAccount();
      toast.success("Account deleted.");
      window.location.replace("/");
    } catch {
      setDeleteError("Unable to delete account right now. Please try again.");
    } finally {
      setDeletingAccount(false);
    }
  }

  const tabs: { key: ProfileTab; label: string; count: number }[] = [
    { key: "posted", label: "Posted", count: posted.length },
    { key: "helped", label: "Helped", count: helped.length },
    { key: "completed", label: "Completed", count: completed.length },
  ];

  return (
    <AppShell borderless>
      <div className="min-h-[calc(100vh-3.5rem)] w-full px-5 py-8 sm:px-10 md:px-14 lg:px-16">
        <div
          className={`mx-auto transition-[max-width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            isSplit ? "max-w-[820px] lg:max-w-[1260px]" : "max-w-[820px]"
          }`}
        >
          {loadingLive ? (
            <ProfileSkeleton />
          ) : (
            <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
              <motion.div
                layout
                transition={{ duration: 0.3, ease: EASE_OUT }}
                className="min-w-0 flex-1"
              >
          {/* Profile Header Card */}
          <header className="flex flex-col gap-6 rounded-[28px] border border-[#E3DFD6] bg-white p-6 sm:flex-row sm:items-start sm:p-8 dark:border-[#2A2420] dark:bg-[#171412]">
            <div className="flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-full bg-[#111111] text-[28px] font-extrabold tracking-[-0.03em] text-[#D8FF3E] ring-4 ring-[#D8FF3E]/40 dark:bg-[#D8FF3E] dark:text-[#111111] dark:ring-[#D8FF3E]/20">
              {getInitials(profile.fullName)}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[28px] font-extrabold tracking-[-0.035em] text-[#0D0D0D] dark:text-[#FCFBF9] leading-tight">
                    {profile.fullName}
                  </h1>
                  {!profile.isSandbox && (
                    <VerifiedCheckmark size={22} className="text-[#0284C7]" />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openEditModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E3DFD6] bg-[#FCFBF9] px-4 text-[12.5px] font-bold text-[#0D0D0D] transition-colors hover:bg-[#EFECE4] dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2622] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit profile</span>
                  </button>
                </div>
              </div>

              <p className="mt-1 text-[14px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                {profile.handle.trim() ? `@${profile.handle.trim()} · ` : ""}
                {profile.schoolName}
                {profile.isSandbox ? " · Sandbox campus" : ""}
              </p>

              {/* Clean Unboxed Stats Row */}
              <div className="mt-5 flex flex-wrap items-center gap-6 sm:gap-8 text-[14px] tabular-nums">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-[18px] text-[#0D0D0D] dark:text-[#FCFBF9]">
                    {posted.length}
                  </span>
                  <span className="text-[13px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                    Posted
                  </span>
                </div>

                <div className="h-4 w-px bg-[#E3DFD6] dark:bg-[#2A2420]" />

                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-[18px] text-[#0D0D0D] dark:text-[#FCFBF9]">
                    {helped.length}
                  </span>
                  <span className="text-[13px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                    Helped
                  </span>
                </div>

                <div className="h-4 w-px bg-[#E3DFD6] dark:bg-[#2A2420]" />

                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-[18px] text-[#0D0D0D] dark:text-[#FCFBF9]">
                    {completed.length}
                  </span>
                  <span className="text-[13px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                    Completed
                  </span>
                </div>
              </div>

              <p className="mt-3.5 max-w-[560px] text-[14px] leading-relaxed text-[#4E4944] dark:text-[#CFC8BF]">
                {profile.bio || "No bio yet."}
              </p>
            </div>
          </header>

          <CampusBadgeGrid
            badges={ownBadges}
            heading="Your badges"
            subtitle="Earned from verified campus favors and completed Safety PIN handoffs."
          />

          {blockedUsers.length > 0 && (
            <section
              aria-labelledby="blocked-users-heading"
              className="mt-6 rounded-[24px] border border-[#E3DFD6] bg-white p-5 dark:border-[#2A2420] dark:bg-[#171412]"
            >
              <h2
                id="blocked-users-heading"
                className="text-[14.5px] font-bold tracking-[-0.01em] text-[#0D0D0D] dark:text-[#FCFBF9]"
              >
                Blocked users ({blockedUsers.length})
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#635E59] dark:text-[#A8A29C]">
                You and these accounts cannot see or claim each other&rsquo;s open requests.
              </p>
              <ul className="mt-3 divide-y divide-[#EFECE4] dark:divide-[#24201C]">
                {blockedUsers.map((entry) => (
                  <li
                    key={entry.user_id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <span className="truncate text-[13.5px] font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
                      {entry.full_name}
                    </span>
                    <button
                      type="button"
                      disabled={unblockingId === entry.user_id}
                      onClick={async () => {
                        if (unblockingId) return;
                        setUnblockingId(entry.user_id);
                        try {
                          const backend = getBackendClient();
                          const { error } = await backend
                            .from("user_blocks")
                            .delete()
                            .eq("blocked_id", entry.user_id);
                          if (error) {
                            toast.error(
                              getFriendlyErrorMessage(
                                error,
                                "Could not unblock this user."
                              )
                            );
                            return;
                          }
                          setBlockedUsers((prev) =>
                            prev.filter((u) => u.user_id !== entry.user_id)
                          );
                          toast.success(`Unblocked ${entry.full_name}.`);
                        } catch (err) {
                          toast.error(
                            getFriendlyErrorMessage(
                              err,
                              "Could not unblock this user."
                            )
                          );
                        } finally {
                          setUnblockingId(null);
                        }
                      }}
                      className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-full border border-[#E3DFD6] bg-[#FCFBF9] px-3.5 text-[12px] font-semibold text-[#0D0D0D] transition-colors hover:bg-[#EFECE4] disabled:opacity-50 dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2521]"
                    >
                      {unblockingId === entry.user_id ? "Unblocking" : "Unblock"}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Underline Tabs */}
          <div className="mt-8 flex items-center justify-between border-b border-[#E3DFD6] dark:border-[#2A2420]">
            <div className="flex items-center gap-7">
              {tabs.map((t) => {
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setTab(t.key);
                      setSelectedId(null);
                    }}
                    className={`relative pb-3 text-[14.5px] font-bold transition-colors cursor-pointer ${
                      active
                        ? "text-[#0D0D0D] dark:text-[#FCFBF9]"
                        : "text-[#7A736B] hover:text-[#0D0D0D] dark:text-[#9A938C] dark:hover:text-[#FCFBF9]"
                    }`}
                  >
                    <span>{t.label}</span>
                    {active && (
                      <motion.span
                        layoutId="profile-tab-underline"
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="absolute inset-x-0 bottom-[-1px] h-[2.5px] rounded-full bg-[#E5390D]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Content */}
          {activeList.length === 0 ? (
            <EmptyProfileTabArt tab={tab} />
          ) : (
            <div className="mt-5 overflow-hidden rounded-[26px] border border-[#E3DFD6] bg-white divide-y divide-[#EFECE4] dark:border-[#2A2420] dark:bg-[#171412] dark:divide-[#24201C]">
              {activeList.map((item) => {
                const status = STATUS_DOT[item.status];
                const isSelected = selectedId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setSelectedId((prev) => (prev === item.id ? null : item.id))
                    }
                    className={`group flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors ${
                      isSelected
                        ? "bg-[#F6F3EC] dark:bg-[#221D1A]"
                        : "hover:bg-[#FAF8F4] dark:hover:bg-[#1E1A17]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-bold tracking-[-0.01em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                        {item.title}
                      </p>
                      <div
                        className={`grid transition-[grid-template-rows,opacity,margin] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                          isSelected
                            ? "mt-0.5 grid-rows-[1fr] opacity-100"
                            : "mt-0 grid-rows-[0fr] opacity-0 group-hover:mt-0.5 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-visible:mt-0.5 group-focus-visible:grid-rows-[1fr] group-focus-visible:opacity-100"
                        }`}
                      >
                        <p className="flex items-center gap-1.5 overflow-hidden text-[12.5px] text-[#635E59] dark:text-[#A8A29C]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E5390D]" />
                          <span className="truncate">{item.roughLocation}</span>
                          <span>·</span>
                          <span className="tabular-nums">
                            {formatRelativeTime(item.createdAt, nowMs)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
                      <span className={`h-2 w-2 rounded-full ${status.dot}`} />
                      {status.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
              </motion.div>

              {/* In-page Preview Drawer: centered modal on phones/tablets, sticky side drawer on desktop */}
              <AnimatePresence mode="popLayout">
                {selectedRequest && (
                  <motion.aside
                    key={`profile-preview-${selectedRequest.id}`}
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
                          <span className="inline-flex items-center gap-1.5 text-[#0D0D0D] dark:text-[#FCFBF9]">
                            <span
                              className={`h-2 w-2 rounded-full ${STATUS_DOT[selectedRequest.status].dot}`}
                            />
                            {STATUS_DOT[selectedRequest.status].label}
                          </span>
                          <span className="text-[#D5D0C5] dark:text-[#3A322D]">·</span>
                          <span className={URGENCY_TEXT[selectedRequest.urgency].className}>
                            {URGENCY_TEXT[selectedRequest.urgency].label}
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
                      <p className="mt-1 text-[13px] text-[#4B4743] dark:text-[#B8B1A9]">
                        {selectedRequest.isOwn
                          ? selectedRequest.claimedBy
                            ? `Posted by you · Claimed by ${selectedRequest.claimedBy}`
                            : "Posted by you · Waiting for a helper"
                          : `Posted by ${selectedRequest.requesterName}${selectedRequest.claimedBy === "You" ? " · Claimed by you" : ""}`}
                      </p>

                      <div className="mt-4">
                        <p className="text-[11.5px] font-semibold text-[#7D7873] dark:text-[#9A938C]">
                          Description
                        </p>
                        <div
                          className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13.5px] leading-relaxed text-[#4A4642] dark:text-[#D1CAC2] [&_ul]:list-disc [&_ul]:pl-5"
                          dangerouslySetInnerHTML={{
                            __html: sanitizeRichText(selectedRequest.descriptionHtml),
                          }}
                        />
                      </div>

                      <div className="mt-4 flex items-start gap-2 text-[13.5px] font-medium text-[#4A4642] dark:text-[#D1CAC2]">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E5390D]" />
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                          {selectedRequest.roughLocation}
                        </span>
                      </div>

                      {selectedRequest.meetupNote &&
                        (selectedRequest.isOwn || selectedRequest.claimedBy === "You") && (
                          <div className="mt-3 rounded-2xl bg-[#FCFBF9] p-3.5 dark:bg-[#211D1A]">
                            <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#4A4642] dark:text-[#D1CAC2]">
                              <Lock className="h-3.5 w-3.5 text-[#111111] dark:text-[#D8FF3E]" />
                              <span>Private meetup note</span>
                            </div>
                            <p className="mt-1.5 break-words [overflow-wrap:anywhere] text-[13px] leading-relaxed text-[#4A4642] dark:text-[#D1CAC2]">
                              {selectedRequest.meetupNote}
                            </p>
                          </div>
                        )}

                      {selectedRequest.isOwn &&
                        selectedRequest.status !== "completed" &&
                        selectedRequest.pinCode && (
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
                                void copyPin(
                                  selectedRequest.pinCode,
                                  selectedRequest.id
                                )
                              }
                              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/12 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20"
                            >
                              {copiedId === selectedRequest.id ? (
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
                        )}

                      <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#EFECE4] pt-4 dark:border-[#2A2420]">
                        {(selectedRequest.status === "claimed" ||
                          selectedRequest.status === "completed") &&
                          (selectedRequest.isOwn ||
                            selectedRequest.claimedBy === "You") && (
                            <Link
                              href={`/chat?request=${selectedRequest.id}`}
                              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#111111] bg-white px-4 text-[13px] font-semibold text-[#111111] transition-colors hover:bg-[#F3F0E9] dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2A2420]"
                            >
                              <MessageCircle className="h-4 w-4" />
                              <span>
                                {selectedRequest.status === "completed"
                                  ? "View chat"
                                  : "Open chat"}
                              </span>
                            </Link>
                          )}
                        {selectedRequest.isOwn &&
                          selectedRequest.status === "claimed" && (
                            <Link
                              href={`/feed?focus=${selectedRequest.id}`}
                              className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-[#E5390D] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
                            >
                              View PIN & details
                            </Link>
                          )}
                        {selectedRequest.isOwn && selectedRequest.status === "open" && (
                          <Link
                            href={`/create?focus=${selectedRequest.id}`}
                            className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-[#E5390D] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
                          >
                            Manage in Create
                          </Link>
                        )}
                        {!selectedRequest.isOwn &&
                          selectedRequest.status === "claimed" &&
                          selectedRequest.claimedBy === "You" && (
                            <Link
                              href={`/feed?focus=${selectedRequest.id}`}
                              className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-[#E5390D] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
                            >
                              Verify PIN
                            </Link>
                          )}
                      </div>
                    </div>
                  </motion.aside>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {editOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setEditOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-[28px] border border-[#E3DFD6] bg-white p-6 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.28)] dark:border-[#2A2420] dark:bg-[#171412]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[20px] font-extrabold tracking-[-0.03em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                  Edit profile
                </h2>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  aria-label="Close modal"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#7A736B] hover:bg-[#EFECE4] hover:text-[#0D0D0D] dark:hover:bg-[#24201C] dark:hover:text-[#FCFBF9] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                <div>
                  <label className="text-[12.5px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                    Display name
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draftName}
                    onChange={(e) => {
                      setDraftName(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#E3DFD6] bg-[#FCFBF9] px-3 text-[14px] text-[#0D0D0D] outline-none focus:border-[#BFB8AC] focus:bg-white focus:outline-none focus-visible:outline-none dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:focus:border-[#4A413A] dark:focus:bg-[#26211D]"
                  />
                </div>

                <div>
                  <label className="text-[12.5px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                    Username
                  </label>
                  <div className="relative mt-1.5">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-[#7A736B]">
                      @
                    </span>
                    <input
                      type="text"
                      maxLength={24}
                      value={draftHandle}
                      onChange={(e) => {
                        setDraftHandle(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      className="h-10 w-full rounded-xl border border-[#E3DFD6] bg-[#FCFBF9] pl-7 pr-3 text-[14px] text-[#0D0D0D] outline-none focus:border-[#BFB8AC] focus:bg-white focus:outline-none focus-visible:outline-none dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:focus:border-[#4A413A] dark:focus:bg-[#26211D]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12.5px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                    Bio
                  </label>
                  <textarea
                    rows={3}
                    maxLength={140}
                    value={draftBio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    placeholder="What you usually help with around campus…"
                    className="mt-1.5 w-full resize-none rounded-xl border border-[#E3DFD6] bg-[#FCFBF9] p-3 text-[13.5px] text-[#0D0D0D] placeholder:text-[#9A938C] outline-none focus:border-[#BFB8AC] focus:bg-white focus:outline-none focus-visible:outline-none dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:focus:border-[#4A413A] dark:focus:bg-[#26211D]"
                  />
                  <p className="mt-1 text-right text-[11px] font-medium text-[#7A736B] tabular-nums">
                    {draftBio.length}/140
                  </p>
                </div>

                {/* Read-only verified campus info */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#EFECE4] bg-[#FCFBF9] px-3.5 py-2.5 text-[12.5px] font-medium text-[#635E59] dark:border-[#24201C] dark:bg-[#211D1A] dark:text-[#A8A29C]">
                  <span className="truncate">
                    {profile.schoolName} · {profile.email}
                  </span>
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#7A736B]" />
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="text-[12.5px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                  >
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={() => setEditOpen(false)}
                    className="h-10 rounded-full border border-[#E3DFD6] bg-[#FCFBF9] px-4 text-[13px] font-semibold text-[#0D0D0D] hover:bg-[#EFECE4] disabled:opacity-60 dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2622] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#E5390D] px-5 text-[13px] font-bold text-white transition-colors hover:bg-[#C9300A] disabled:opacity-70 cursor-pointer"
                  >
                    <span>{savingProfile ? "Saved" : "Save"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Account Confirmation Modal */}
      <AnimatePresence>
        {deleteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !deletingAccount && setDeleteOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[440px] rounded-[28px] border border-[#E3DFD6] bg-white p-6 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.32)] dark:border-[#2A2420] dark:bg-[#171412]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                    <AlertTriangle className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-[19px] font-extrabold tracking-[-0.03em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                      Delete your account?
                    </h2>
                    <p className="text-[12.5px] text-[#635E59] dark:text-[#A8A29C]">
                      This action is permanent and cannot be undone.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setDeleteOpen(false)}
                  aria-label="Close delete confirmation"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#7A736B] hover:bg-[#EFECE4] hover:text-[#0D0D0D] dark:hover:bg-[#24201C] dark:hover:text-[#FCFBF9] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-4 text-[13.5px] leading-relaxed text-[#4E4944] dark:text-[#CFC8BF]">
                Deleting your account permanently removes your profile, posted requests,
                Safety PINs, streak history, and temporary chats, and releases any active
                claims back to your campus feed.
              </p>

              <form onSubmit={handleDeleteAccount} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="delete-confirm-input"
                    className="block text-[12.5px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]"
                  >
                    Type <span className="font-mono text-red-600 dark:text-red-400">DELETE</span> to confirm
                  </label>
                  <input
                    id="delete-confirm-input"
                    type="text"
                    autoComplete="off"
                    disabled={deletingAccount}
                    value={deleteConfirmText}
                    onChange={(e) => {
                      setDeleteConfirmText(e.target.value);
                      if (deleteError) setDeleteError(null);
                    }}
                    placeholder="DELETE"
                    className="mt-1.5 h-10 w-full rounded-xl border border-[#E3DFD6] bg-[#FCFBF9] px-3 text-[14px] font-mono text-[#0D0D0D] focus:border-red-500 focus:bg-white focus:outline-none dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:focus:bg-[#26211D]"
                  />
                </div>

                {deleteError && (
                  <p
                    role="alert"
                    className="text-[12.5px] font-semibold text-[#DC2626] dark:text-[#F87171]"
                  >
                    {deleteError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => setDeleteOpen(false)}
                    className="h-10 rounded-full border border-[#E3DFD6] bg-[#FCFBF9] px-4 text-[13px] font-semibold text-[#0D0D0D] hover:bg-[#EFECE4] disabled:opacity-60 dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2622] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      deletingAccount ||
                      deleteConfirmText.trim().toUpperCase() !== "DELETE"
                    }
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-red-600 px-5 text-[13px] font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    <span>{deletingAccount ? "Deleted" : "Delete permanently"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
