"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Popover from "@radix-ui/react-popover";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  Home,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Monitor,
  Moon,
  Plus,
  Search,
  Sun,
  User,
  X,
} from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { GoodTurnMark } from "@/components/GoodTurnBrand";
import { ThemeMode, useTheme } from "@/components/ThemeProvider";
import {
  DEFAULT_NOTIFICATIONS,
  DEFAULT_PREVIEW_PROFILE,
  DEFAULT_PREVIEW_REQUESTS,
  formatRelativeTime,
  getInitials,
  loadNotifications,
  loadPreviewProfile,
  loadPreviewRequests,
  PreviewNotification,
  PreviewProfile,
  PreviewRequestItem,
  saveNotifications,
  subscribePreviewRequests,
} from "@/lib/preview-store";

interface AppShellProps {
  schoolName?: string;
  isSandbox?: boolean;
  fullName?: string;
  pageTitle?: string;
  /** Render a broad, borderless canvas instead of the centered card sheet */
  borderless?: boolean;
  children: React.ReactNode;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

function formatLiveLocalClock(): string {
  const now = new Date();
  const time = now.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const tzPart = now
    .toLocaleTimeString(undefined, { timeZoneName: "short" })
    .split(" ")
    .pop();
  return tzPart && tzPart !== time ? `${time} ${tzPart}` : time;
}

function ThemeSegmentedToggle({ scope }: { scope: string }) {
  const { mode, setMode } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="Appearance theme"
      className="inline-flex w-full items-center justify-between rounded-full border border-zinc-200/90 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-900"
    >
      {THEME_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = mode === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${opt.label} theme`}
            title={opt.label}
            onClick={() => setMode(opt.value)}
            className={`relative flex h-8 flex-1 items-center justify-center rounded-full transition-colors duration-150 cursor-pointer ${
              active
                ? "text-[#09090B] dark:text-white"
                : "text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300"
            }`}
          >
            {active && (
              <motion.span
                layoutId={`theme-thumb-${scope}`}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="absolute inset-0 rounded-full border border-zinc-200/90 bg-white shadow-[0_1px_3px_rgba(9,9,11,0.08)] dark:border-zinc-700 dark:bg-zinc-800"
              />
            )}
            <Icon className="relative z-10 h-4 w-4" strokeWidth={active ? 2.1 : 1.75} />
          </button>
        );
      })}
    </div>
  );
}

function MoreMenuContent({
  fullName,
  schoolName,
  isSandbox,
  initials,
  scope,
  onSignOut,
}: {
  fullName: string;
  schoolName: string;
  isSandbox: boolean;
  initials: string;
  scope: string;
  onSignOut: () => void;
}) {
  return (
    <>
      <div className="flex items-center gap-2.5 px-3 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[11px] font-semibold text-white dark:bg-zinc-100 dark:text-[#09090B]">
          {initials}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#09090B] dark:text-zinc-100 truncate">
            {fullName}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
            {isSandbox ? "Demo Campus (Sandbox)" : schoolName}
          </p>
        </div>
      </div>

      {/* Smooth 3-way Theme Toggle (replaces trust pages) */}
      <div className="px-2.5 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
        <p className="mb-2 px-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-zinc-400 dark:text-zinc-500">
          Appearance
        </p>
        <ThemeSegmentedToggle scope={scope} />
      </div>

      <div className="pt-1">
        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </>
  );
}

export function AppShell({
  schoolName: schoolNameProp,
  isSandbox = false,
  fullName: fullNameProp,
  borderless = true,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [railHovered, setRailHovered] = useState(false);

  // Live top bar state
  const [clockLabel, setClockLabel] = useState("");
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [expandedNotifId, setExpandedNotifId] = useState<string | null>(null);

  // Synced preview data
  const [profile, setProfile] = useState<PreviewProfile>(DEFAULT_PREVIEW_PROFILE);
  const [requests, setRequests] = useState<PreviewRequestItem[]>(DEFAULT_PREVIEW_REQUESTS);
  const [notifications, setNotifications] = useState<PreviewNotification[]>(
    DEFAULT_NOTIFICATIONS
  );

  useEffect(() => {
    let active = true;
    let unsubPreview: (() => void) | undefined;

    async function hydrateShell() {
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;
        if (active && user && user.emailVerified !== false) {
          const { data: profileData } = await backend
            .from("profiles")
            .select("user_id, school_id, full_name")
            .eq("user_id", user.id)
            .maybeSingle();

          const prof = profileData as {
            user_id: string;
            school_id: number;
            full_name: string;
          } | null;

          let resolvedSchool = schoolNameProp || "Your Campus";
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
            setProfile({
              fullName: prof.full_name,
              handle: prof.full_name.toLowerCase().replace(/[^a-z0-9]+/g, ""),
              schoolName: resolvedSchool,
              email: user.email ?? "",
              joinedLabel: "Verified student",
              bio: "",
            });
          }

          const { data: reqData } = await backend
            .from("requests")
            .select(
              "id, requester_id, helper_id, title, description, rough_location, urgency, status, created_at"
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
                    r.requester_id === user.id ? "You" : "Classmate";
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
                        ? "completed a handoff for"
                        : status === "claimed"
                          ? "had a peer claim"
                          : "posted a request for",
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
          if (active) setNotifications([]);
          return;
        }
      } catch {
        // Backend env unavailable locally; fall back to preview store
      }

      if (!active) return;
      setProfile(loadPreviewProfile());
      setRequests(loadPreviewRequests());
      setNotifications(loadNotifications());
      unsubPreview = subscribePreviewRequests(() => {
        setProfile(loadPreviewProfile());
        setRequests(loadPreviewRequests());
        setNotifications(loadNotifications());
      });
    }

    void hydrateShell();
    return () => {
      active = false;
      unsubPreview?.();
    };
  }, [schoolNameProp]);

  // Real user local clock updating live (client-only to avoid Next.js 16 prerender warning)
  useEffect(() => {
    const updateClock = () => {
      setClockLabel(formatLiveLocalClock());
      setNowMs(Date.now());
    };
    updateClock();
    const id = window.setInterval(updateClock, 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Cmd/Ctrl+K shortcut for search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const displayName = fullNameProp || profile.fullName || "Maya Chen";
  const displaySchool =
    schoolNameProp || profile.schoolName || "University of Toronto";
  const initials = getInitials(displayName);
  const railExpanded = railHovered || desktopMenuOpen;

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Only search requests/activities the user is involved in, and show list only after typing
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return requests
      .filter((r) => r.isOwn || r.claimedBy === "You")
      .filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.roughLocation.toLowerCase().includes(q) ||
          r.requesterName.toLowerCase().includes(q) ||
          (r.claimedBy ?? "").toLowerCase().includes(q)
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 8);
  }, [requests, searchQuery]);

  function markAllRead() {
    const next = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(next);
    saveNotifications(next);
  }

  function handleNotifClick(notif: PreviewNotification) {
    if (!notif.read) {
      const next = notifications.map((n) =>
        n.id === notif.id ? { ...n, read: true } : n
      );
      setNotifications(next);
      saveNotifications(next);
    }
    setExpandedNotifId((prev) => (prev === notif.id ? null : notif.id));
  }

  async function handleSignOut() {
    setDesktopMenuOpen(false);
    setMobileMenuOpen(false);
    try {
      const backend = getBackendClient();
      await backend.auth.signOut();
    } catch {
      // Allow UI preview sign-out redirect even when unauthenticated
    }
    router.replace("/");
  }

  const navItems = [
    { href: "/feed", label: "Feed", icon: Home, active: pathname === "/feed" },
    {
      href: "/create",
      label: "Create",
      icon: Plus,
      active: pathname === "/create",
    },
    {
      href: "/chat",
      label: "Chat",
      icon: MessageCircle,
      active: pathname === "/chat",
    },
    {
      href: "/profile",
      label: "Profile",
      icon: User,
      active: pathname === "/profile",
    },
  ];

  return (
    <div className="min-h-screen bg-white text-[#09090B] transition-colors duration-200 dark:bg-[#09090B] dark:text-zinc-100 pb-20 md:pb-0">
      {/* Desktop Hover Pop-Out Left Rail */}
      <aside
        aria-label="Primary navigation"
        onMouseEnter={() => setRailHovered(true)}
        onMouseLeave={() => setRailHovered(false)}
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col justify-between bg-white py-5 transition-[width,box-shadow,border-color,background-color] duration-220 ease-[cubic-bezier(0.23,1,0.32,1)] dark:bg-[#09090B] md:flex ${
          railExpanded
            ? "w-[216px] border-r border-zinc-200/90 shadow-[12px_0_40px_-16px_rgba(9,9,11,0.12)] dark:border-zinc-800 dark:shadow-[12px_0_40px_-16px_rgba(0,0,0,0.6)] px-3.5"
            : "w-[68px] border-r border-zinc-100 dark:border-zinc-900 px-3"
        }`}
      >
        <Link
          href="/feed"
          aria-label="GoodTurn Home"
          className="flex items-center gap-3 rounded-xl px-1 py-0.5 transition-opacity hover:opacity-90 overflow-hidden"
        >
          <GoodTurnMark size={34} />
          <span
            className={`whitespace-nowrap text-[16px] font-semibold tracking-[-0.025em] text-[#09090B] dark:text-white transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
              railExpanded
                ? "opacity-100 translate-x-0"
                : "opacity-0 -translate-x-2 pointer-events-none"
            }`}
          >
            GoodTurn
          </span>
        </Link>

        <nav className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                className={`flex h-11 items-center gap-3 rounded-xl px-2.5 overflow-hidden transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                  item.active
                    ? "bg-zinc-100 text-[#09090B] dark:bg-zinc-800 dark:text-white"
                    : "text-zinc-500 hover:bg-zinc-100/75 hover:text-[#09090B] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                }`}
              >
                <Icon
                  className="h-5 w-5 shrink-0"
                  strokeWidth={item.active ? 2.2 : 1.85}
                />
                <span
                  className={`whitespace-nowrap text-[14px] font-medium tracking-[-0.01em] transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                    railExpanded
                      ? "opacity-100 translate-x-0"
                      : "opacity-0 -translate-x-2 pointer-events-none"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Menu Popover */}
        <Popover.Root open={desktopMenuOpen} onOpenChange={setDesktopMenuOpen}>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label="Account and menu"
              className="flex h-11 w-full items-center gap-3 rounded-xl px-2.5 overflow-hidden text-zinc-500 transition-[background-color,color,transform] duration-150 hover:bg-zinc-100/80 hover:text-[#09090B] active:scale-[0.98] data-[state=open]:bg-zinc-100 data-[state=open]:text-[#09090B] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white dark:data-[state=open]:bg-zinc-800 cursor-pointer"
            >
              <Menu className="h-5 w-5 shrink-0" strokeWidth={1.9} />
              <span
                className={`whitespace-nowrap text-[14px] font-medium tracking-[-0.01em] transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                  railExpanded
                    ? "opacity-100 translate-x-0"
                    : "opacity-0 -translate-x-2 pointer-events-none"
                }`}
              >
                Menu
              </span>
            </button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              side="right"
              align="end"
              sideOffset={12}
              className="gt-popover-content z-50 w-56 rounded-2xl border border-zinc-200/90 bg-white p-1.5 shadow-[0_18px_48px_-14px_rgba(9,9,11,0.22)] dark:border-zinc-800 dark:bg-[#111113] dark:shadow-[0_18px_48px_-14px_rgba(0,0,0,0.7)] focus:outline-none"
            >
              <MoreMenuContent
                fullName={displayName}
                schoolName={displaySchool}
                isSandbox={isSandbox}
                initials={initials}
                scope="desktop"
                onSignOut={handleSignOut}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </aside>

      {/* Top Utility Bar (Image 4 style: live local time + Search + Bell, NO profile avatar) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-100/90 bg-white/85 px-4 backdrop-blur-md transition-colors dark:border-zinc-900 dark:bg-[#09090B]/85 md:pl-[92px] md:pr-8 lg:pr-12">
        <div className="flex items-center gap-2.5 md:invisible">
          <Link href="/feed" className="inline-flex items-center gap-2">
            <GoodTurnMark size={24} />
            <span className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#09090B] dark:text-white">
              GoodTurn
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {clockLabel && (
            <span className="text-[12.5px] font-medium text-zinc-400 tabular-nums dark:text-zinc-500">
              {clockLabel}
            </span>
          )}

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search requests"
            title="Search (⌘K)"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-[#09090B] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
          >
            <Search className="h-[17px] w-[17px]" strokeWidth={1.9} />
          </button>

          <Popover.Root open={notifsOpen} onOpenChange={setNotifsOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-[#09090B] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <Bell className="h-[17px] w-[17px]" strokeWidth={1.9} />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#09090B]" />
                )}
              </button>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Content
                side="bottom"
                align="end"
                sideOffset={8}
                className="gt-popover-content z-50 w-[320px] rounded-2xl border border-zinc-200/90 bg-white p-2 shadow-[0_18px_48px_-14px_rgba(9,9,11,0.22)] dark:border-zinc-800 dark:bg-[#111113] dark:shadow-[0_18px_48px_-14px_rgba(0,0,0,0.75)] focus:outline-none"
              >
                <div className="flex items-center justify-between px-2.5 py-2">
                  <p className="text-[13px] font-semibold text-[#09090B] dark:text-white">
                    Notifications
                  </p>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[11.5px] font-medium text-zinc-500 hover:text-[#09090B] dark:text-zinc-400 dark:hover:text-white cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div className="px-3 py-8 text-center text-[12.5px] text-zinc-400">
                    All caught up.
                  </div>
                ) : (
                  <div className="max-h-[340px] space-y-1.5 overflow-y-auto p-0.5">
                    {notifications.map((notif) => {
                      const isExpanded = expandedNotifId === notif.id;
                      return (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => handleNotifClick(notif)}
                          className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                            isExpanded
                              ? "border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900"
                              : "border-zinc-100 bg-white hover:border-zinc-200 hover:bg-zinc-50/70 dark:border-zinc-800/80 dark:bg-[#111113] dark:hover:border-zinc-700 dark:hover:bg-zinc-900/60"
                          }`}
                        >
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                              notif.read ? "bg-zinc-200 dark:bg-zinc-700" : "bg-rose-500"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-semibold text-[#09090B] dark:text-zinc-100 leading-snug">
                              {notif.title}
                            </p>
                            <p
                              className={`mt-0.5 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400 ${
                                isExpanded ? "" : "line-clamp-2"
                              }`}
                            >
                              {notif.body}
                            </p>
                            <p className="mt-1 text-[11px] text-zinc-400 tabular-nums">
                              {formatRelativeTime(notif.createdAt, nowMs)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </header>

      {/* Main Content Area */}
      {borderless ? (
        <main className="min-h-[calc(100vh-3.5rem)] w-full md:pl-[68px]">
          {children}
        </main>
      ) : (
        <main className="mx-auto w-full max-w-[660px] px-4 pt-6 md:pl-[100px]">
          <div className="overflow-hidden rounded-[22px] border border-zinc-200/90 bg-white shadow-[0_1px_2px_rgba(9,9,11,0.03),0_16px_40px_-24px_rgba(9,9,11,0.12)] dark:border-zinc-800 dark:bg-[#111113]">
            {children}
          </div>
        </main>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-zinc-100 bg-white/95 px-2 backdrop-blur-md dark:border-zinc-900 dark:bg-[#09090B]/95 md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              className={`flex h-11 w-14 items-center justify-center rounded-xl transition-colors ${
                item.active
                  ? "text-[#09090B] dark:text-white"
                  : "text-zinc-400 dark:text-zinc-500"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={item.active ? 2.25 : 1.9} />
            </Link>
          );
        })}

        <Popover.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label="Account and menu"
              className="flex h-11 w-14 items-center justify-center rounded-xl text-zinc-500 dark:text-zinc-400 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              side="top"
              align="end"
              sideOffset={10}
              className="gt-popover-content z-50 w-56 rounded-2xl border border-zinc-200/90 bg-white p-1.5 shadow-[0_18px_48px_-14px_rgba(9,9,11,0.22)] dark:border-zinc-800 dark:bg-[#111113] focus:outline-none"
            >
              <MoreMenuContent
                fullName={displayName}
                schoolName={displaySchool}
                isSandbox={isSandbox}
                initials={initials}
                scope="mobile"
                onSignOut={handleSignOut}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </nav>

      {/* Global Quick Search Modal */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setSearchOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/25 px-4 pt-[12vh] backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[520px] overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-[0_28px_80px_-20px_rgba(9,9,11,0.3)] dark:border-zinc-800 dark:bg-[#111113]"
            >
              <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
                <Search className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search requests, spots, or classmates…"
                  className="w-full bg-transparent text-[14px] text-[#09090B] placeholder:text-zinc-400 focus:outline-none dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-[#09090B] dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[340px] overflow-y-auto p-1.5">
                {!searchQuery.trim() ? (
                  <p className="px-3 py-8 text-center text-[13px] text-zinc-400">
                    Type to search your requests and handoffs…
                  </p>
                ) : searchResults.length === 0 ? (
                  <p className="px-3 py-8 text-center text-[13px] text-zinc-400">
                    No matching activity found.
                  </p>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery("");
                        router.push(
                          item.isOwn ? "/create" : `/feed?focus=${item.id}`
                        );
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-zinc-100/80 dark:hover:bg-zinc-900 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium text-[#09090B] dark:text-zinc-100">
                          {item.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-zinc-500 dark:text-zinc-400">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{item.roughLocation}</span>
                          <span>·</span>
                          <span>{item.isOwn ? "Posted by you" : item.requesterName}</span>
                        </p>
                      </div>
                      <span className="shrink-0 text-[11.5px] text-zinc-400 tabular-nums">
                        {formatRelativeTime(item.createdAt, nowMs)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
