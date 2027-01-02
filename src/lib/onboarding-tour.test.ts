import test from "node:test";
import assert from "node:assert/strict";
import { computeTourPopoverLayout, TOUR_STEPS } from "./onboarding-tour";

test("tour defines all 6 core GoodTurn feature steps cleanly", () => {
  assert.equal(TOUR_STEPS.length, 6);
  assert.deepEqual(
    TOUR_STEPS.map((s) => s.target),
    [
      "nav-feed",
      "nav-create",
      "nav-chat",
      "nav-loop",
      "header-streak",
      "nav-profile",
    ]
  );
});

test("places popover to the right of left-rail target on 1440x900 desktop", () => {
  const layout = computeTourPopoverLayout(
    { top: 280, left: 12, width: 46, height: 44 },
    { width: 1440, height: 900 },
    240
  );
  assert.equal(layout.centered, false);
  assert.ok(layout.left >= 58);
  assert.ok(layout.left + layout.width <= 1440 - 16);
  assert.ok(layout.top >= 16);
});

test("places popover above mobile bottom navigation bar without overflowing 390x844", () => {
  const layout = computeTourPopoverLayout(
    { top: 792, left: 16, width: 56, height: 40 },
    { width: 390, height: 844 },
    240
  );
  assert.equal(layout.centered, false);
  assert.ok(layout.left >= 16);
  assert.ok(layout.left + layout.width <= 390 - 16);
  assert.ok(layout.top + 240 <= 792);
});

test("falls back to centered layout when target rect is missing", () => {
  const layout = computeTourPopoverLayout(null, { width: 1280, height: 720 }, 240);
  assert.equal(layout.centered, true);
  assert.ok(layout.top > 0 && layout.left > 0);
});
