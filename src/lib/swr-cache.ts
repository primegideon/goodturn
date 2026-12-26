/**
 * Lightweight stale-while-revalidate snapshot cache (in-memory + sessionStorage).
 * Shows the last loaded screen immediately on navigation and refreshes quietly behind it.
 */
const memoryCache = new Map<string, { data: unknown; savedAt: number }>();

const DEFAULT_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes

export function readSwrCache<T>(
  key: string,
  maxAgeMs = DEFAULT_MAX_AGE_MS
): T | null {
  if (typeof window === "undefined") return null;

  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.savedAt <= maxAgeMs) {
    return mem.data as T;
  }

  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T; savedAt: number };
    if (!parsed || typeof parsed.savedAt !== "number") return null;
    if (Date.now() - parsed.savedAt > maxAgeMs) {
      window.sessionStorage.removeItem(key);
      return null;
    }
    memoryCache.set(key, parsed);
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeSwrCache<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  const entry = { data, savedAt: Date.now() };
  memoryCache.set(key, entry);
  try {
    window.sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSwrCache(prefix = "goodturn_swr_"): void {
  for (const k of Array.from(memoryCache.keys())) {
    if (k.startsWith(prefix)) memoryCache.delete(k);
  }
  if (typeof window === "undefined") return;
  try {
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(prefix)) window.sessionStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}
