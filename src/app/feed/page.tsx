"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  Clock,
  Inbox,
  KeyRound,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { HelpRequest, Profile, RequestUrgency, School } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { RequestComposerModal } from "@/components/RequestComposerModal";
import { Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type UrgencyFilter = "all" | RequestUrgency;

interface FeedRequestRow extends HelpRequest {
  profiles?: { full_name?: string } | { full_name?: string }[] | null;
}

interface NewlyCreatedPin {
  requestId: number;
  pinCode: string;
  title: string;
}

const URGENCY_FILTERS: { value: UrgencyFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "urgent", label: "Urgent" },
  { value: "today", label: "Today" },
  { value: "flexible", label: "Flexible" },
];

const URGENCY_BADGE: Record<
  RequestUrgency,
  { label: string; variant: "amber" | "teal" | "neutral" }
> = {
  urgent: { label: "Urgent", variant: "amber" },
  today: { label: "Today", variant: "teal" },
  flexible: { label: "Flexible", variant: "neutral" },
};

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "ST"
  );
}

function getRequesterName(row: FeedRequestRow): string {
  if (!row.profiles) return "Classmate";
  if (Array.isArray(row.profiles)) {
    return row.profiles[0]?.full_name || "Classmate";
  }
  return row.profiles.full_name || "Classmate";
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatTimeRemaining(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return "Expiring";
  const mins = Math.ceil(diffMs / 60000);
  if (mins < 60) return `${mins}m left`;
  const hours = Math.floor(mins / 60);
  return `${hours}h left`;
}

export default function FeedPage() {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [requests, setRequests] = useState<FeedRequestRow[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [createdPin, setCreatedPin] = useState<NewlyCreatedPin | null>(null);

  const fetchOpenRequests = useCallback(async (schoolId: number) => {
    const backend = getBackendClient();
    await backend.rpc("release_stale_claims");

    const nowIso = new Date().toISOString();
    const { data, error } = await backend
      .from("requests")
      .select(
        "id, school_id, requester_id, helper_id, title, description, rough_location, urgency, status, expires_at, created_at, claimed_at, claim_expires_at, completed_at, profiles!requests_requester_id_fkey(full_name)"
      )
      .eq("school_id", schoolId)
      .eq("status", "open")
      .gt("expires_at", nowIso)
      .order("created_at", { ascending: false });

    if (error) throw error;
    setRequests((data as FeedRequestRow[] | null) ?? []);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialFeed() {
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;

        if (!user) {
          router.replace("/auth");
          return;
        }
        if (user.emailVerified === false) {
          router.replace("/auth?verify=pending");
          return;
        }

        const { data: profileData, error: profileError } = await backend
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!active) return;

        if (!profileData) {
          router.replace("/onboarding");
          return;
        }

        const userProfile = profileData as Profile;

        const { data: schoolData, error: schoolError } = await backend
          .from("schools")
          .select("*")
          .eq("id", userProfile.school_id)
          .single();

        if (schoolError) throw schoolError;
        if (!active) return;

        setProfile(userProfile);
        setSchool(schoolData as School);
        await fetchOpenRequests(userProfile.school_id);
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Could not load your campus feed."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitialFeed();
    return () => {
      active = false;
    };
  }, [fetchOpenRequests, router]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("compose") === "1") {
      setComposerOpen(true);
    }
    if (params.get("focus") === "search") {
      searchInputRef.current?.focus();
    }
  }, []);

  async function handleRefresh() {
    if (!profile || refreshing) return;
    setRefreshing(true);
    try {
      await fetchOpenRequests(profile.school_id);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not refresh campus feed."
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRequestCreated(result: NewlyCreatedPin) {
    setComposerOpen(false);
    setCreatedPin(result);
    toast.success("Request posted to your campus feed.");
    if (profile) {
      try {
        await fetchOpenRequests(profile.school_id);
      } catch {
        // Keep PIN confirmation visible even if refresh lags
      }
    }
  }

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (urgencyFilter !== "all" && req.urgency !== urgencyFilter) {
        return false;
      }
      if (!q) return true;
      return (
        req.title.toLowerCase().includes(q) ||
        req.rough_location.toLowerCase().includes(q)
      );
    });
  }, [requests, searchQuery, urgencyFilter]);

  const hasActiveFilters =
    urgencyFilter !== "all" || searchQuery.trim().length > 0;

  if (loading) {
    return (
      <div className="min-h-screen ambient-canvas flex items-center justify-center px-4">
        <div className="w-full max-w-[640px] rounded-[26px] border border-stone-200/90 bg-white p-6 space-y-5 animate-pulse">
          <div className="h-10 w-full rounded-xl bg-stone-100" />
          <div className="h-9 w-2/3 rounded-xl bg-stone-100" />
          <div className="h-28 w-full rounded-2xl bg-stone-100" />
          <div className="h-28 w-full rounded-2xl bg-stone-100" />
        </div>
      </div>
    );
  }

  if (errorMessage && (!profile || !school)) {
    return (
      <div className="min-h-screen auth-canvas flex items-center justify-center px-4">
        <div className="max-w-sm rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-medium text-zinc-900">{errorMessage}</p>
          <Button
            onClick={() => router.replace("/auth")}
            className="mt-4 w-full"
          >
            Back to Sign In
          </Button>
        </div>
      </div>
    );
  }

  if (!profile || !school) return null;

  return (
    <AppShell
      schoolName={school.name}
      isSandbox={school.is_sandbox}
      fullName={profile.full_name}
      onComposeClick={() => setComposerOpen(true)}
      onSearchClick={() => searchInputRef.current?.focus()}
    >
      {/* Newly Posted PIN Callout */}
      <AnimatePresence>
        {createdPin && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-b border-teal-200/80 bg-teal-50/75 px-5 py-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-teal-950">
                    Request posted: &ldquo;{createdPin.title}&rdquo;
                  </p>
                  <p className="mt-0.5 text-xs text-teal-900">
                    Your 4-digit Safety PIN is{" "}
                    <span className="inline-flex items-center rounded-md bg-white px-2 py-0.5 font-mono text-sm font-bold tracking-widest text-zinc-900 border border-teal-200">
                      {createdPin.pinCode}
                    </span>
                    . Share it only when you meet your helper in person.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreatedPin(null)}
                aria-label="Dismiss PIN notice"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inline Quick Composer Row (Threads-inspired) */}
      <div className="flex items-center justify-between gap-3 border-b border-stone-200/80 px-5 py-4">
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="flex flex-1 items-center gap-3 text-left group cursor-pointer"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white">
            {getInitials(profile.full_name)}
          </span>
          <span className="text-sm text-stone-400 transition-colors group-hover:text-stone-600">
            Need a hand with something on campus?
          </span>
        </button>
        <Button
          size="sm"
          onClick={() => setComposerOpen(true)}
          className="shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Post</span>
        </Button>
      </div>

      {/* Urgency Filter Chips & Keyword Search */}
      <div className="flex flex-col gap-3 border-b border-stone-200/80 bg-stone-50/45 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex items-center gap-1.5 overflow-x-auto"
          role="group"
          aria-label="Filter by urgency"
        >
          {URGENCY_FILTERS.map((filter) => {
            const active = urgencyFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setUrgencyFilter(filter.value)}
                className={`min-h-8 shrink-0 rounded-full px-3 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "border border-stone-200 bg-white text-stone-600 hover:text-zinc-900"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or spot..."
              aria-label="Search requests by title or rough location"
              className="h-9 w-full rounded-full border border-stone-200 bg-white pl-8 pr-3 text-xs text-zinc-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/12"
            />
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Refresh feed"
            title="Refresh feed"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-50 hover:text-zinc-900 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Feed Body */}
      {errorMessage ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-zinc-900">{errorMessage}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="mt-4"
          >
            Try Again
          </Button>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-stone-200/90 bg-stone-50 text-stone-500">
            <Inbox className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-zinc-900">
            {hasActiveFilters
              ? "No matching requests"
              : "No open requests yet"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-stone-600">
            {hasActiveFilters
              ? "Try clearing your search or urgency filter to see everything open on campus."
              : "Be the first to ask for a hand—or check back shortly as classmates post."}
          </p>
          <div className="mt-5">
            {hasActiveFilters ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setUrgencyFilter("all");
                  setSearchQuery("");
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Button size="sm" onClick={() => setComposerOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                <span>Post a Request</span>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="divide-y divide-stone-100">
          {filteredRequests.map((req) => {
            const requesterName = getRequesterName(req);
            const isOwn = req.requester_id === profile.user_id;
            const urgencyMeta = URGENCY_BADGE[req.urgency];

            return (
              <article
                key={req.id}
                className="px-5 py-4.5 transition-colors hover:bg-stone-50/55"
              >
                <div className="flex items-start gap-3">
                  <div
                    aria-hidden="true"
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      isOwn
                        ? "bg-teal-700 text-white"
                        : "bg-zinc-900 text-white"
                    }`}
                  >
                    {getInitials(requesterName)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-zinc-900 truncate">
                          {requesterName}
                        </span>
                        <span className="text-xs text-stone-400">
                          {formatRelativeTime(req.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Badge variant={urgencyMeta.variant}>
                          {urgencyMeta.label}
                        </Badge>
                        {isOwn && <Badge variant="neutral">Yours</Badge>}
                      </div>
                    </div>

                    <h2 className="mt-1.5 text-[15px] font-semibold leading-snug text-zinc-900">
                      {req.title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-stone-600 line-clamp-2">
                      {req.description}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 font-medium text-stone-700">
                          <MapPin className="h-3 w-3 text-teal-700" />
                          <span>{req.rough_location}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-stone-500">
                          <Clock className="h-3 w-3" />
                          <span>{formatTimeRemaining(req.expires_at)}</span>
                        </span>
                      </div>

                      <Link
                        href={`/requests/${req.id}`}
                        className="inline-flex min-h-9 items-center rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-colors hover:bg-zinc-900 hover:text-white hover:border-zinc-900"
                      >
                        {isOwn ? "Manage" : "View & Claim"}
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <RequestComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onCreated={handleRequestCreated}
      />
    </AppShell>
  );
}
