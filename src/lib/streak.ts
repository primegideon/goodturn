export type StreakStatus = "active" | "frozen" | "inactive";

export interface StreakState {
  currentStreak: number;
  bestStreak: number;
  freezesRemaining: number;
  lastActiveDate: string | null;
  status: StreakStatus;
  daysAbsent: number;
}

export const MAX_STREAK_FREEZE_DAYS = 2;
const STREAK_STORAGE_KEY = "goodturn_streak_v1";
const STREAK_USER_PREFIX = "goodturn_streak_v2_";

function resolveStreakKey(userId?: string): string {
  const cleaned = userId?.trim();
  return cleaned ? `${STREAK_USER_PREFIX}${cleaned}` : STREAK_STORAGE_KEY;
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseLocalDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  return new Date(y, m, d);
}

function calendarDaysBetween(fromKey: string, toKey: string): number {
  const from = parseLocalDateKey(fromKey);
  const to = parseLocalDateKey(toKey);
  if (!from || !to) return 0;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

export const DEFAULT_STREAK_STATE: StreakState = {
  currentStreak: 0,
  bestStreak: 0,
  freezesRemaining: MAX_STREAK_FREEZE_DAYS,
  lastActiveDate: null,
  status: "inactive",
  daysAbsent: 0,
};

export function readStreakState(now = new Date(), userId?: string): StreakState {
  if (typeof window === "undefined") return DEFAULT_STREAK_STATE;
  const todayKey = toLocalDateKey(now);
  try {
    const raw = window.localStorage.getItem(resolveStreakKey(userId));
    if (!raw) return DEFAULT_STREAK_STATE;
    const saved = JSON.parse(raw) as Partial<StreakState>;
    const lastActive = saved.lastActiveDate ?? null;
    const savedStreak = Math.max(0, Number(saved.currentStreak) || 0);
    const bestStreak = Math.max(savedStreak, Number(saved.bestStreak) || 0);
    const savedFreezes =
      typeof saved.freezesRemaining === "number"
        ? Math.max(0, Math.min(MAX_STREAK_FREEZE_DAYS, saved.freezesRemaining))
        : MAX_STREAK_FREEZE_DAYS;

    if (!lastActive || savedStreak <= 0) {
      return {
        currentStreak: 0,
        bestStreak,
        freezesRemaining: MAX_STREAK_FREEZE_DAYS,
        lastActiveDate: lastActive,
        status: "inactive",
        daysAbsent: 0,
      };
    }

    const diff = calendarDaysBetween(lastActive, todayKey);
    if (diff <= 0) {
      return {
        currentStreak: savedStreak,
        bestStreak,
        freezesRemaining: savedFreezes,
        lastActiveDate: lastActive,
        status: saved.status === "frozen" ? "frozen" : "active",
        daysAbsent: 0,
      };
    }

    if (diff === 1) {
      return {
        currentStreak: savedStreak,
        bestStreak,
        freezesRemaining: savedFreezes,
        lastActiveDate: lastActive,
        status: "active",
        daysAbsent: 0,
      };
    }

    const missedDays = diff - 1;
    if (missedDays <= MAX_STREAK_FREEZE_DAYS && missedDays <= savedFreezes) {
      return {
        currentStreak: savedStreak,
        bestStreak,
        freezesRemaining: Math.max(0, savedFreezes - missedDays),
        lastActiveDate: lastActive,
        status: "frozen",
        daysAbsent: missedDays,
      };
    }

    return {
      currentStreak: 0,
      bestStreak,
      freezesRemaining: MAX_STREAK_FREEZE_DAYS,
      lastActiveDate: lastActive,
      status: "inactive",
      daysAbsent: missedDays,
    };
  } catch {
    return DEFAULT_STREAK_STATE;
  }
}

export function recordStreakActivity(now = new Date(), userId?: string): StreakState {
  if (typeof window === "undefined") return DEFAULT_STREAK_STATE;
  const todayKey = toLocalDateKey(now);
  const current = readStreakState(now, userId);

  let next: StreakState;
  if (!current.lastActiveDate || current.currentStreak <= 0) {
    next = {
      currentStreak: 1,
      bestStreak: Math.max(1, current.bestStreak),
      freezesRemaining: MAX_STREAK_FREEZE_DAYS,
      lastActiveDate: todayKey,
      status: "active",
      daysAbsent: 0,
    };
  } else {
    const diff = calendarDaysBetween(current.lastActiveDate, todayKey);
    if (diff <= 0) {
      next = {
        ...current,
        status: "active",
        lastActiveDate: todayKey,
      };
    } else if (diff === 1) {
      const updatedStreak = current.currentStreak + 1;
      next = {
        currentStreak: updatedStreak,
        bestStreak: Math.max(updatedStreak, current.bestStreak),
        freezesRemaining: MAX_STREAK_FREEZE_DAYS,
        lastActiveDate: todayKey,
        status: "active",
        daysAbsent: 0,
      };
    } else {
      const missedDays = diff - 1;
      if (missedDays <= MAX_STREAK_FREEZE_DAYS && current.status === "frozen") {
        // Streak freeze saved the streak during up to 2 absent days
        next = {
          currentStreak: current.currentStreak + 1,
          bestStreak: Math.max(current.currentStreak + 1, current.bestStreak),
          freezesRemaining: current.freezesRemaining,
          lastActiveDate: todayKey,
          status: "active",
          daysAbsent: 0,
        };
      } else {
        next = {
          currentStreak: 1,
          bestStreak: Math.max(1, current.bestStreak),
          freezesRemaining: MAX_STREAK_FREEZE_DAYS,
          lastActiveDate: todayKey,
          status: "active",
          daysAbsent: 0,
        };
      }
    }
  }

  try {
    if (userId?.trim()) {
      window.localStorage.removeItem(STREAK_STORAGE_KEY);
    }
    window.localStorage.setItem(resolveStreakKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function formatStreakLabel(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"}`;
}
