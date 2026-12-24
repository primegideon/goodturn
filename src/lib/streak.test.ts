import test from "node:test";
import assert from "node:assert/strict";
import { readStreakState, recordStreakActivity } from "./streak";
import {
  countOwnRequestsToday,
  type PreviewRequestItem,
} from "./preview-store";

function withMockStorage(run: () => void) {
  const store = new Map<string, string>();
  const originalWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
  };
  try {
    run();
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  }
}

test("streak recovers from frozen status to active within 2 missed days", () => {
  withMockStorage(() => {
    const day1 = new Date(2026, 11, 10, 12, 0, 0);
    const day3 = new Date(2026, 11, 12, 12, 0, 0); // 1 missed day (grace freeze)

    const first = recordStreakActivity(day1);
    assert.equal(first.currentStreak, 1);
    assert.equal(first.status, "active");

    const frozen = readStreakState(day3);
    assert.equal(frozen.status, "frozen");
    assert.equal(frozen.daysAbsent, 1);

    const resumed = recordStreakActivity(day3);
    assert.equal(resumed.status, "active");
    assert.equal(resumed.daysAbsent, 0);
    assert.equal(resumed.currentStreak, 2);
  });
});

test("streak clears a stale frozen flag on same-day check-in", () => {
  withMockStorage(() => {
    const today = new Date(2026, 11, 22, 10, 0, 0);
    const key = "2026-12-22";
    (
      globalThis as unknown as {
        window: { localStorage: { setItem: (k: string, v: string) => void } };
      }
    ).window.localStorage.setItem(
      "goodturn_streak_v1",
      JSON.stringify({
        currentStreak: 3,
        bestStreak: 3,
        freezesRemaining: 1,
        lastActiveDate: key,
        status: "frozen",
        daysAbsent: 1,
      })
    );

    const updated = recordStreakActivity(today);
    assert.equal(updated.status, "active");
    assert.equal(updated.currentStreak, 3);
  });
});

test("countOwnRequestsToday counts only own requests within rolling 24h window", () => {
  const nowMs = Date.now();
  const base: PreviewRequestItem = {
    id: 900,
    requesterName: "Test User",
    initials: "TU",
    avatarTone: "bg-zinc-900 text-white",
    actionVerb: "posted a request for",
    title: "Test request",
    descriptionHtml: "<p>Test description</p>",
    roughLocation: "Main Library",
    meetupNote: "Front desk",
    urgency: "today",
    status: "open",
    claimedBy: null,
    createdAt: new Date(nowMs).toISOString(),
    isOwn: true,
    pinCode: "1234",
  };
  const items: PreviewRequestItem[] = [
    {
      ...base,
      id: 901,
      isOwn: true,
      createdAt: new Date(nowMs - 2 * 60 * 60 * 1000).toISOString(),
    },
    {
      ...base,
      id: 902,
      isOwn: true,
      createdAt: new Date(nowMs - 23 * 60 * 60 * 1000).toISOString(),
    },
    {
      ...base,
      id: 903,
      isOwn: true,
      createdAt: new Date(nowMs - 25 * 60 * 60 * 1000).toISOString(),
    },
    {
      ...base,
      id: 904,
      isOwn: false,
      createdAt: new Date(nowMs - 1 * 60 * 60 * 1000).toISOString(),
    },
  ];

  assert.equal(countOwnRequestsToday(items, nowMs), 2);
});
