import test from "node:test";
import assert from "node:assert/strict";
import { resolvePreviewPeerProfile } from "./peer-profiles";
import type { PreviewRequestItem } from "./preview-store";

const sampleRequest: PreviewRequestItem = {
  id: 1,
  requesterName: "Devon Patel",
  initials: "DP",
  avatarTone: "bg-[#D6360D] text-white",
  actionVerb: "posted a request for",
  title: "Spare USB-C charger",
  descriptionHtml: "<p>Need a charger for an hour.</p>",
  roughLocation: "Main Library",
  meetupNote: "2nd floor east window",
  urgency: "urgent",
  status: "open",
  claimedBy: null,
  createdAt: new Date().toISOString(),
  isOwn: false,
  pinCode: "1234",
};

test("preview peer remains Demo Campus sandbox when viewer is sandbox", () => {
  const peer = resolvePreviewPeerProfile("devon-patel", [sampleRequest], {
    schoolName: "Demo Campus",
    isSandbox: true,
  });

  assert.ok(peer);
  assert.equal(peer.fullName, "Devon Patel");
  assert.equal(peer.isSandbox, true);
  assert.equal(peer.schoolName, "Demo Campus");
});

test("preview peer stays Demo Campus sandbox even when viewer is verified", () => {
  const peer = resolvePreviewPeerProfile("devon-patel", [sampleRequest], {
    schoolName: "Stanford University",
    isSandbox: false,
  });

  assert.ok(peer);
  assert.equal(peer.fullName, "Devon Patel");
  assert.equal(peer.isSandbox, true);
  assert.equal(peer.schoolName, "Demo Campus");
});

test("preview peer returns null when no seeded directory exists", () => {
  const peer = resolvePreviewPeerProfile("devon-patel", [], {
    schoolName: "Demo Campus",
    isSandbox: true,
  });

  assert.equal(peer, null);
});
