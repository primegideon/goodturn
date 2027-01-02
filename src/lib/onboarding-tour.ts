export const ONBOARDING_TOUR_PENDING_KEY = "goodturn_onboarding_tour_pending_v1";
export const ONBOARDING_TOUR_DONE_KEY = "goodturn_onboarding_tour_done_v1";

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface TourStepSpec {
  id: string;
  target:
    | "nav-feed"
    | "nav-create"
    | "nav-chat"
    | "nav-loop"
    | "header-streak"
    | "nav-profile";
  kicker: string;
  title: string;
  description: string;
}

export const TOUR_STEPS: TourStepSpec[] = [
  {
    id: "feed",
    target: "nav-feed",
    kicker: "Step 1 · Feed",
    title: "Browse nearby campus favors",
    description:
      "See live requests posted by classmates around you, filter by urgency, and claim a favor when you can lend a hand.",
  },
  {
    id: "create",
    target: "nav-create",
    kicker: "Step 2 · Create",
    title: "Post up to 5 requests a day",
    description:
      "Need a charger, lift, or quick hand? Share a rough public spot—exact meetup details and your 4-digit PIN stay private.",
  },
  {
    id: "chat",
    target: "nav-chat",
    kicker: "Step 3 · Chat",
    title: "Chat safely & verify with PIN",
    description:
      "Direct chat unlocks only for the single classmate who claims your request. Confirm handoffs in person with your Safety PIN.",
  },
  {
    id: "loop",
    target: "nav-loop",
    kicker: "Step 4 · Loop",
    title: "Your campus activity & draft agent",
    description:
      "Ask Loop what is open on your feed, check active handoffs or recent chats, or describe a favor naturally to draft it safely.",
  },
  {
    id: "streak",
    target: "header-streak",
    kicker: "Step 5 · Header",
    title: "Daily streaks, search & alerts",
    description:
      "Keep your daily streak glowing (with grace freeze days), search your activity with Cmd/Ctrl+K, and stay updated via alerts.",
  },
  {
    id: "profile",
    target: "nav-profile",
    kicker: "Step 6 · Profile",
    title: "Your profile, badges & controls",
    description:
      "Track favors you posted and helped with, earn campus reliability badges, replay this tour, or manage your account anytime.",
  },
];

export function markOnboardingTourPending(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ONBOARDING_TOUR_PENDING_KEY, "1");
    window.localStorage.removeItem(ONBOARDING_TOUR_DONE_KEY);
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function hasPendingOnboardingTour(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ONBOARDING_TOUR_PENDING_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearPendingOnboardingTour(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ONBOARDING_TOUR_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function markOnboardingTourCompleted(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ONBOARDING_TOUR_PENDING_KEY);
    window.localStorage.setItem(ONBOARDING_TOUR_DONE_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

export function hasCompletedOnboardingTour(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ONBOARDING_TOUR_DONE_KEY) === "1";
  } catch {
    return false;
  }
}

export interface TourPopoverLayout {
  top: number;
  left: number;
  width: number;
  centered: boolean;
}

export function computeTourPopoverLayout(
  targetRect: RectBox | null,
  viewport: { width: number; height: number },
  cardHeight = 248
): TourPopoverLayout {
  const margin = 16;
  const gap = 16;
  const maxWidth = 340;
  const width = Math.max(240, Math.min(maxWidth, viewport.width - margin * 2));

  if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) {
    return {
      top: Math.max(margin, Math.round((viewport.height - cardHeight) / 2)),
      left: Math.max(margin, Math.round((viewport.width - width) / 2)),
      width,
      centered: true,
    };
  }

  const clampTop = (t: number) =>
    Math.max(margin, Math.min(t, viewport.height - cardHeight - margin));
  const clampLeft = (l: number) =>
    Math.max(margin, Math.min(l, viewport.width - width - margin));

  const targetRight = targetRect.left + targetRect.width;
  const targetBottom = targetRect.top + targetRect.height;

  // Desktop left-rail targets: anchor cleanly to the right of the rail
  if (viewport.width >= 768 && targetRect.left < 240 && targetRight < viewport.width * 0.45) {
    const spaceRight = viewport.width - targetRight - margin;
    if (spaceRight >= width + gap) {
      return {
        top: clampTop(Math.round(targetRect.top - 12)),
        left: Math.round(targetRight + gap),
        width,
        centered: false,
      };
    }
  }

  // Mobile bottom navigation targets: sit cleanly above the bottom bar
  if (targetRect.top > viewport.height - 140) {
    return {
      top: clampTop(Math.round(targetRect.top - cardHeight - gap)),
      left: clampLeft(Math.round((viewport.width - width) / 2)),
      width,
      centered: false,
    };
  }

  // Header or top-edge targets: place directly below
  const spaceBelow = viewport.height - targetBottom - margin;
  if (spaceBelow >= cardHeight + gap) {
    return {
      top: Math.round(targetBottom + gap),
      left: clampLeft(Math.round(targetRect.left)),
      width,
      centered: false,
    };
  }

  // Fallback above target
  return {
    top: clampTop(Math.round(targetRect.top - cardHeight - gap)),
    left: clampLeft(Math.round(targetRect.left)),
    width,
    centered: false,
  };
}
