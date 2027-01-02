import { resolveLocalCampusFromEmail } from "@/lib/campus-lookup";
import { clearSwrCache } from "@/lib/swr-cache";

export type Urgency = "urgent" | "today" | "flexible";
export type RequestStatus = "open" | "claimed" | "completed";

export interface PreviewRequestItem {
  id: number;
  requesterName: string;
  initials: string;
  avatarTone: string;
  actionVerb: string;
  title: string;
  /** Safe formatted HTML restricted to b/strong/i/em/ul/ol/li/blockquote/br/p/div */
  descriptionHtml: string;
  roughLocation: string;
  meetupNote: string;
  urgency: Urgency;
  status: RequestStatus;
  claimedBy: string | null;
  /** Real ISO timestamp used to compute live day group + relative time */
  createdAt: string;
  /** Optional explicit expiry ISO timestamp (from live backend expires_at) */
  expiresAt?: string;
  isOwn?: boolean;
  requesterId?: string;
  helperId?: string;
  pinCode: string;
}

export interface PreviewProfile {
  fullName: string;
  handle: string;
  bio: string;
  schoolName: string;
  isSandbox: boolean;
  email: string;
  joinedLabel: string;
}

export interface ChatMessage {
  id: string;
  requestId: number;
  sender: "me" | "them";
  kind: "text" | "audio";
  text?: string;
  audioDurationSec?: number;
  audioUrl?: string;
  sentAt: string;
  delivery: "sent" | "delivered" | "read";
  editedAt?: string;
  replyTo?: {
    id: string;
    sender: "me" | "them";
    text: string;
  };
}

export interface PreviewNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  href: string;
}

const REQUESTS_KEY = "goodturn_preview_requests_v4";
const PROFILE_KEY = "goodturn_preview_profile_v2";
const CHAT_KEY = "goodturn_preview_chat_v2";
const NOTIFS_KEY = "goodturn_preview_notifs_v2";
const SESSION_MARKER_KEY = "goodturn_session_state_v1";
const LAST_ACTIVITY_KEY = "goodturn_last_activity_v1";
const READ_NOTIFS_KEY = "goodturn_read_notifs_v1";
const READ_NOTIFS_USER_PREFIX = "goodturn_read_notifs_v2_";
const SEEN_CHAT_KEY = "goodturn_seen_chat_v2";
const SEEN_CHAT_USER_PREFIX = "goodturn_seen_chat_v2_";
const LEGACY_SEEN_CHAT_PREFIX = "goodturn_seen_chat_v1";
const CHANGE_EVENT = "goodturn-preview-updated";
export const CHAT_SEEN_EVENT = "goodturn-chat-seen";

export function getReadNotifsStorageKey(userId?: string | null): string {
  const cleaned = userId?.trim();
  return cleaned ? `${READ_NOTIFS_USER_PREFIX}${cleaned}` : READ_NOTIFS_KEY;
}

export function getSeenChatStorageKey(userId?: string | null): string {
  const cleaned = userId?.trim();
  return cleaned ? `${SEEN_CHAT_USER_PREFIX}${cleaned}` : SEEN_CHAT_KEY;
}

export function loadReadNotifIds(userId?: string | null): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(getReadNotifsStorageKey(userId));
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function markNotifIdsRead(ids: string[], userId?: string | null): void {
  if (typeof window === "undefined" || ids.length === 0) return;
  try {
    const key = getReadNotifsStorageKey(userId);
    const existing = loadReadNotifIds(userId);
    for (const id of ids) {
      if (id) existing.add(id);
    }
    const merged = Array.from(existing).slice(-150);
    window.localStorage.setItem(key, JSON.stringify(merged));
  } catch {
    // Ignore storage quota issues
  }
}

export interface IncomingChatMarker {
  requestId: number;
  createdAt: string;
}

/** Per-thread map of requestId -> latest seen incoming message timestamp (ms). */
export function loadSeenChatMap(userId?: string | null): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(getSeenChatStorageKey(userId));
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    if (!parsed || typeof parsed !== "object") return {};
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const ms = typeof value === "number" ? value : Date.parse(String(value));
      if (Number.isFinite(ms) && ms > 0) result[key] = ms;
    }
    return result;
  } catch {
    return {};
  }
}

export function markThreadChatSeen(
  requestId: number,
  latestCreatedAt: string,
  userId?: string | null
): void {
  if (typeof window === "undefined") return;
  const ts = Date.parse(latestCreatedAt);
  if (!Number.isFinite(ts) || ts <= 0) return;
  try {
    const key = getSeenChatStorageKey(userId);
    const existing = loadSeenChatMap(userId);
    const threadKey = String(requestId);
    if ((existing[threadKey] ?? 0) >= ts) return;
    existing[threadKey] = ts;
    window.localStorage.setItem(key, JSON.stringify(existing));
    window.dispatchEvent(new CustomEvent(CHAT_SEEN_EVENT));
  } catch {
    // Ignore storage quota issues
  }
}

export function hasUnseenChatMessage(
  incoming: IncomingChatMarker[],
  userId?: string | null
): boolean {
  if (incoming.length === 0) return false;
  const seenMap = loadSeenChatMap(userId);
  for (const item of incoming) {
    const ts = Date.parse(item.createdAt);
    if (!Number.isFinite(ts) || ts <= 0) continue;
    if (ts > (seenMap[String(item.requestId)] ?? 0)) {
      return true;
    }
  }
  return false;
}

/** Automatically sign users out after 2 hours without activity. */
export const INACTIVITY_TIMEOUT_MS = 2 * 60 * 60 * 1000;

export type SessionMarker = "signed_in" | "signed_out";

export function recordUserActivity(nowMs = Date.now()): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_ACTIVITY_KEY, String(nowMs));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearLastActivity(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    // Ignore storage quota issues
  }
}

export function isSessionInactive(nowMs = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVITY_KEY);
    if (!raw) return false;
    const lastMs = Number(raw);
    if (!Number.isFinite(lastMs) || lastMs <= 0) return false;
    return nowMs - lastMs > INACTIVITY_TIMEOUT_MS;
  } catch {
    return false;
  }
}

export function markSignedIn(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_MARKER_KEY, "signed_in");
    recordUserActivity();
  } catch {
    // Ignore storage quota issues
  }
}

export function markSignedOut(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_MARKER_KEY, "signed_out");
    clearLastActivity();
  } catch {
    // Ignore storage quota issues
  }
}

export function getSessionMarker(): SessionMarker | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(SESSION_MARKER_KEY);
    return val === "signed_in" || val === "signed_out" ? val : null;
  } catch {
    return null;
  }
}

export function previewDelay(ms = 850): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }
    window.setTimeout(resolve, ms);
  });
}

export function hasLiveBackend(): boolean {
  return Boolean(
    process.env.AMPLIFY_BACKEND_URL &&
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  );
}

export const MAX_DAILY_OWN_REQUESTS = 5;
export const MAX_OPEN_OWN_REQUESTS = MAX_DAILY_OWN_REQUESTS;
export const UNCLAIMED_EXPIRY_DAYS = 7;

export function countOwnRequestsToday(
  items: PreviewRequestItem[],
  nowMs?: number
): number {
  if (nowMs === undefined) return 0;
  const cutoffMs = nowMs - 24 * 60 * 60 * 1000;

  return items.filter((item) => {
    if (!item.isOwn) return false;
    const createdMs = new Date(item.createdAt).getTime();
    return Number.isFinite(createdMs) && createdMs >= cutoffMs;
  }).length;
}

function getExpiryTimestampMs(createdAtIso: string, expiresAtIso?: string): number {
  if (expiresAtIso) {
    const parsed = new Date(expiresAtIso).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return new Date(createdAtIso).getTime() + UNCLAIMED_EXPIRY_DAYS * 86_400_000;
}

export function isRequestExpired(item: PreviewRequestItem, nowMs?: number): boolean {
  if (item.status !== "open") return false;
  if (nowMs === undefined) return false;
  return nowMs >= getExpiryTimestampMs(item.createdAt, item.expiresAt);
}

export function formatExpiryRemaining(
  createdAtIso: string,
  nowMs?: number,
  expiresAtIso?: string
): string {
  if (nowMs === undefined) return "";
  const expiresAt = getExpiryTimestampMs(createdAtIso, expiresAtIso);
  const diffMs = expiresAt - nowMs;
  if (diffMs <= 0) return "Expired";

  const dayMs = 86_400_000;
  const hourMs = 3_600_000;
  const minMs = 60_000;

  if (diffMs >= dayMs) {
    const days = Math.floor(diffMs / dayMs);
    const hours = Math.floor((diffMs % dayMs) / hourMs);
    return hours > 0 ? `${days}d ${hours}h left` : `${days}d left`;
  }
  if (diffMs >= hourMs) {
    const hours = Math.floor(diffMs / hourMs);
    const mins = Math.floor((diffMs % hourMs) / minMs);
    return hours < 6 && mins > 0 ? `${hours}h ${mins}m left` : `${hours}h left`;
  }
  const mins = Math.max(1, Math.floor(diffMs / minMs));
  return `${mins}m left`;
}

export const DEFAULT_PREVIEW_PROFILE: PreviewProfile = {
  fullName: "",
  handle: "",
  bio: "",
  schoolName: "Demo Campus",
  isSandbox: true,
  email: "",
  joinedLabel: "",
};

export function inferPreviewCampusFromEmail(rawEmail: string): {
  matched: boolean;
  isSandbox: boolean;
  schoolName: string;
  isExactName: boolean;
} {
  return resolveLocalCampusFromEmail(rawEmail);
}

export const DEFAULT_PREVIEW_REQUESTS: PreviewRequestItem[] = [];

export const DEFAULT_CHAT_MESSAGES: ChatMessage[] = [];

export const DEFAULT_NOTIFICATIONS: PreviewNotification[] = [];

/* ------------------ Real local time & day-group helpers ------------------ */

export function getDayGroupLabel(iso: string, nowMs?: number): string {
  const target = new Date(iso);
  if (nowMs === undefined) {
    return target
      .toLocaleDateString(undefined, { month: "short", day: "numeric" })
      .toUpperCase();
  }
  const now = new Date(nowMs);

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();

  const diffDays = Math.round((startOfToday - startOfTarget) / 86_400_000);
  if (diffDays <= 0) return "TODAY";
  if (diffDays === 1) return "YESTERDAY";
  return target
    .toLocaleDateString(undefined, { month: "short", day: "numeric" })
    .toUpperCase();
}

export function formatRelativeTime(iso: string, nowMs?: number): string {
  if (nowMs === undefined) {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }
  const diffMs = nowMs - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} Min Ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "Hour" : "Hours"} Ago`;
  const target = new Date(iso);
  return target.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function formatClockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

/* ------------------ Strict HTML sanitizer ------------------ */

export function sanitizeRichText(raw: string): string {
  if (typeof window === "undefined") {
    return raw.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(raw, "text/html");
  const allowedTags = new Set([
    "B",
    "STRONG",
    "I",
    "EM",
    "UL",
    "OL",
    "LI",
    "BLOCKQUOTE",
    "BR",
    "P",
    "DIV",
  ]);

  function cleanNode(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    const inner = Array.from(el.childNodes).map(cleanNode).join("");

    if (!allowedTags.has(tag)) return inner;
    if (tag === "BR") return "<br>";
    const lower = tag.toLowerCase();
    return `<${lower}>${inner}</${lower}>`;
  }

  return Array.from(doc.body.childNodes).map(cleanNode).join("").trim();
}

export function stripHtmlToText(html: string): string {
  if (typeof window === "undefined") {
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

/* ------------------ LocalStorage sync helpers ------------------ */

function emitChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  }
}

export function loadPreviewRequests(): PreviewRequestItem[] {
  if (typeof window === "undefined") return DEFAULT_PREVIEW_REQUESTS;
  try {
    const raw = window.localStorage.getItem(REQUESTS_KEY);
    if (!raw) return DEFAULT_PREVIEW_REQUESTS;
    const parsed = JSON.parse(raw) as PreviewRequestItem[];
    return Array.isArray(parsed) ? parsed : DEFAULT_PREVIEW_REQUESTS;
  } catch {
    return DEFAULT_PREVIEW_REQUESTS;
  }
}

export function savePreviewRequests(items: PreviewRequestItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REQUESTS_KEY, JSON.stringify(items));
    emitChange();
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPreviewProfile(): PreviewProfile {
  if (typeof window === "undefined") return DEFAULT_PREVIEW_PROFILE;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PREVIEW_PROFILE;
    return { ...DEFAULT_PREVIEW_PROFILE, ...(JSON.parse(raw) as Partial<PreviewProfile>) };
  } catch {
    return DEFAULT_PREVIEW_PROFILE;
  }
}

export function savePreviewProfile(profile: PreviewProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    emitChange();
  } catch {
    // Ignore
  }
}

export function loadChatMessages(): ChatMessage[] {
  if (typeof window === "undefined") return DEFAULT_CHAT_MESSAGES;
  try {
    const raw = window.localStorage.getItem(CHAT_KEY);
    if (!raw) return DEFAULT_CHAT_MESSAGES;
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) ? parsed : DEFAULT_CHAT_MESSAGES;
  } catch {
    return DEFAULT_CHAT_MESSAGES;
  }
}

export function saveChatMessages(messages: ChatMessage[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHAT_KEY, JSON.stringify(messages));
    emitChange();
  } catch {
    // Ignore
  }
}

export function loadNotifications(): PreviewNotification[] {
  if (typeof window === "undefined") return DEFAULT_NOTIFICATIONS;
  try {
    const raw = window.localStorage.getItem(NOTIFS_KEY);
    if (!raw) return DEFAULT_NOTIFICATIONS;
    const parsed = JSON.parse(raw) as PreviewNotification[];
    return Array.isArray(parsed) ? parsed : DEFAULT_NOTIFICATIONS;
  } catch {
    return DEFAULT_NOTIFICATIONS;
  }
}

export function saveNotifications(notifs: PreviewNotification[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NOTIFS_KEY, JSON.stringify(notifs));
    emitChange();
  } catch {
    // Ignore
  }
}

export function pushNotification(
  title: string,
  body: string,
  href: string
): void {
  const existing = loadNotifications();
  const next: PreviewNotification[] = [
    {
      id: `n-${Date.now()}`,
      title,
      body,
      createdAt: new Date().toISOString(),
      read: false,
      href,
    },
    ...existing,
  ].slice(0, 20);
  saveNotifications(next);
}

export function subscribePreviewRequests(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (
      e.key === REQUESTS_KEY ||
      e.key === PROFILE_KEY ||
      e.key === CHAT_KEY ||
      e.key === NOTIFS_KEY
    ) {
      callback();
    }
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function clearLocalUserData(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(REQUESTS_KEY);
    window.localStorage.removeItem(PROFILE_KEY);
    window.localStorage.removeItem(CHAT_KEY);
    window.localStorage.removeItem(NOTIFS_KEY);
    window.localStorage.removeItem(LAST_ACTIVITY_KEY);
    window.localStorage.removeItem("goodturn_onboarding_tour_pending_v1");
    window.localStorage.removeItem("goodturn_offline_msg_queue_v1");
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith("goodturn_offline_msg_queue_")) {
        window.localStorage.removeItem(k);
      }
    }
    clearSwrCache();
    emitChange();
  } catch {
    // Ignore storage removal errors
  }
}

export function deletePreviewAccount(): void {
  clearLocalUserData();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem("goodturn_streak_v1");
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (
          k &&
          (k.startsWith("goodturn_streak_v2_") ||
            k.startsWith(READ_NOTIFS_USER_PREFIX) ||
            k.startsWith(SEEN_CHAT_USER_PREFIX) ||
            k.startsWith(LEGACY_SEEN_CHAT_PREFIX) ||
            k.startsWith("goodturn_loop_chats_v1"))
        ) {
          window.localStorage.removeItem(k);
        }
      }
      window.localStorage.removeItem(READ_NOTIFS_KEY);
      window.localStorage.removeItem(SEEN_CHAT_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }
  markSignedOut();
}

export function generatePreviewPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "GT"
  );
}
