import { PreviewRequestItem } from "@/lib/preview-store";

export interface PublicPeerProfile {
  id: string;
  fullName: string;
  handle: string;
  schoolName: string;
  isSandbox: boolean;
  joinedLabel: string;
  bio: string;
  helpsCompleted: number;
  handoffsCompleted: number;
  urgentHelpsCompleted: number;
  streakDays: number;
  avatarTone: string;
}

export function slugifyPeerName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "student";
}

export function getPeerProfileHref(name: string, userId?: string | null): string {
  const cleanId = userId?.trim();
  if (cleanId) {
    return `/u/${encodeURIComponent(cleanId)}`;
  }
  return `/u/${encodeURIComponent(slugifyPeerName(name))}`;
}

export const PREVIEW_PEER_DIRECTORY: Record<string, PublicPeerProfile> = {};

export function resolvePreviewPeerProfile(
  slugOrId: string,
  requests: PreviewRequestItem[],
  _viewer?: { schoolName?: string; isSandbox?: boolean }
): PublicPeerProfile | null {
  void _viewer;
  const key = decodeURIComponent(slugOrId).trim().toLowerCase();

  if (PREVIEW_PEER_DIRECTORY[key]) {
    return PREVIEW_PEER_DIRECTORY[key];
  }

  const matchedReq = requests.find(
    (r) =>
      slugifyPeerName(r.requesterName) === key ||
      (r.claimedBy && slugifyPeerName(r.claimedBy) === key)
  );
  if (!matchedReq) return null;

  const isClaimedMatch =
    matchedReq.claimedBy &&
    matchedReq.claimedBy !== "You" &&
    slugifyPeerName(matchedReq.claimedBy) === key;
  const name = isClaimedMatch
    ? (matchedReq.claimedBy as string)
    : matchedReq.requesterName;

  const helpsCount = requests.filter(
    (r) => r.status === "completed" && r.claimedBy === name
  ).length;
  const postedCompletedCount = requests.filter(
    (r) => r.status === "completed" && r.requesterName === name
  ).length;

  return {
    id: key,
    fullName: name,
    handle: name.toLowerCase().replace(/[^a-z0-9]+/g, "."),
    schoolName: "Demo Campus",
    isSandbox: true,
    joinedLabel: "Campus member",
    bio: "Active peer helper on GoodTurn.",
    helpsCompleted: Math.max(1, helpsCount),
    handoffsCompleted: Math.max(1, helpsCount + postedCompletedCount),
    urgentHelpsCompleted: 0,
    streakDays: 1,
    avatarTone: matchedReq.avatarTone || "bg-zinc-900 text-white",
  };
}
