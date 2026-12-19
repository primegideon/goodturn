"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Lock,
  MapPin,
  Pencil,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getBackendClient } from "@/lib/backend";
import {
  DEFAULT_PREVIEW_PROFILE,
  DEFAULT_PREVIEW_REQUESTS,
  formatRelativeTime,
  getInitials,
  isRequestExpired,
  loadPreviewProfile,
  loadPreviewRequests,
  PreviewProfile,
  PreviewRequestItem,
  savePreviewProfile,
  subscribePreviewRequests,
} from "@/lib/preview-store";

type ProfileTab = "posted" | "helped" | "completed";
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const STATUS_DOT = {
  open: { label: "Open", dot: "bg-emerald-500" },
  claimed: { label: "Claimed", dot: "bg-amber-500" },
  completed: { label: "Done", dot: "bg-zinc-300 dark:bg-zinc-600" },
} as const;

function EmptyProfileTabArt({ tab }: { tab: ProfileTab }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-zinc-200/80 bg-zinc-50 text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500">
        {tab === "completed" ? (
          <CheckCircle2 className="h-7 w-7" strokeWidth={1.6} />
        ) : (
          <UserRound className="h-7 w-7" strokeWidth={1.6} />
        )}
      </div>
      <h2 className="mt-5 text-[17px] font-semibold tracking-[-0.02em] text-[#09090B] dark:text-white">
        {tab === "posted"
          ? "No requests posted yet"
          : tab === "helped"
            ? "No assists yet"
            : "Nothing completed yet"}
      </h2>
      <p className="mt-1.5 max-w-[300px] text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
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
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);

  // Edit profile modal
  const [editOpen, setEditOpen] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftHandle, setDraftHandle] = useState("");
  const [draftBio, setDraftBio] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubPreview: (() => void) | undefined;
    setNowMs(Date.now());

    async function hydrateProfile() {
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;
        if (active && user && user.emailVerified !== false) {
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

          let resolvedSchool = "Your Campus";
          if (prof?.school_id) {
            const { data: schoolData } = await backend
              .from("schools")
              .select("name")
              .eq("id", prof.school_id)
              .maybeSingle();
            if ((schoolData as { name?: string } | null)?.name) {
              resolvedSchool = (schoolData as { name: string }).name;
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
                  };
                })
            );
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
        .filter((r) => !r.isOwn && r.claimedBy === "You")
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [requests]
  );

  const completed = useMemo(
    () =>
      requests
        .filter(
          (r) =>
            r.status === "completed" && (r.isOwn || r.claimedBy === "You")
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [requests]
  );

  const activeList =
    tab === "posted" ? posted : tab === "helped" ? helped : completed;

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
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        if (sessionData?.session?.user) {
          const { data: rpcData, error } = await backend.rpc("update_profile", {
            p_full_name: cleanName,
          });
          if (error) {
            setFormError(error.message || "Could not update your display name.");
            return;
          }
          const result = rpcData as { ok?: boolean; error?: string } | null;
          if (!result?.ok) {
            setFormError(result?.error || "Could not update your display name.");
            return;
          }
        }
      } catch {
        // Preview mode when backend env is unavailable locally
      }

      const updated: PreviewProfile = {
        ...profile,
        fullName: cleanName,
        handle: cleanHandle,
        bio: draftBio.trim(),
      };
      setProfile(updated);
      savePreviewProfile(updated);
      setEditOpen(false);
      toast.success("Profile updated.");
    } finally {
      setSavingProfile(false);
    }
  }

  const tabs: { key: ProfileTab; label: string; count: number }[] = [
    { key: "posted", label: "Posted", count: posted.length },
    { key: "helped", label: "Helped", count: helped.length },
    { key: "completed", label: "Completed", count: completed.length },
  ];

  return (
    <AppShell borderless>
      <div className="min-h-[calc(100vh-3.5rem)] w-full px-6 py-10 sm:px-10 md:px-14 lg:px-16">
        <div className="mx-auto max-w-[820px]">
          {/* Profile Header (Image 2 inspired, crisp & minimal) */}
          <header className="flex flex-col gap-6 sm:flex-row sm:items-start">
            <div className="flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[28px] font-semibold tracking-[-0.03em] text-[#09090B] ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:text-white dark:ring-zinc-800">
              {getInitials(profile.fullName)}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[26px] font-bold tracking-[-0.03em] text-[#09090B] dark:text-white leading-tight">
                  {profile.fullName}
                </h1>
                <span
                  title="Verified university student"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-emerald-700 dark:text-emerald-400"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Verified
                </span>
              </div>

              <p className="mt-0.5 text-[14px] text-zinc-500 dark:text-zinc-400">
                @{profile.handle} · {profile.schoolName}
              </p>

              <div className="mt-3.5">
                <button
                  type="button"
                  onClick={openEditModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 text-[13px] font-semibold text-[#09090B] transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:hover:bg-zinc-900 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit profile</span>
                </button>
              </div>

              {/* Compact Inline Stats */}
              <div className="mt-4 flex flex-wrap items-center gap-5 text-[14px] tabular-nums">
                <span>
                  <strong className="font-semibold text-[#09090B] dark:text-white">
                    {posted.length}
                  </strong>{" "}
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Posted
                  </span>
                </span>
                <span>
                  <strong className="font-semibold text-[#09090B] dark:text-white">
                    {helped.length}
                  </strong>{" "}
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Helped
                  </span>
                </span>
                <span>
                  <strong className="font-semibold text-[#09090B] dark:text-white">
                    {completed.length}
                  </strong>{" "}
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Completed
                  </span>
                </span>
              </div>

              <p className="mt-3 max-w-[560px] text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                {profile.bio || "No bio yet."}
              </p>
            </div>
          </header>

          {/* Underline Tabs (Image 2 style) */}
          <div className="mt-9 flex items-center gap-7 border-b border-zinc-200/80 dark:border-zinc-800">
            {tabs.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`relative pb-3 text-[14.5px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? "text-[#09090B] dark:text-white"
                      : "text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300"
                  }`}
                >
                  <span>{t.label}</span>
                  {active && (
                    <motion.span
                      layoutId="profile-tab-underline"
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="absolute inset-x-0 bottom-[-1px] h-[2px] rounded-full bg-[#09090B] dark:bg-white"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          {activeList.length === 0 ? (
            <EmptyProfileTabArt tab={tab} />
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-900">
              {activeList.map((item) => {
                const status = STATUS_DOT[item.status];
                return (
                  <Link
                    key={item.id}
                    href={item.isOwn ? "/create" : `/feed?focus=${item.id}`}
                    className="flex items-center justify-between gap-4 py-4 px-2 -mx-2 rounded-xl transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-[#09090B] dark:text-zinc-100">
                        {item.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                        <span className="truncate">{item.roughLocation}</span>
                        <span>·</span>
                        <span className="tabular-nums">
                          {formatRelativeTime(item.createdAt, nowMs)}
                        </span>
                      </p>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
                      <span className={`h-2 w-2 rounded-full ${status.dot}`} />
                      {status.label}
                    </span>
                  </Link>
                );
              })}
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 px-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-[24px] border border-zinc-200/80 bg-white p-6 shadow-[0_28px_80px_-20px_rgba(9,9,11,0.28)] dark:border-zinc-800 dark:bg-[#111113]"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-[19px] font-semibold tracking-[-0.025em] text-[#09090B] dark:text-white">
                  Edit profile
                </h2>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  aria-label="Close modal"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                <div>
                  <label className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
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
                    className="mt-1.5 h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-[14px] text-[#09090B] focus:border-[#09090B] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-zinc-500"
                  />
                </div>

                <div>
                  <label className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
                    Username
                  </label>
                  <div className="relative mt-1.5">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-zinc-400">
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
                      className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pl-7 pr-3 text-[14px] text-[#09090B] focus:border-[#09090B] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-zinc-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
                    Bio
                  </label>
                  <textarea
                    rows={3}
                    maxLength={140}
                    value={draftBio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    placeholder="What you usually help with around campus…"
                    className="mt-1.5 w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-[13.5px] text-[#09090B] placeholder:text-zinc-400 focus:border-[#09090B] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-zinc-500"
                  />
                  <p className="mt-1 text-right text-[11px] text-zinc-400 tabular-nums">
                    {draftBio.length}/140
                  </p>
                </div>

                {/* Read-only verified campus info */}
                <div className="flex items-center justify-between gap-3 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-[12.5px] text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                  <span className="truncate">
                    {profile.schoolName} · {profile.email}
                  </span>
                  <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                </div>

                {formError && (
                  <p className="text-[12.5px] font-medium text-rose-600 dark:text-rose-400">
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditOpen(false)}
                    className="h-10 rounded-xl bg-zinc-100 px-4 text-[13px] font-medium text-zinc-700 hover:bg-zinc-200/80 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[#09090B] px-5 text-[13px] font-semibold text-white hover:bg-zinc-800 dark:bg-white dark:text-[#09090B] dark:hover:bg-zinc-200 cursor-pointer"
                  >
                    Save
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
