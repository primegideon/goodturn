import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCampusBadges } from "./badges";

test("newcomer in Demo Campus earns zero badges initially", () => {
  const badges = evaluateCampusBadges({
    helpsCompleted: 0,
    handoffsCompleted: 0,
    streakDays: 1,
    isSandbox: true,
  });

  assert.equal(badges.length, 5);
  assert.equal(badges.filter((b) => b.earned).length, 0);
});

test("verified student with 5 helps and 3-day streak earns all 5 badges", () => {
  const badges = evaluateCampusBadges({
    helpsCompleted: 5,
    handoffsCompleted: 6,
    urgentHelpsCompleted: 1,
    streakDays: 3,
    isSandbox: false,
  });

  assert.equal(badges.filter((b) => b.earned).length, 5);
  assert.equal(badges.every((b) => b.progressLabel === "Unlocked" || b.progressLabel === "Verified campus"), true);
});

test("partial progress unlocks First GoodTurn and Quick Responder without Campus Pillar", () => {
  const badges = evaluateCampusBadges({
    helpsCompleted: 2,
    handoffsCompleted: 2,
    streakDays: 1,
    isSandbox: true,
  });

  const earnedIds = badges.filter((b) => b.earned).map((b) => b.id);
  assert.deepEqual(earnedIds, ["first-turn", "fast-responder"]);
});
