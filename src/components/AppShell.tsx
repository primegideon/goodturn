"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Popover from "@radix-ui/react-popover";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  Compass,
  FileText,
  Flame,
  Home,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Monitor,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Snowflake,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
import { OnboardingTour } from "@/components/OnboardingTour";
import {
  clearPendingOnboardingTour,
  hasPendingOnboardingTour,
  markOnboardingTourCompleted,
  markOnboardingTourPending,
} from "@/lib/onboarding-tour";
import { getBackendClient } from "@/lib/backend";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";
import { GoodTurnAssistantDrawer } from "@/components/GoodTurnAssistantDrawer";
import { LoopMark } from "@/components/LoopMark";
import { LegalModal } from "@/components/LegalModal";
import { ThemeMode, useTheme } from "@/components/ThemeProvider";
import { UTurnSpinner } from "@/components/UTurnSpinner";
import { VerifiedCheckmark } from "@/components/VerifiedBadge";
import { ensureProfileExists } from "@/lib/ensure-profile";
import { LegalDocKey } from "@/lib/legal-content";
import {
  DEFAULT_STREAK_STATE,
  formatStreakLabel,
  MAX_STREAK_FREEZE_DAYS,
  recordStreakActivity,
  StreakState,
} from "@/lib/streak";
import {
  CHAT_SEEN_EVENT,
  clearLocalUserData,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_PREVIEW_PROFILE,
  DEFAULT_PREVIEW_REQUESTS,
  formatRelativeTime,
  getInitials,
  getSeenChatStorageKey,
  getSessionMarker,
  hasLiveBackend,
  hasUnseenChatMessage,
  IncomingChatMarker,
  isRequestExpired,
  isSessionInactive,
  loadChatMessages,
  loadNotifications,
  loadPreviewProfile,
  loadPreviewRequests,
  loadReadNotifIds,
  markNotifIdsRead,
  markSignedIn,
  markSignedOut,
  previewDelay,
  PreviewNotification,
  PreviewProfile,
  PreviewRequestItem,
  recordUserActivity,
  saveNotifications,
  subscribePreviewRequests,
} from "@/lib/preview-store";
import {
  buildAuthRedirectUrl,
  resolveRouteAccess,
} from "@/lib/navigation-guard";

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
      className="inline-flex w-full items-center justify-between rounded-full border border-[#E3DFD6] bg-[#F4F1EA] p-1 dark:border-[#2A2420] dark:bg-[#211D1A]"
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
                ? "text-[#111111]"
                : "text-[#7A746D] hover:text-[#111111] dark:text-[#9A938C] dark:hover:text-[#FCFBF9]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={`theme-thumb-${scope}`}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="absolute inset-0 rounded-full bg-[#D8FF3E] shadow-[0_2px_8px_-2px_rgba(0,0,0,0.12)]"
              />
            )}
            <Icon className="relative z-10 h-4 w-4" strokeWidth={active ? 2.2 : 1.75} />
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
  signingOut,
  onOpenLegal,
  onStartTour,
  onDeleteAccount,
  onSignOut,
}: {
  fullName: string;
  schoolName: string;
  isSandbox: boolean;
  initials: string;
  scope: string;
  signingOut: boolean;
  onOpenLegal: (doc: LegalDocKey) => void;
  onStartTour: () => void;
  onDeleteAccount: () => void;
  onSignOut: () => void;
}) {
  return (
    <>
      <div className="flex items-center gap-2.5 border-b border-[#EFECE4] px-3 py-2.5 dark:border-[#2A2420]">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[11px] font-bold text-[#D8FF3E] dark:bg-[#D8FF3E] dark:text-[#111111]">
          {initials}
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1 truncate text-xs font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
            <span className="truncate">{fullName}</span>
            {!isSandbox && <VerifiedCheckmark size={14} />}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#4B4743] dark:text-[#B8B1A9]">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isSandbox ? "bg-[#D97706]" : "bg-[#16A34A]"
              }`}
            />
            <span className="truncate">
              {isSandbox ? "Demo Campus" : schoolName}
            </span>
          </p>
        </div>
      </div>

      {/* Smooth 3-way Theme Toggle */}
      <div className="border-b border-[#EFECE4] px-2.5 py-2.5 dark:border-[#2A2420]">
        <p className="mb-2 px-0.5 text-[11px] font-medium text-[#4B4743] dark:text-[#B8B1A9]">
          Appearance
        </p>
        <ThemeSegmentedToggle scope={scope} />
      </div>

      {/* Interactive Onboarding Tour trigger */}
      <div className="border-b border-[#EFECE4] py-1 dark:border-[#2A2420]">
        <button
          type="button"
          onClick={onStartTour}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#4A4642] transition-colors hover:bg-[#F3F0E9] hover:text-[#0D0D0D] dark:text-[#CFC8BF] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9]"
        >
          <Compass className="h-3.5 w-3.5 shrink-0 text-[#7D7873] dark:text-[#9A938C]" />
          <span>Take a quick tour</span>
        </button>
      </div>

      {/* Trust & Legal modal triggers */}
      <div className="border-b border-[#EFECE4] py-1 dark:border-[#2A2420]">
        <button
          type="button"
          onClick={() => onOpenLegal("terms")}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#4A4642] transition-colors hover:bg-[#F3F0E9] hover:text-[#0D0D0D] dark:text-[#CFC8BF] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9]"
        >
          <FileText className="h-3.5 w-3.5 shrink-0 text-[#7D7873] dark:text-[#9A938C]" />
          <span>Terms of Service</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenLegal("privacy")}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#4A4642] transition-colors hover:bg-[#F3F0E9] hover:text-[#0D0D0D] dark:text-[#CFC8BF] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9]"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#7D7873] dark:text-[#9A938C]" />
          <span>Privacy Policy</span>
        </button>
      </div>

      <div className="space-y-0.5 pt-1">
        <button
          type="button"
          onClick={onDeleteAccount}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#635E59] transition-colors hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:text-[#A8A29C] dark:hover:bg-[#F87171]/10 dark:hover:text-[#F87171]"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
          <span>Delete account</span>
        </button>
        <button
          type="button"
          disabled={signingOut}
          onClick={onSignOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#DC2626] transition-colors hover:bg-[#DC2626]/10 disabled:opacity-60 dark:text-[#F87171] dark:hover:bg-[#F87171]/10 cursor-pointer"
        >
          {!signingOut && <LogOut className="h-3.5 w-3.5" />}
          <span>{signingOut ? "Signing out" : "Sign out"}</span>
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
  const [signingOut, setSigningOut] = useState(false);

  // Live top bar state
  const [clockLabel, setClockLabel] = useState("");
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [expandedNotifId, setExpandedNotifId] = useState<string | null>(null);
  const [streak, setStreak] = useState<StreakState>(DEFAULT_STREAK_STATE);
  const [streakOpen, setStreakOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocKey | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [authState, setAuthState] = useState<
    "checking" | "allowed" | "redirecting" | "error"
  >("checking");

  // Synced preview data
  const [profile, setProfile] = useState<PreviewProfile>(DEFAULT_PREVIEW_PROFILE);
  const [requests, setRequests] = useState<PreviewRequestItem[]>(DEFAULT_PREVIEW_REQUESTS);
  const [notifications, setNotifications] = useState<PreviewNotification[]>(
    DEFAULT_NOTIFICATIONS
  );
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const [liveUserId, setLiveUserId] = useState<string | null>(null);
  const liveUserIdRef = useRef<string | null>(null);
  const incomingMsgsRef = useRef<IncomingChatMarker[]>([]);

  useEffect(() => {
    let active = true;
    let unsubPreview: (() => void) | undefined;

    async function verifyAndHydrate() {
      const marker = getSessionMarker();
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (!hasLiveBackend()) {
        const decision = resolveRouteAccess({
          routeKind: "protected",
          currentPathWithSearch: currentPath,
          hasLiveBackend: false,
          sessionMarker: marker,
          hasUser: false,
          emailVerified: false,
        });
        if (!decision.allow && decision.redirectTo) {
          if (active) setAuthState("redirecting");
          window.location.replace(decision.redirectTo);
          return;
        }
        if (active) setAuthState("allowed");
      }

      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;
        if (hasLiveBackend()) {
          const decision = resolveRouteAccess({
            routeKind: "protected",
            currentPathWithSearch: currentPath,
            hasLiveBackend: true,
            sessionMarker: marker,
            hasUser: Boolean(user),
            emailVerified: user?.emailVerified === true,
          });
          if (!decision.allow && decision.redirectTo) {
            if (!user) markSignedOut();
            if (active) setAuthState("redirecting");
            window.location.replace(decision.redirectTo);
            return;
          }
        }

        if (active && user && user.emailVerified === true) {
          if (isSessionInactive()) {
            markSignedOut();
            clearLocalUserData();
            try {
              await backend.auth.signOut();
            } catch {
              // Proceed to auth screen
            }
            if (active) setAuthState("redirecting");
            window.location.replace("/auth?reason=inactive");
            return;
          }
          markSignedIn();
          liveUserIdRef.current = user.id;
          setLiveUserId(user.id);
          setStreak(recordStreakActivity(new Date(), user.id));
          setAuthState("allowed");
          const { created } = await ensureProfileExists(backend, user);
          if (!active) return;
          if (created) {
            markOnboardingTourPending();
            setTourOpen(true);
          }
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
          let resolvedSandbox = isSandbox;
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
            setProfile({
              fullName: prof.full_name,
              handle: prof.full_name.toLowerCase().replace(/[^a-z0-9]+/g, ""),
              schoolName: resolvedSchool,
              isSandbox: resolvedSandbox,
              email: user.email ?? "",
              joinedLabel: resolvedSandbox
                ? "Demo Campus visitor"
                : "Verified student",
              bio: "",
            });
          }

          const { data: reqData } = await backend
            .from("requests")
            .select(
              "id, requester_id, helper_id, title, description, rough_location, urgency, status, created_at, profiles!requests_requester_id_fkey(full_name)"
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
                  profiles?:
                    | { full_name?: string | null }
                    | { full_name?: string | null }[]
                    | null;
                }[]
              )
                .filter((r) => r.status !== "cancelled")
                .map((r) => {
                  const joinedProfile = Array.isArray(r.profiles)
                    ? r.profiles[0]
                    : r.profiles;
                  const requesterName =
                    r.requester_id === user.id
                      ? "You"
                      : joinedProfile?.full_name?.trim() || "Classmate";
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
          const buildLiveNotifications = async () => {
            const readIds = loadReadNotifIds(user.id);
            const liveItems: PreviewNotification[] = [];

            const { data: myReqs } = await backend
              .from("requests")
              .select("id, requester_id, helper_id, title, status, claimed_at, created_at")
              .or(`requester_id.eq.${user.id},helper_id.eq.${user.id}`)
              .neq("status", "cancelled")
              .order("created_at", { ascending: false })
              .limit(20);

            const reqList = (myReqs as
              | {
                  id: number;
                  requester_id: string;
                  helper_id: string | null;
                  title: string;
                  status: string;
                  claimed_at: string | null;
                  created_at: string;
                }[]
              | null) ?? [];

            const reqTitleById = new Map<number, string>();
            for (const r of reqList) {
              reqTitleById.set(r.id, r.title);
              if (r.requester_id === user.id && r.status === "claimed") {
                const nid = `claim-${r.id}`;
                liveItems.push({
                  id: nid,
                  title: "Request claimed",
                  body: `A classmate claimed "${r.title}". Share your Safety PIN when you meet.`,
                  createdAt: r.claimed_at || r.created_at,
                  read: readIds.has(nid),
                  href: `/feed?focus=${r.id}`,
                });
              }
            }

            const participantIds = reqList
              .filter((r) => r.status === "claimed" || r.status === "completed")
              .map((r) => r.id);

            const incomingMsgs: IncomingChatMarker[] = [];
            if (participantIds.length > 0) {
              const { data: msgRows } = await backend
                .from("messages")
                .select("id, request_id, sender_id, body, created_at")
                .in("request_id", participantIds)
                .neq("sender_id", user.id)
                .order("created_at", { ascending: false })
                .limit(25);

              for (const m of (msgRows as
                | {
                    id: string;
                    request_id: number;
                    sender_id: string | null;
                    body: string;
                    created_at: string;
                  }[]
                | null) ?? []) {
                incomingMsgs.push({
                  requestId: m.request_id,
                  createdAt: m.created_at,
                });
                const nid = `msg-${m.id}`;
                const title = reqTitleById.get(m.request_id) || "Campus handoff";
                liveItems.push({
                  id: nid,
                  title: `New message · ${title}`,
                  body: m.body.slice(0, 120),
                  createdAt: m.created_at,
                  read: readIds.has(nid),
                  href: `/chat?request=${m.request_id}`,
                });
              }
            }

            incomingMsgsRef.current = incomingMsgs;
            const unreadChat = hasUnseenChatMessage(incomingMsgs, user.id);

            liveItems.sort(
              (a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
            if (active) {
              setNotifications(liveItems.slice(0, 15));
              setHasUnreadChat(unreadChat);
            }
          };

          await buildLiveNotifications();
          void backend.rpc("touch_presence").then(() => undefined, () => undefined);
          const notifPoll = window.setInterval(() => {
            if (active && document.visibilityState === "visible") {
              void buildLiveNotifications();
            }
          }, 15_000);
          const presencePoll = window.setInterval(() => {
            if (active && document.visibilityState === "visible") {
              void backend.rpc("touch_presence").then(() => undefined, () => undefined);
            }
          }, 60_000);
          unsubPreview = () => {
            window.clearInterval(notifPoll);
            window.clearInterval(presencePoll);
          };
          return;
        }
      } catch {
        if (hasLiveBackend()) {
          if (active) setAuthState("error");
          return;
        }
        // Backend env unavailable locally; fall back to preview store
      }

      if (!active) return;
      if (!hasLiveBackend()) {
        const currentPath = `${window.location.pathname}${window.location.search}`;
        const decision = resolveRouteAccess({
          routeKind: "protected",
          currentPathWithSearch: currentPath,
          hasLiveBackend: false,
          sessionMarker: getSessionMarker(),
          hasUser: false,
          emailVerified: false,
        });
        if (!decision.allow && decision.redirectTo) {
          setAuthState("redirecting");
          window.location.replace(decision.redirectTo);
          return;
        }
        if (isSessionInactive()) {
          markSignedOut();
          clearLocalUserData();
          setAuthState("redirecting");
          window.location.replace("/auth?reason=inactive");
          return;
        }
        recordUserActivity();
        setAuthState("allowed");
      }
      const syncPreviewChatDot = () => {
        const incoming: IncomingChatMarker[] = loadChatMessages()
          .filter((m) => m.sender === "them")
          .map((m) => ({ requestId: m.requestId, createdAt: m.sentAt }));
        incomingMsgsRef.current = incoming;
        setHasUnreadChat(hasUnseenChatMessage(incoming, null));
      };

      setProfile(loadPreviewProfile());
      setRequests(loadPreviewRequests());
      setNotifications(loadNotifications());
      syncPreviewChatDot();
      unsubPreview = subscribePreviewRequests(() => {
        setProfile(loadPreviewProfile());
        setRequests(loadPreviewRequests());
        setNotifications(loadNotifications());
        syncPreviewChatDot();
      });
    }

    async function recheckAuthOnly() {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (!hasLiveBackend()) {
        const decision = resolveRouteAccess({
          routeKind: "protected",
          currentPathWithSearch: currentPath,
          hasLiveBackend: false,
          sessionMarker: getSessionMarker(),
          hasUser: false,
          emailVerified: false,
        });
        if (!decision.allow && decision.redirectTo) {
          setAuthState("redirecting");
          window.location.replace(decision.redirectTo);
        }
        return;
      }
      try {
        const backend = getBackendClient();
        const { data } = await backend.auth.getSession();
        const user = data?.session?.user;
        const decision = resolveRouteAccess({
          routeKind: "protected",
          currentPathWithSearch: currentPath,
          hasLiveBackend: true,
          sessionMarker: getSessionMarker(),
          hasUser: Boolean(user),
          emailVerified: user?.emailVerified === true,
        });
        if (!decision.allow && decision.redirectTo) {
          if (!user) markSignedOut();
          setAuthState("redirecting");
          window.location.replace(decision.redirectTo);
        }
      } catch {
        // Keep current view if session check temporarily fails offline
      }
    }

    const onPageShow = () => {
      void recheckAuthOnly();
    };
    const onPopState = () => {
      void recheckAuthOnly();
    };
    const onFocus = () => {
      void recheckAuthOnly();
    };
    const recomputeUnreadChat = () => {
      if (!active) return;
      setHasUnreadChat(
        hasUnseenChatMessage(incomingMsgsRef.current, liveUserIdRef.current)
      );
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "goodturn_session_state_v1" && e.newValue !== "signed_in") {
        const currentPath = `${window.location.pathname}${window.location.search}`;
        setAuthState("redirecting");
        window.location.replace(buildAuthRedirectUrl(currentPath));
        return;
      }
      if (e.key === getSeenChatStorageKey(liveUserIdRef.current)) {
        recomputeUnreadChat();
      }
    };

    void verifyAndHydrate();
    let lastRecorded = Date.now();
    const bumpActivity = () => {
      const now = Date.now();
      if (now - lastRecorded >= 30_000) {
        lastRecorded = now;
        recordUserActivity(now);
      }
    };
    const checkInactivity = () => {
      if (!active || !isSessionInactive()) return;
      markSignedOut();
      clearLocalUserData();
      if (hasLiveBackend()) {
        void getBackendClient().auth.signOut().catch(() => undefined);
      }
      setAuthState("redirecting");
      window.location.replace("/auth?reason=inactive");
    };
    const idleInterval = window.setInterval(checkInactivity, 60_000);
    window.addEventListener("pointerdown", bumpActivity, { passive: true });
    window.addEventListener("keydown", bumpActivity, { passive: true });
    window.addEventListener("scroll", bumpActivity, { passive: true });
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);
    window.addEventListener(CHAT_SEEN_EVENT, recomputeUnreadChat);
    return () => {
      active = false;
      unsubPreview?.();
      window.clearInterval(idleInterval);
      window.removeEventListener("pointerdown", bumpActivity);
      window.removeEventListener("keydown", bumpActivity);
      window.removeEventListener("scroll", bumpActivity);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CHAT_SEEN_EVENT, recomputeUnreadChat);
    };
  }, [schoolNameProp, isSandbox]);

  useEffect(() => {
    const updateClock = () => {
      setClockLabel(formatLiveLocalClock());
      setNowMs(Date.now());
    };
    const streakTimer = window.setTimeout(() => {
      updateClock();
      if (!hasLiveBackend()) {
        setStreak(recordStreakActivity());
      }
    }, 0);
    const id = window.setInterval(updateClock, 15_000);
    return () => {
      window.clearTimeout(streakTimer);
      window.clearInterval(id);
    };
  }, []);

  // Launch welcome tour if pending or requested via ?tour=1
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("tour") === "1" || hasPendingOnboardingTour()) {
      const timer = window.setTimeout(() => {
        clearPendingOnboardingTour();
        setTourOpen(true);
      }, 350);
      return () => window.clearTimeout(timer);
    }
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

  const displayName = fullNameProp || profile.fullName || "Student";
  const displaySchool =
    schoolNameProp || profile.schoolName || "Demo Campus";
  const resolvedSandbox =
    isSandbox ||
    (profile.isSandbox ??
      displaySchool.toLowerCase().includes("demo campus"));
  const initials = getInitials(displayName);
  const railExpanded = railHovered || desktopMenuOpen;

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Only search active/non-expired requests the user is involved in, after typing
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return requests
      .filter((r) => !isRequestExpired(r, nowMs))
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
  }, [requests, searchQuery, nowMs]);

  function persistReadIds(ids: string[]) {
    markNotifIdsRead(ids, liveUserIdRef.current);
  }

  function markAllRead() {
    const next = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(next);
    persistReadIds(next.map((n) => n.id));
    if (!hasLiveBackend()) saveNotifications(next);
  }

  function handleNotifClick(notif: PreviewNotification) {
    if (!notif.read) {
      const next = notifications.map((n) =>
        n.id === notif.id ? { ...n, read: true } : n
      );
      setNotifications(next);
      persistReadIds([notif.id]);
      if (!hasLiveBackend()) saveNotifications(next);
    }
    setExpandedNotifId((prev) => (prev === notif.id ? null : notif.id));
    if (notif.href && notif.href.startsWith("/")) {
      setNotifsOpen(false);
      router.push(notif.href);
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    markSignedOut();
    try {
      if (!hasLiveBackend()) {
        await previewDelay(500);
      } else {
        const backend = getBackendClient();
        await backend.auth.signOut();
      }
    } catch {
      // Proceed to signed-out landing screen cleanly
    } finally {
      clearLocalUserData();
      setDesktopMenuOpen(false);
      setMobileMenuOpen(false);
      setAuthState("redirecting");
    }
    window.location.replace("/");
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

  if (authState === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#FCFBF9] px-6 text-center text-[#0D0D0D] dark:bg-[#0F0D0C] dark:text-[#FCFBF9]">
        <p className="text-[15px] font-semibold">
          Could not verify your session right now.
        </p>
        <p className="max-w-[320px] text-[13px] text-[#4B4743] dark:text-[#B8B1A9]">
          Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="cursor-pointer rounded-full bg-[#E5390D] px-5 py-2 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
        >
          Retry
        </button>
      </div>
    );
  }

  if (authState !== "allowed") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#FCFBF9] text-sm font-medium text-[#4B4743] dark:bg-[#0F0D0C] dark:text-[#B8B1A9]">
        <UTurnSpinner size="lg" label="Checking session" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCFBF9] pb-20 text-[#0D0D0D] transition-colors duration-200 dark:bg-[#0F0D0C] dark:text-[#FCFBF9] md:pb-0">
      {/* Desktop Hover Pop-Out Left Rail */}
      <aside
        aria-label="Primary navigation"
        onMouseEnter={() => setRailHovered(true)}
        onMouseLeave={() => setRailHovered(false)}
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col justify-between bg-white py-5 transition-[width,box-shadow,border-color,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] dark:bg-[#141110] md:flex ${
          railExpanded
            ? "w-[216px] border-r border-[#E3DFD6] px-3.5 shadow-[14px_0_42px_-18px_rgba(17,17,17,0.12)] dark:border-[#2A2420] dark:shadow-[14px_0_42px_-18px_rgba(0,0,0,0.65)]"
            : "w-[70px] border-r border-[#EAE6DD] px-3 dark:border-[#241F1C]"
        }`}
      >
        <Link
          href="/feed"
          aria-label="GoodTurn Home"
          className="flex items-center overflow-hidden rounded-xl px-1.5 py-1 transition-opacity hover:opacity-80"
        >
          <img
            src="/assets/brand/goodturn-wordmark.png"
            alt="GoodTurn"
            className={`w-auto shrink-0 object-contain transition-[height,opacity] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] dark:invert ${
              railExpanded ? "h-[20px]" : "h-[16px] object-left"
            }`}
          />
        </Link>

        <nav className="flex flex-col gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const showChatDot = item.href === "/chat" && hasUnreadChat;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                data-tour={`nav-${item.label.toLowerCase()}`}
                className={`flex h-11 items-center gap-3 overflow-hidden rounded-2xl px-3 transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                  item.active
                    ? "bg-[#D8FF3E] text-[#111111] font-semibold"
                    : "text-[#6B6661] hover:bg-[#F3F0E9] hover:text-[#111111] dark:text-[#A39D96] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9]"
                }`}
              >
                <span className="relative flex shrink-0 items-center justify-center">
                  <Icon
                    className="h-5 w-5 shrink-0"
                    strokeWidth={item.active ? 2.3 : 1.85}
                  />
                  {showChatDot && (
                    <span
                      aria-label="Unread messages"
                      className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#E5390D] ring-2 ring-white dark:ring-[#141110]"
                    />
                  )}
                </span>
                <span
                  className={`whitespace-nowrap text-[14px] tracking-[-0.01em] transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                    railExpanded
                      ? "translate-x-0 opacity-100"
                      : "pointer-events-none -translate-x-2 opacity-0"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            aria-label="Loop"
            data-tour="nav-loop"
            className="flex h-11 cursor-pointer items-center gap-3 overflow-hidden rounded-2xl px-3 text-[#6B6661] transition-[background-color,color,transform] duration-150 hover:bg-[#F3F0E9] hover:text-[#111111] active:scale-[0.98] dark:text-[#A39D96] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9]"
          >
            <span className="relative flex shrink-0 items-center justify-center">
              <LoopMark size={20} className="shrink-0" />
            </span>
            <span
              className={`whitespace-nowrap text-[14px] tracking-[-0.01em] transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                railExpanded
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none -translate-x-2 opacity-0"
              }`}
            >
              Loop
            </span>
          </button>
        </nav>

        {/* Bottom Menu Popover */}
        <Popover.Root open={desktopMenuOpen} onOpenChange={setDesktopMenuOpen}>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label="Account and menu"
              className="flex h-11 w-full cursor-pointer items-center gap-3 overflow-hidden rounded-2xl px-3 text-[#6B6661] transition-[background-color,color,transform] duration-150 hover:bg-[#F3F0E9] hover:text-[#111111] active:scale-[0.98] data-[state=open]:bg-[#F3F0E9] data-[state=open]:text-[#111111] dark:text-[#A39D96] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9] dark:data-[state=open]:bg-[#211D1A]"
            >
              <Menu className="h-5 w-5 shrink-0" strokeWidth={1.9} />
              <span
                className={`whitespace-nowrap text-[14px] font-medium tracking-[-0.01em] transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                  railExpanded
                    ? "translate-x-0 opacity-100"
                    : "pointer-events-none -translate-x-2 opacity-0"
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
              className="gt-popover-content z-50 w-56 rounded-[20px] border border-[#E3DFD6] bg-white p-1.5 shadow-[0_20px_50px_-16px_rgba(17,17,17,0.2)] focus:outline-none dark:border-[#2A2420] dark:bg-[#171412] dark:shadow-[0_20px_50px_-16px_rgba(0,0,0,0.75)]"
            >
              <MoreMenuContent
                fullName={displayName}
                schoolName={displaySchool}
                isSandbox={resolvedSandbox}
                initials={initials}
                scope="desktop"
                signingOut={signingOut}
                onOpenLegal={(doc) => {
                  setDesktopMenuOpen(false);
                  setLegalDoc(doc);
                }}
                onStartTour={() => {
                  setDesktopMenuOpen(false);
                  setTourOpen(true);
                }}
                onDeleteAccount={() => {
                  setDesktopMenuOpen(false);
                  if (pathname === "/profile") {
                    window.dispatchEvent(new CustomEvent("goodturn-open-delete-account"));
                  } else {
                    router.push("/profile?action=delete");
                  }
                }}
                onSignOut={handleSignOut}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </aside>

      {/* Top Utility Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#EAE6DD]/90 bg-[#FCFBF9]/85 px-4 backdrop-blur-md transition-colors dark:border-[#241F1C] dark:bg-[#0F0D0C]/85 md:pl-[94px] md:pr-8 lg:pr-12">
        <div className="flex items-center gap-2.5">
          <div className="md:hidden">
            <GoodTurnBrand href="/feed" size="sm" />
          </div>

          {/* Daily Usage Streak Pill on left side opposite Search & Notifications */}
          <Popover.Root open={streakOpen} onOpenChange={setStreakOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                data-tour="header-streak"
                aria-label={`Daily streak: ${formatStreakLabel(streak.currentStreak)} (${streak.status})`}
                title={
                  streak.status === "frozen"
                    ? `Streak frozen (${streak.freezesRemaining}/${MAX_STREAK_FREEZE_DAYS} freeze days left)`
                    : streak.status === "inactive"
                      ? "Open GoodTurn daily to start your streak"
                      : `${formatStreakLabel(streak.currentStreak)} active streak`
                }
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold tabular-nums transition-[transform,opacity,background-color] duration-150 active:scale-[0.96] ${
                  streak.status === "active"
                    ? "bg-[#D8FF3E] text-[#111111] shadow-[0_2px_10px_-4px_rgba(17,17,17,0.22)] hover:brightness-95"
                    : streak.status === "frozen"
                      ? "border border-[#BAE6FD] bg-[#E0F2FE] text-[#0369A1] hover:bg-[#BAE6FD]/70 dark:border-[#0C4A6E] dark:bg-[#082F49] dark:text-[#7DD3FC]"
                      : "border border-[#E3DFD6] bg-[#ECEAE4] text-[#78716A] hover:bg-[#E2DFD7] dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#8E8881]"
                }`}
              >
                {streak.status === "frozen" ? (
                  <Snowflake className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                ) : (
                  <Flame
                    className={`h-3.5 w-3.5 shrink-0 ${
                      streak.status === "active"
                        ? "fill-[#E5390D] text-[#E5390D]"
                        : "text-[#8E8881]"
                    }`}
                    strokeWidth={2.2}
                  />
                )}
                <span className="whitespace-nowrap">
                  {formatStreakLabel(streak.currentStreak)}
                </span>
              </button>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Content
                side="bottom"
                align="start"
                sideOffset={8}
                className="gt-popover-content z-50 w-[268px] rounded-[22px] border border-[#E3DFD6] bg-white p-4 shadow-[0_20px_50px_-16px_rgba(17,17,17,0.2)] focus:outline-none dark:border-[#2A2420] dark:bg-[#171412] dark:shadow-[0_20px_50px_-16px_rgba(0,0,0,0.75)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full ${
                        streak.status === "active"
                          ? "bg-[#D8FF3E] text-[#E5390D]"
                          : streak.status === "frozen"
                            ? "bg-[#E0F2FE] text-[#0369A1] dark:bg-[#082F49] dark:text-[#7DD3FC]"
                            : "bg-[#EFECE4] text-[#78716A] dark:bg-[#2A2420] dark:text-[#8E8881]"
                      }`}
                    >
                      {streak.status === "frozen" ? (
                        <Snowflake className="h-4 w-4" strokeWidth={2.3} />
                      ) : (
                        <Flame
                          className={`h-4 w-4 ${streak.status === "active" ? "fill-[#E5390D]" : ""}`}
                          strokeWidth={2.2}
                        />
                      )}
                    </span>
                    <div>
                      <p className="text-[14px] font-extrabold tracking-[-0.02em] text-[#0D0D0D] tabular-nums dark:text-[#FCFBF9]">
                        {formatStreakLabel(streak.currentStreak)}
                      </p>
                      <p className="text-[11px] font-semibold text-[#4B4743] dark:text-[#B8B1A9]">
                        {streak.status === "active"
                          ? "Active today"
                          : streak.status === "frozen"
                            ? "Freeze active"
                            : "Paused — inactive"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-[#EFECE4] pt-3 text-[12px] tabular-nums dark:border-[#2A2420]">
                  <div>
                    <p className="text-[10.5px] font-medium text-[#7D7873] dark:text-[#9A938C]">
                      Freeze grace
                    </p>
                    <p className="mt-0.5 font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                      {streak.freezesRemaining}/{MAX_STREAK_FREEZE_DAYS} days
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-medium text-[#7D7873] dark:text-[#9A938C]">
                      Best streak
                    </p>
                    <p className="mt-0.5 font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                      {formatStreakLabel(streak.bestStreak)}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-[11.5px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                  Show up daily to keep your streak glowing. If you miss up to{" "}
                  {MAX_STREAK_FREEZE_DAYS} days, your streak freezes instead of resetting.
                </p>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {clockLabel && (
            <span className="mr-0.5 hidden text-[12.5px] font-medium text-[#4B4743] tabular-nums dark:text-[#B8B1A9] sm:inline">
              {clockLabel}
            </span>
          )}

          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            aria-label="Open Loop"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#4B4743] transition-colors hover:bg-[#ECE8DF] hover:text-[#111111] dark:text-[#B8B1A9] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9] md:hidden"
          >
            <LoopMark size={18} />
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search requests"
            title="Search (⌘K)"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#4B4743] transition-colors hover:bg-[#ECE8DF] hover:text-[#111111] dark:text-[#B8B1A9] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9]"
          >
            <Search className="h-[17px] w-[17px]" strokeWidth={1.95} />
          </button>

          <Popover.Root open={notifsOpen} onOpenChange={setNotifsOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label="Notifications"
                className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#4B4743] transition-colors hover:bg-[#ECE8DF] hover:text-[#111111] dark:text-[#B8B1A9] dark:hover:bg-[#211D1A] dark:hover:text-[#FCFBF9]"
              >
                <Bell className="h-[17px] w-[17px]" strokeWidth={1.95} />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#E5390D] ring-2 ring-[#FCFBF9] dark:ring-[#0F0D0C]" />
                )}
              </button>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Content
                side="bottom"
                align="end"
                sideOffset={8}
                className="gt-popover-content z-50 w-[330px] rounded-[22px] border border-[#E3DFD6] bg-white p-2 shadow-[0_20px_50px_-16px_rgba(17,17,17,0.2)] focus:outline-none dark:border-[#2A2420] dark:bg-[#171412] dark:shadow-[0_20px_50px_-16px_rgba(0,0,0,0.75)]"
              >
                <div className="flex items-center justify-between px-2.5 py-2">
                  <p className="text-[13.5px] font-bold text-[#0D0D0D] dark:text-[#FCFBF9]">
                    Notifications
                  </p>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="cursor-pointer text-[11.5px] font-semibold text-[#E5390D] hover:text-[#C9300A]"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                {notifications.length === 0 ? (
                  <div className="px-3 py-8 text-center text-[12.5px] text-[#4B4743] dark:text-[#B8B1A9]">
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
                          className={`flex w-full cursor-pointer items-start gap-2.5 rounded-2xl border p-2.5 text-left transition-colors ${
                            isExpanded
                              ? "border-[#DDD8D0] bg-[#FCFBF9] dark:border-[#3A322D] dark:bg-[#211D1A]"
                              : "border-transparent bg-white hover:border-[#EAE6DD] hover:bg-[#FCFBF9]/75 dark:bg-[#171412] dark:hover:border-[#2A2420] dark:hover:bg-[#211D1A]/70"
                          }`}
                        >
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                              notif.read ? "bg-[#DDD8D0] dark:bg-[#3A322D]" : "bg-[#E5390D]"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-semibold leading-snug text-[#0D0D0D] dark:text-[#FCFBF9]">
                              {notif.title}
                            </p>
                            <p
                              className={`mt-0.5 text-[12px] leading-relaxed text-[#635E59] dark:text-[#A8A29C] ${
                                isExpanded ? "" : "line-clamp-2"
                              }`}
                            >
                              {notif.body}
                            </p>
                            <p className="mt-1 text-[11px] text-[#8E8881] tabular-nums">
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
        <main className="min-h-[calc(100vh-3.5rem)] w-full md:pl-[70px]">
          {children}
        </main>
      ) : (
        <main className="mx-auto w-full max-w-[660px] px-4 pt-6 md:pl-[100px]">
          <div className="overflow-hidden rounded-[24px] border border-[#E3DFD6] bg-white shadow-[0_18px_46px_-26px_rgba(17,17,17,0.14)] dark:border-[#2A2420] dark:bg-[#171412]">
            {children}
          </div>
        </main>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-[#E3DFD6] bg-[#FCFBF9]/95 px-2 backdrop-blur-md dark:border-[#241F1C] dark:bg-[#0F0D0C]/95 md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const showChatDot = item.href === "/chat" && hasUnreadChat;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              data-tour={`nav-${item.label.toLowerCase()}`}
              className={`flex h-10 w-14 items-center justify-center rounded-full transition-colors ${
                item.active
                  ? "bg-[#D8FF3E] text-[#111111]"
                  : "text-[#6B6661] dark:text-[#9A938C]"
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="h-5 w-5" strokeWidth={item.active ? 2.3 : 1.9} />
                {showChatDot && (
                  <span
                    aria-label="Unread messages"
                    className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#E5390D] ring-2 ring-[#FCFBF9] dark:ring-[#0F0D0C]"
                  />
                )}
              </span>
            </Link>
          );
        })}

        <Popover.Root open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label="Account and menu"
              className="flex h-10 w-14 cursor-pointer items-center justify-center rounded-full text-[#6B6661] dark:text-[#9A938C]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              side="top"
              align="end"
              sideOffset={10}
              className="gt-popover-content z-50 w-56 rounded-[20px] border border-[#E3DFD6] bg-white p-1.5 shadow-[0_20px_50px_-16px_rgba(17,17,17,0.22)] focus:outline-none dark:border-[#2A2420] dark:bg-[#171412]"
            >
              <MoreMenuContent
                fullName={displayName}
                schoolName={displaySchool}
                isSandbox={resolvedSandbox}
                initials={initials}
                scope="mobile"
                signingOut={signingOut}
                onOpenLegal={(doc) => {
                  setMobileMenuOpen(false);
                  setLegalDoc(doc);
                }}
                onStartTour={() => {
                  setMobileMenuOpen(false);
                  setTourOpen(true);
                }}
                onDeleteAccount={() => {
                  setMobileMenuOpen(false);
                  if (pathname === "/profile") {
                    window.dispatchEvent(new CustomEvent("goodturn-open-delete-account"));
                  } else {
                    router.push("/profile?action=delete");
                  }
                }}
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
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 pt-[12vh] backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[520px] overflow-hidden rounded-[24px] border border-[#E3DFD6] bg-white shadow-[0_28px_80px_-20px_rgba(17,17,17,0.3)] dark:border-[#2A2420] dark:bg-[#171412]"
            >
              <div className="flex items-center gap-3 border-b border-[#EFECE4] px-4 py-3.5 dark:border-[#2A2420]">
                <Search className="h-4 w-4 shrink-0 text-[#7D7873]" />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search requests, spots, or classmates…"
                  className="w-full border-0 border-none bg-transparent p-0 text-[14px] text-[#0D0D0D] placeholder:text-[#9C968F] outline-none ring-0 shadow-none focus:border-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 dark:text-[#FCFBF9]"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#7D7873] hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="max-h-[340px] overflow-y-auto p-1.5">
                {!searchQuery.trim() ? (
                  <p className="px-3 py-8 text-center text-[13px] text-[#7D7873]">
                    Type to search your requests and handoffs…
                  </p>
                ) : searchResults.length === 0 ? (
                  <p className="px-3 py-8 text-center text-[13px] text-[#7D7873]">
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
                        window.dispatchEvent(
                          new CustomEvent("goodturn-focus-request", {
                            detail: item.id,
                          })
                        );
                        router.push(
                          item.isOwn
                            ? `/create?focus=${item.id}`
                            : `/feed?focus=${item.id}`
                        );
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-[#FCFBF9] dark:hover:bg-[#211D1A]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#635E59] dark:text-[#A8A29C]">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{item.roughLocation}</span>
                          <span>·</span>
                          <span>{item.isOwn ? "Posted by you" : item.requesterName}</span>
                        </p>
                      </div>
                      <span className="shrink-0 text-[11.5px] text-[#8E8881] tabular-nums">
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

      {/* Embedded Terms of Service & Privacy Policy preview modal */}
      <LegalModal docKey={legalDoc} onClose={() => setLegalDoc(null)} />

      {/* Rule-bound Loop campus agent */}
      <GoodTurnAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        userId={liveUserId}
      />

      {/* Interactive GoodTurn Onboarding Tour */}
      <OnboardingTour
        open={tourOpen}
        onComplete={() => {
          setTourOpen(false);
          markOnboardingTourCompleted();
        }}
      />
    </div>
  );
}
