"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Award, Ban, HeartHandshake, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { CampusBadgeGrid } from "@/components/CampusBadgeGrid";
import { VerifiedCheckmark } from "@/components/VerifiedBadge";
import { ProfileSkeleton } from "@/components/Skeletons";
import { evaluateCampusBadges } from "@/lib/badges";
import { getBackendClient } from "@/lib/backend";
import { getFriendlyErrorMessage } from "@/lib/errors";
import {
  PublicPeerProfile,
  resolvePreviewPeerProfile,
} from "@/lib/peer-profiles";
import {
  getInitials,
  hasLiveBackend,
  loadPreviewProfile,
  loadPreviewRequests,
} from "@/lib/preview-store";

interface LivePublicProfileRpcResult {
  ok?: boolean;
  error?: string;
  profile?: {
    user_id: string;
    full_name: string;
    school_name: string;
    is_sandbox: boolean;
    joined_at: string;
    helps_completed: number;
    urgent_helps_completed?: number;
    handoffs_completed: number;
  };
}

function PeerProfileContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const peerIdParam = params.id ?? "";

  const [loading, setLoading] = useState(true);
  const [peer, setPeer] = useState<PublicPeerProfile | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadPeer() {
      if (!peerIdParam) {
        setErrorMessage("Classmate not found.");
        setLoading(false);
        return;
      }

      if (!hasLiveBackend()) {
        const previewPeer = resolvePreviewPeerProfile(
          peerIdParam,
          loadPreviewRequests(),
          loadPreviewProfile()
        );
        if (!active) return;
        if (!previewPeer) {
          setErrorMessage("Classmate profile not found.");
        } else {
          setPeer(previewPeer);
        }
        setLoading(false);
        return;
      }

      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;
        if (!user || user.emailVerified === false) {
          setLoading(false);
          return;
        }

        if (user.id === decodeURIComponent(peerIdParam)) {
          router.replace("/profile");
          return;
        }

        const [{ data: rpcData, error }, { data: blockRow }] = await Promise.all([
          backend.rpc("get_public_profile", {
            p_user_id: decodeURIComponent(peerIdParam),
          }),
          backend
            .from("user_blocks")
            .select("blocked_id")
            .eq("blocker_id", user.id)
            .eq("blocked_id", decodeURIComponent(peerIdParam))
            .maybeSingle(),
        ]);
        if (!active) return;
        setIsBlocked(Boolean(blockRow));

        const res = rpcData as LivePublicProfileRpcResult | null;
        if (error || !res?.ok || !res.profile) {
          setErrorMessage(
            res?.error ||
              "This profile is unavailable outside your campus community."
          );
          setLoading(false);
          return;
        }

        const joined = new Date(res.profile.joined_at).toLocaleDateString(
          undefined,
          { month: "short", year: "numeric" }
        );
        setPeer({
          id: res.profile.user_id,
          fullName: res.profile.full_name,
          handle: res.profile.full_name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ""),
          schoolName: res.profile.school_name,
          isSandbox: res.profile.is_sandbox,
          joinedLabel: `Joined ${joined}`,
          bio: "",
          helpsCompleted: res.profile.helps_completed,
          handoffsCompleted: res.profile.handoffs_completed,
          urgentHelpsCompleted: res.profile.urgent_helps_completed ?? 0,
          streakDays: 0,
          avatarTone: "bg-[#111111] text-[#D8FF3E]",
        });
      } catch {
        if (active) {
          setErrorMessage("Could not load this classmate's profile.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPeer();
    return () => {
      active = false;
    };
  }, [peerIdParam, router]);

  const badges = useMemo(() => {
    if (!peer) return [];
    return evaluateCampusBadges({
      helpsCompleted: peer.helpsCompleted,
      handoffsCompleted: peer.handoffsCompleted,
      urgentHelpsCompleted: peer.urgentHelpsCompleted,
      streakDays: peer.streakDays,
      isSandbox: peer.isSandbox,
    });
  }, [peer]);

  const earnedBadgesCount = badges.filter((b) => b.earned).length;

  return (
    <AppShell borderless>
      <div className="min-h-[calc(100vh-3.5rem)] w-full px-5 py-8 sm:px-10 md:px-14 lg:px-16">
        <div className="mx-auto max-w-[820px]">
          <div className="mb-5">
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) {
                  router.back();
                } else {
                  router.push("/feed");
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E3DFD6] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#4B4743] transition-colors hover:border-[#CFC9BE] hover:text-[#0D0D0D] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#A8A29C] dark:hover:text-[#FCFBF9]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          </div>

          {loading ? (
            <ProfileSkeleton />
          ) : errorMessage || !peer ? (
            <div className="rounded-[28px] border border-[#E3DFD6] bg-white p-8 text-center dark:border-[#2A2420] dark:bg-[#171412]">
              <h1 className="text-[20px] font-extrabold tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                Profile unavailable
              </h1>
              <p className="mt-2 text-[14px] text-[#635E59] dark:text-[#A8A29C]">
                {errorMessage || "Classmate not found."}
              </p>
              <Link
                href="/feed"
                className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-[#E5390D] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#C9300A]"
              >
                Back to Campus Feed
              </Link>
            </div>
          ) : (
            <>
              <header className="flex flex-col gap-6 rounded-[28px] border border-[#E3DFD6] bg-white p-6 sm:flex-row sm:items-start sm:p-8 dark:border-[#2A2420] dark:bg-[#171412]">
                <div
                  className={`flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-full text-[28px] font-extrabold tracking-[-0.03em] ring-4 ring-[#D8FF3E]/40 ${peer.avatarTone}`}
                >
                  {getInitials(peer.fullName)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.035em] text-[#0D0D0D] dark:text-[#FCFBF9]">
                        {peer.fullName}
                      </h1>
                      {!peer.isSandbox && (
                        <VerifiedCheckmark size={22} className="text-[#0284C7]" />
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={blockBusy}
                      onClick={async () => {
                        if (blockBusy) return;
                        if (
                          !isBlocked &&
                          !window.confirm(
                            `Block ${peer.fullName.split(" ")[0]}? You will no longer see each other's open requests or be able to claim them.`
                          )
                        ) {
                          return;
                        }
                        setBlockBusy(true);
                        try {
                          if (!hasLiveBackend()) {
                            setIsBlocked((prev) => !prev);
                            toast.success(
                              isBlocked
                                ? `Unblocked ${peer.fullName.split(" ")[0]}.`
                                : `Blocked ${peer.fullName.split(" ")[0]}.`
                            );
                            return;
                          }
                          const backend = getBackendClient();
                          if (isBlocked) {
                            const { error } = await backend
                              .from("user_blocks")
                              .delete()
                              .eq("blocked_id", peer.id);
                            if (error) {
                              toast.error(
                                getFriendlyErrorMessage(error, "Could not unblock this user.")
                              );
                              return;
                            }
                            setIsBlocked(false);
                            toast.success(`Unblocked ${peer.fullName.split(" ")[0]}.`);
                          } else {
                            const { error } = await backend
                              .from("user_blocks")
                              .insert({ blocked_id: peer.id });
                            if (error) {
                              toast.error(
                                getFriendlyErrorMessage(error, "Could not block this user.")
                              );
                              return;
                            }
                            setIsBlocked(true);
                            toast.success(`Blocked ${peer.fullName.split(" ")[0]}.`);
                          }
                        } catch (err) {
                          toast.error(
                            getFriendlyErrorMessage(err, "Could not update block status.")
                          );
                        } finally {
                          setBlockBusy(false);
                        }
                      }}
                      className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors disabled:opacity-50 ${
                        isBlocked
                          ? "border-[#E3DFD6] bg-[#FCFBF9] text-[#0D0D0D] hover:bg-[#EFECE4] dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2521]"
                          : "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] dark:border-[#5C2424] dark:bg-[#2B1515] dark:text-[#F87171] dark:hover:bg-[#3A1C1C]"
                      }`}
                    >
                      <Ban className="h-3.5 w-3.5" />
                      <span>
                        {blockBusy
                          ? isBlocked
                            ? "Unblocking"
                            : "Blocking"
                          : isBlocked
                            ? "Unblock"
                            : "Block"}
                      </span>
                    </button>
                  </div>

                  <p className="mt-1 text-[14px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                    @{peer.handle} · {peer.schoolName}{peer.isSandbox ? " (Sandbox)" : ""} · {peer.joinedLabel}
                  </p>

                  {peer.bio && (
                    <p className="mt-3 max-w-[560px] text-[14px] leading-relaxed text-[#4E4944] dark:text-[#CFC8BF]">
                      {peer.bio}
                    </p>
                  )}

                  {/* Clean unboxed impact stats (no card boxes) */}
                  <div className="mt-5 flex flex-wrap items-center gap-6 sm:gap-8 text-[14px] tabular-nums">
                    <div className="flex items-center gap-2">
                      <HeartHandshake className="h-4 w-4 text-[#E5390D]" />
                      <span className="font-extrabold text-[18px] text-[#0D0D0D] dark:text-[#FCFBF9]">
                        {peer.helpsCompleted}
                      </span>
                      <span className="text-[13px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                        Classmates helped
                      </span>
                    </div>

                    <div className="h-4 w-px bg-[#E3DFD6] dark:bg-[#2A2420]" />

                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                      <span className="font-extrabold text-[18px] text-[#0D0D0D] dark:text-[#FCFBF9]">
                        {peer.handoffsCompleted}
                      </span>
                      <span className="text-[13px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                        Total handoffs
                      </span>
                    </div>

                    <div className="h-4 w-px bg-[#E3DFD6] dark:bg-[#2A2420]" />

                    <div className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-[#D97706]" />
                      <span className="font-extrabold text-[18px] text-[#0D0D0D] dark:text-[#FCFBF9]">
                        {earnedBadgesCount}
                      </span>
                      <span className="text-[13px] font-medium text-[#635E59] dark:text-[#A8A29C]">
                        Badges earned
                      </span>
                    </div>
                  </div>
                </div>
              </header>

              <CampusBadgeGrid
                badges={badges}
                heading={`${peer.fullName.split(" ")[0]}’s badges`}
                subtitle="Earned from verified campus favors and reliable PIN handoffs. Individual request activity stays private."
              />
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}

export default function PeerProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#FCFBF9] px-5 py-8 sm:px-10 md:px-14 lg:px-16 dark:bg-[#0F0D0C]">
          <div className="mx-auto max-w-[820px] pt-14">
            <ProfileSkeleton />
          </div>
        </div>
      }
    >
      <PeerProfileContent />
    </Suspense>
  );
}
