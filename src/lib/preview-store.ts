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
  isOwn?: boolean;
  pinCode: string;
}

export interface PreviewProfile {
  fullName: string;
  handle: string;
  bio: string;
  schoolName: string;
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
}

export interface PreviewNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  href: string;
}

const REQUESTS_KEY = "goodturn_preview_requests_v3";
const PROFILE_KEY = "goodturn_preview_profile_v1";
const CHAT_KEY = "goodturn_preview_chat_v1";
const NOTIFS_KEY = "goodturn_preview_notifs_v1";
const CHANGE_EVENT = "goodturn-preview-updated";

export const MAX_OPEN_OWN_REQUESTS = 3;
export const UNCLAIMED_EXPIRY_DAYS = 7;

export function isRequestExpired(item: PreviewRequestItem, nowMs?: number): boolean {
  if (item.status !== "open") return false;
  if (nowMs === undefined) return false;
  const ageMs = nowMs - new Date(item.createdAt).getTime();
  return ageMs > UNCLAIMED_EXPIRY_DAYS * 86_400_000;
}

export function formatExpiryRemaining(iso: string, nowMs?: number): string {
  if (nowMs === undefined) return "";
  const expiresAt = new Date(iso).getTime() + UNCLAIMED_EXPIRY_DAYS * 86_400_000;
  const diffMs = expiresAt - nowMs;
  if (diffMs <= 0) return "Expired";
  const days = Math.ceil(diffMs / 86_400_000);
  if (days >= 1) return `${days}d left`;
  const hours = Math.max(1, Math.ceil(diffMs / 3_600_000));
  return `${hours}h left`;
}

// Fixed anchor avoids Next.js 16 prerender warnings on module-level Date.now().
const SEED_NOW_MS = new Date("2026-12-19T13:00:00.000Z").getTime();

function isoMinutesAgo(mins: number): string {
  return new Date(SEED_NOW_MS - mins * 60_000).toISOString();
}

function isoHoursAgo(hours: number): string {
  return new Date(SEED_NOW_MS - hours * 3_600_000).toISOString();
}

function isoDaysAgo(days: number, hour = 14): string {
  const d = new Date(SEED_NOW_MS);
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, 15, 0, 0);
  return d.toISOString();
}

export const DEFAULT_PREVIEW_PROFILE: PreviewProfile = {
  fullName: "Maya Chen",
  handle: "mayachen",
  bio: "Always losing my USB-C charger in Robarts. Happy to lend calculators and walk across quad.",
  schoolName: "University of Toronto",
  email: "maya.chen@utoronto.ca",
  joinedLabel: "Sep 2026",
};

export const DEFAULT_PREVIEW_REQUESTS: PreviewRequestItem[] = [
  {
    id: 1,
    requesterName: "Mara Ellis",
    initials: "ME",
    avatarTone: "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900",
    actionVerb: "needs",
    title: "a USB-C laptop charger for 1 hour",
    descriptionHtml: "Battery is at 6% and my lab report is due at 5 PM.",
    roughLocation: "Robarts Library, 2F",
    meetupNote:
      "North window study desks beside the grey pillar. Wearing an olive fleece and black backpack.",
    urgency: "urgent",
    status: "open",
    claimedBy: null,
    createdAt: isoMinutesAgo(12),
    isOwn: false,
    pinCode: "4821",
  },
  {
    id: 2,
    requesterName: "Leo Tanaka",
    initials: "LT",
    avatarTone: "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100",
    actionVerb: "is looking for",
    title: "a spare scientific calculator",
    descriptionHtml: "Forgot mine at home right before the afternoon stats quiz.",
    roughLocation: "Bahen Centre Lobby",
    meetupNote: "Standing near the coffee kiosk by the main entrance doors.",
    urgency: "today",
    status: "open",
    claimedBy: null,
    createdAt: isoHoursAgo(1),
    isOwn: false,
    pinCode: "1904",
  },
  {
    id: 3,
    requesterName: "Maya Chen",
    initials: "MC",
    avatarTone: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
    actionVerb: "posted",
    title: "borrow a lint roller before career fair",
    descriptionHtml: "Only need it for <b>2 minutes</b> near the main atrium.",
    roughLocation: "Myhal Centre Atrium",
    meetupNote: "Sitting at the wooden steps on the ground floor.",
    urgency: "today",
    status: "open",
    claimedBy: null,
    createdAt: isoHoursAgo(2),
    isOwn: true,
    pinCode: "3069",
  },
  {
    id: 4,
    requesterName: "Maya Chen",
    initials: "MC",
    avatarTone: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
    actionVerb: "needs",
    title: "a quick walk across quad with an umbrella",
    descriptionHtml: "Heading toward the subway station and the rain is wild.",
    roughLocation: "Hart House Steps",
    meetupNote: "Under the stone archway facing King's College Circle.",
    urgency: "urgent",
    status: "claimed",
    claimedBy: "Liam Brooks",
    createdAt: isoHoursAgo(3),
    isOwn: true,
    pinCode: "7315",
  },
  {
    id: 5,
    requesterName: "Maya Chen",
    initials: "MC",
    avatarTone: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
    actionVerb: "needs",
    title: "two AAA batteries for a clicker",
    descriptionHtml: "No rush — happy to grab them anytime tomorrow morning.",
    roughLocation: "Sidney Smith Hall",
    meetupNote: "Outside room 2109 on the second floor benches.",
    urgency: "flexible",
    status: "open",
    claimedBy: null,
    createdAt: isoDaysAgo(1, 16),
    isOwn: true,
    pinCode: "5520",
  },
  {
    id: 6,
    requesterName: "Maya Chen",
    initials: "MC",
    avatarTone: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
    actionVerb: "borrowed",
    title: "an HDMI adapter for studio critique",
    descriptionHtml: "MacBook-to-HDMI dongle for a 15-minute presentation.",
    roughLocation: "Daniels Building, 1F",
    meetupNote: "Main critique pit next to the projector cart.",
    urgency: "today",
    status: "completed",
    claimedBy: "Noah Patel",
    createdAt: isoDaysAgo(2, 11),
    isOwn: true,
    pinCode: "8842",
  },
  {
    id: 7,
    requesterName: "Maya Chen",
    initials: "MC",
    avatarTone: "bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
    actionVerb: "asked for",
    title: "a phone power bank during exam week",
    descriptionHtml: "Lightning or USB-C cable both work, just need 20% juice.",
    roughLocation: "Gerstein Science Library",
    meetupNote: "Quiet reading room desk row 3 near the outlets.",
    urgency: "flexible",
    status: "completed",
    claimedBy: "Priya Nair",
    createdAt: isoDaysAgo(4, 15),
    isOwn: true,
    pinCode: "6190",
  },
];

export const DEFAULT_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: "m-1",
    requestId: 4,
    sender: "them",
    kind: "text",
    text: "Hey! I just claimed your umbrella request. Walking past Hart House in ~2 mins.",
    sentAt: isoMinutesAgo(18),
    delivery: "read",
  },
  {
    id: "m-2",
    requestId: 4,
    sender: "me",
    kind: "text",
    text: "Life saver! I'm right under the stone archway with a grey tote bag.",
    sentAt: isoMinutesAgo(15),
    delivery: "read",
  },
  {
    id: "m-3",
    requestId: 4,
    sender: "them",
    kind: "audio",
    audioDurationSec: 7,
    sentAt: isoMinutesAgo(12),
    delivery: "read",
  },
  {
    id: "m-4",
    requestId: 6,
    sender: "them",
    kind: "text",
    text: "Dropped off the HDMI adapter at the projector cart — verified with PIN!",
    sentAt: isoDaysAgo(2, 12),
    delivery: "read",
  },
];

export const DEFAULT_NOTIFICATIONS: PreviewNotification[] = [
  {
    id: "n-1",
    title: "Liam Brooks claimed your request",
    body: "“a quick walk across quad with an umbrella” — coordinate pickup in Chat.",
    createdAt: isoMinutesAgo(18),
    read: false,
    href: "/chat",
  },
  {
    id: "n-2",
    title: "New voice note from Liam Brooks",
    body: "Sent a 0:07 audio note about meeting at Hart House.",
    createdAt: isoMinutesAgo(12),
    read: false,
    href: "/chat",
  },
  {
    id: "n-3",
    title: "Handoff completed",
    body: "Noah Patel verified your HDMI adapter request with PIN.",
    createdAt: isoDaysAgo(2, 12),
    read: true,
    href: "/create",
  },
];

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
  const el = document.createElement("div");
  el.innerHTML = html;
  return (el.textContent ?? "").replace(/\s+/g, " ").trim();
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
