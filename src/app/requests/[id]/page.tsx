"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { OTPInput, SlotProps } from "input-otp";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flag,
  KeyRound,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { getFriendlyErrorMessage } from "@/lib/errors";
import { getPeerProfileHref } from "@/lib/peer-profiles";
import {
  getSessionMarker,
  hasLiveBackend,
  loadPreviewProfile,
  loadPreviewRequests,
  markSignedIn,
  markSignedOut,
  previewDelay,
  pushNotification,
  savePreviewRequests,
} from "@/lib/preview-store";
import {
  buildAuthRedirectUrl,
  resolveRouteAccess,
} from "@/lib/navigation-guard";
import {
  HelpRequest,
  Profile,
  RequestUrgency,
  School,
} from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { UTurnSpinner } from "@/components/UTurnSpinner";

interface DetailRequestRow extends HelpRequest {
  profiles?: { full_name?: string } | { full_name?: string }[] | null;
  helper?: { full_name?: string } | { full_name?: string }[] | null;
}

const URGENCY_BADGE: Record<
  RequestUrgency,
  { label: string; className: string; dotClass: string }
> = {
  urgent: {
    label: "Urgent",
    className:
      "border-[#D6360D]/25 bg-[#D6360D]/10 text-[#B42A08] dark:border-[#D6360D]/40 dark:bg-[#D6360D]/20 dark:text-[#FFA085]",
    dotClass: "bg-[#D6360D]",
  },
  today: {
    label: "Today",
    className:
      "border-[#D97706]/25 bg-[#D97706]/10 text-[#92400E] dark:border-[#F59E0B]/35 dark:bg-[#F59E0B]/15 dark:text-[#FCD34D]",
    dotClass: "bg-[#D97706] dark:bg-[#F59E0B]",
  },
  flexible: {
    label: "Flexible",
    className:
      "border-[#E6E2D9] bg-[#F5F2EB] text-[#59534E] dark:border-[#2A2420] dark:bg-[#221D1A] dark:text-[#B8B1A9]",
    dotClass: "bg-[#7D7873]",
  },
};

function readJoinedName(
  joined: { full_name?: string } | { full_name?: string }[] | null | undefined,
  fallback: string
): string {
  if (!joined) return fallback;
  if (Array.isArray(joined)) return joined[0]?.full_name || fallback;
  return joined.full_name || fallback;
}

function formatRemaining(iso: string | null, nowMs: number | undefined): string {
  if (!iso || nowMs === undefined) return "";
  const diffMs = new Date(iso).getTime() - nowMs;
  if (diffMs <= 0) return "Expired";
  const totalMins = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours <= 0) return `${mins}m left`;
  return `${hours}h ${mins}m left`;
}

function PinSlot(props: SlotProps) {
  return (
    <div
      className={`relative flex h-14 w-12 items-center justify-center rounded-2xl border bg-white font-mono text-2xl font-bold tabular-nums text-[#0D0D0D] transition-[border-color,box-shadow,transform] duration-150 dark:bg-[#0F0D0C] dark:text-[#F8F7F3] ${
        props.isActive
          ? "border-[#111111] ring-3 ring-[#D8F944]/60 -translate-y-0.5 dark:border-[#D8F944] dark:ring-[#D8F944]/25"
          : "border-[#E6E2D9] dark:border-[#2A2420]"
      }`}
    >
      {props.char !== null ? (
        <span>{props.char}</span>
      ) : (
        props.placeholderChar !== null && (
          <span className="text-[#C8C2B7] dark:text-[#4A423C]">
            {props.placeholderChar}
          </span>
        )
      )}
      {props.hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-6 w-px bg-[#D6360D] dark:bg-[#D8F944] animate-pulse" />
        </div>
      )}
    </div>
  );
}

function RequestDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const requestId = Number(params.id);

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [request, setRequest] = useState<DetailRequestRow | null>(null);
  const [meetupNote, setMeetupNote] = useState<string | null>(null);
  const [pinCode, setPinCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pinInput, setPinInput] = useState("");
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);
  const [pinShakeKey, setPinShakeKey] = useState(0);
  const [copiedPin, setCopiedPin] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | undefined>(undefined);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    tick();
    const timer = window.setInterval(tick, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const loadRequestState = useCallback(
    async (userId: string, options?: { silent?: boolean }) => {
      if (!Number.isFinite(requestId) || requestId <= 0) {
        if (!options?.silent) setErrorMessage("Request not found.");
        return;
      }

      try {
        const backend = getBackendClient();
        if (!options?.silent) {
          await backend.rpc("release_stale_claims");
        }
        const { data: reqData, error: reqError } = await backend
          .from("requests")
          .select(
            "id, school_id, requester_id, helper_id, title, description, rough_location, urgency, status, expires_at, created_at, claimed_at, claim_expires_at, completed_at, profiles!requests_requester_id_fkey(full_name), helper:profiles!requests_helper_id_fkey(full_name)"
          )
          .eq("id", requestId)
          .maybeSingle();

        if (reqError) {
          if (!options?.silent) throw reqError;
          return;
        }
        if (!reqData) {
          if (!options?.silent) {
            setErrorMessage(
              "This request could not be found in your campus community."
            );
            setRequest(null);
          }
          return;
        }

        const row = reqData as DetailRequestRow;
        setRequest(row);
        setErrorMessage(null);

        const isRequester = row.requester_id === userId;
        const isHelper = row.helper_id === userId;

        const claimActive =
          row.status === "claimed" &&
          (!row.claim_expires_at ||
            new Date(row.claim_expires_at).getTime() > Date.now());
        if (claimActive && (isRequester || isHelper)) {
          const { data: noteData } = await backend
            .from("request_handoff_details")
            .select("meetup_note")
            .eq("request_id", row.id)
            .maybeSingle();
          setMeetupNote(
            (noteData as { meetup_note?: string } | null)?.meetup_note ?? null
          );
        } else {
          setMeetupNote(null);
        }

        if (isRequester && (row.status === "open" || row.status === "claimed")) {
          const { data: pinData } = await backend
            .from("request_pins")
            .select("pin_code")
            .eq("request_id", row.id)
            .maybeSingle();
          setPinCode(
            (pinData as { pin_code?: string } | null)?.pin_code ?? null
          );
        } else {
          setPinCode(null);
        }
      } catch (err) {
        if (!options?.silent) throw err;
      }
    },
    [requestId]
  );

  useEffect(() => {
    let active = true;

    async function init() {
      const marker = getSessionMarker();
      const currentPath = `${window.location.pathname}${window.location.search}`;

      if (!hasLiveBackend()) {
        const decision = resolveRouteAccess({
          routeKind: "protected",
          currentPathWithSearch: currentPath,
          hasLiveBackend: false,
          sessionMarker: marker,
          hasUser: false,
          emailVerified: false,
        });
        if (!decision.allow && decision.redirectTo) {
          window.location.replace(decision.redirectTo);
          return;
        }

        const previewProfile = loadPreviewProfile();
        const previewItem = loadPreviewRequests().find((r) => r.id === requestId);
        if (!active) return;

        if (!previewItem) {
          setErrorMessage("Request not found.");
          setLoading(false);
          return;
        }

        const previewUserId = "preview-user";
        const nowIso = new Date().toISOString();
        setProfile({
          user_id: previewUserId,
          school_id: 1,
          full_name: previewProfile.fullName,
          is_verified: !previewProfile.isSandbox,
          created_at: nowIso,
        });
        setSchool({
          id: 1,
          name: previewProfile.schoolName,
          is_sandbox: previewProfile.isSandbox,
          created_at: nowIso,
        });
        const plainDesc = previewItem.descriptionHtml
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        setRequest({
          id: previewItem.id,
          school_id: 1,
          requester_id: previewItem.isOwn ? previewUserId : "preview-requester",
          helper_id:
            previewItem.claimedBy === "You"
              ? previewUserId
              : previewItem.claimedBy
                ? "preview-helper"
                : null,
          title: previewItem.title,
          description: plainDesc,
          rough_location: previewItem.roughLocation,
          urgency: previewItem.urgency,
          status: previewItem.status,
          expires_at:
            previewItem.expiresAt ??
            new Date(
              new Date(previewItem.createdAt).getTime() + 7 * 86_400_000
            ).toISOString(),
          created_at: previewItem.createdAt,
          claimed_at: previewItem.status !== "open" ? previewItem.createdAt : null,
          claim_expires_at: null,
          completed_at:
            previewItem.status === "completed" ? previewItem.createdAt : null,
          profiles: { full_name: previewItem.requesterName },
          helper: previewItem.claimedBy
            ? { full_name: previewItem.claimedBy }
            : null,
        });
        setMeetupNote(
          previewItem.status === "claimed" &&
            (previewItem.isOwn || previewItem.claimedBy === "You")
            ? previewItem.meetupNote
            : null
        );
        setPinCode(previewItem.isOwn ? previewItem.pinCode : null);
        setErrorMessage(null);
        setLoading(false);
        return;
      }

      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;

        const decision = resolveRouteAccess({
          routeKind: "protected",
          currentPathWithSearch: currentPath,
          hasLiveBackend: true,
          sessionMarker: marker,
          hasUser: Boolean(user),
          emailVerified: user?.emailVerified !== false,
        });

        if (!decision.allow && decision.redirectTo) {
          if (!user) markSignedOut();
          window.location.replace(decision.redirectTo);
          return;
        }
        if (!user) return;
        markSignedIn();

        const { data: profileData, error: profileError } = await backend
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!active) return;

        if (!profileData) {
          router.replace("/feed");
          return;
        }

        const userProfile = profileData as Profile;
        const { data: schoolData, error: schoolError } = await backend
          .from("schools")
          .select("*")
          .eq("id", userProfile.school_id)
          .single();

        if (schoolError) throw schoolError;
        if (!active) return;

        setProfile(userProfile);
        setSchool(schoolData as School);
        await loadRequestState(userProfile.user_id);
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          getFriendlyErrorMessage(err, "Could not load request details.")
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void init();
    const recheckAuth = () => {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (!hasLiveBackend()) {
        const decision = resolveRouteAccess({
          routeKind: "protected",
          currentPathWithSearch: currentPath,
          hasLiveBackend: false,
          sessionMarker: getSessionMarker(),
          hasUser: false,
          emailVerified: false,
        });
        if (!decision.allow && decision.redirectTo) {
          window.location.replace(decision.redirectTo);
        }
        return;
      }
      void getBackendClient()
        .auth.getSession()
        .then(({ data }) => {
          const user = data?.session?.user;
          const decision = resolveRouteAccess({
            routeKind: "protected",
            currentPathWithSearch: currentPath,
            hasLiveBackend: true,
            sessionMarker: getSessionMarker(),
            hasUser: Boolean(user),
            emailVerified: user?.emailVerified !== false,
          });
          if (!decision.allow && decision.redirectTo) {
            if (!user) markSignedOut();
            window.location.replace(decision.redirectTo);
          }
        })
        .catch(() => {});
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "goodturn_session_state_v1" && e.newValue !== "signed_in") {
        window.location.replace(
          buildAuthRedirectUrl(`${window.location.pathname}${window.location.search}`)
        );
      }
    };
    window.addEventListener("pageshow", recheckAuth);
    window.addEventListener("popstate", recheckAuth);
    window.addEventListener("focus", recheckAuth);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("pageshow", recheckAuth);
      window.removeEventListener("popstate", recheckAuth);
      window.removeEventListener("focus", recheckAuth);
      window.removeEventListener("storage", onStorage);
    };
  }, [loadRequestState, requestId, router]);

  useEffect(() => {
    if (!hasLiveBackend() || !profile || !request) return;
    if (request.status !== "open" && request.status !== "claimed") return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadRequestState(profile.user_id, { silent: true });
      }
    }, 15_000);

    return () => window.clearInterval(interval);
  }, [loadRequestState, profile, request]);

  async function handleCopyPin() {
    if (!pinCode) return;
    try {
      await navigator.clipboard.writeText(pinCode);
      setCopiedPin(true);
      toast.success("Safety PIN copied.");
      window.setTimeout(() => setCopiedPin(false), 1800);
    } catch {
      toast.error("Could not copy PIN.");
    }
  }

  async function handleClaim() {
    if (!profile || !request || actionBusy) return;
    setActionBusy("claim");
    try {
      if (!hasLiveBackend()) {
        await previewDelay(700);
        const all = loadPreviewRequests();
        const item = all.find((r) => r.id === request.id);
        if (!item || item.status !== "open" || item.isOwn) {
          toast.error("Already claimed by another student or unavailable.");
          return;
        }
        const next = all.map((r) =>
          r.id === request.id
            ? { ...r, status: "claimed" as const, claimedBy: "You" }
            : r
        );
        savePreviewRequests(next);
        setRequest({
          ...request,
          status: "claimed",
          helper_id: profile.user_id,
          helper: { full_name: "You" },
          claimed_at: new Date().toISOString(),
        });
        setMeetupNote(item.meetupNote);
        pushNotification(
          `You claimed "${item.title}"`,
          `Meetup note unlocked for ${item.requesterName}. Open Chat if you need to coordinate.`,
          "/chat"
        );
        toast.success("Request claimed. Meetup details are now unlocked.");
        return;
      }

      const backend = getBackendClient();
      const { data, error } = await backend.rpc("claim_request", {
        p_request_id: request.id,
      });

      if (error) {
        toast.error(
          getFriendlyErrorMessage(error, "Could not claim this request.")
        );
        return;
      }

      if (data !== true) {
        toast.error("Already claimed by another student or expired.");
        await loadRequestState(profile.user_id, { silent: true });
        return;
      }

      toast.success("Request claimed. Meetup details are now unlocked.");
      await loadRequestState(profile.user_id, { silent: true });
    } catch (err) {
      toast.error(
        getFriendlyErrorMessage(err, "Could not claim this request.")
      );
    } finally {
      setActionBusy(null);
    }
  }

  async function handleRelease() {
    if (!profile || !request || actionBusy) return;
    setActionBusy("release");
    try {
      if (!hasLiveBackend()) {
        await previewDelay(700);
        const all = loadPreviewRequests();
        const next = all.map((r) =>
          r.id === request.id
            ? { ...r, status: "open" as const, claimedBy: null }
            : r
        );
        savePreviewRequests(next);
        setRequest({
          ...request,
          status: "open",
          helper_id: null,
          helper: null,
          claimed_at: null,
          claim_expires_at: null,
        });
        setMeetupNote(null);
        setPinInput("");
        setPinFeedback(null);
        toast.success(
          "Claim released. Request returned to the feed with a fresh PIN."
        );
        return;
      }

      const backend = getBackendClient();
      const { data, error } = await backend.rpc("release_request", {
        p_request_id: request.id,
      });

      if (error || data !== true) {
        toast.error(
          getFriendlyErrorMessage(error, "Could not release this claim.")
        );
        return;
      }

      setPinInput("");
      setPinFeedback(null);
      toast.success(
        "Claim released. Request returned to the feed with a fresh PIN."
      );
      await loadRequestState(profile.user_id, { silent: true });
    } catch (err) {
      toast.error(
        getFriendlyErrorMessage(err, "Could not release this claim.")
      );
    } finally {
      setActionBusy(null);
    }
  }

  async function handleCancel() {
    if (!profile || !request || actionBusy) return;
    setActionBusy("cancel");
    try {
      if (!hasLiveBackend()) {
        await previewDelay(700);
        const next = loadPreviewRequests().filter((r) => r.id !== request.id);
        savePreviewRequests(next);
        toast.success("Request cancelled.");
        router.replace("/create");
        return;
      }

      const backend = getBackendClient();
      const { data, error } = await backend.rpc("cancel_request", {
        p_request_id: request.id,
      });

      if (error || data !== true) {
        toast.error(
          getFriendlyErrorMessage(error, "Could not cancel this request.")
        );
        return;
      }

      toast.success("Request cancelled.");
      await loadRequestState(profile.user_id, { silent: true });
    } catch (err) {
      toast.error(
        getFriendlyErrorMessage(err, "Could not cancel this request.")
      );
    } finally {
      setActionBusy(null);
    }
  }

  async function handleVerifyPin(event: React.FormEvent) {
    event.preventDefault();
    if (!profile || !request || actionBusy) return;

    const cleanPin = pinInput.replace(/\D/g, "");
    if (cleanPin.length !== 4) {
      toast.error("Enter all 4 digits of the Safety PIN.");
      return;
    }

    setActionBusy("verify");
    setPinFeedback(null);
    try {
      if (!hasLiveBackend()) {
        await previewDelay(700);
        const all = loadPreviewRequests();
        const item = all.find((r) => r.id === request.id);
        if (!item || cleanPin !== item.pinCode) {
          const msg = "Incorrect PIN";
          setPinFeedback(msg);
          setPinShakeKey((prev) => prev + 1);
          toast.error(msg);
          return;
        }
        const next = all.map((r) =>
          r.id === request.id ? { ...r, status: "completed" as const } : r
        );
        savePreviewRequests(next);
        setRequest({
          ...request,
          status: "completed",
          completed_at: new Date().toISOString(),
        });
        setMeetupNote(null);
        setPinInput("");
        toast.success("Handoff confirmed.");
        return;
      }

      const backend = getBackendClient();
      const { data, error } = await backend.rpc("verify_handoff_pin", {
        p_request_id: request.id,
        p_pin: cleanPin,
      });

      if (error) {
        toast.error(getFriendlyErrorMessage(error, "Could not verify PIN."));
        return;
      }

      const result = data as {
        ok?: boolean;
        error?: string;
        attempts_remaining?: number;
      } | null;

      if (!result?.ok) {
        const remainingNote =
          typeof result?.attempts_remaining === "number" &&
          result.attempts_remaining > 0
            ? ` (${result.attempts_remaining} tries left before cooldown)`
            : "";
        const msg = `${getFriendlyErrorMessage(result?.error, "Incorrect PIN")}${remainingNote}`;
        setPinFeedback(msg);
        setPinShakeKey((prev) => prev + 1);
        toast.error(msg);
        return;
      }

      toast.success("Handoff confirmed.");
      setPinInput("");
      await loadRequestState(profile.user_id, { silent: true });
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, "Could not verify PIN."));
    } finally {
      setActionBusy(null);
    }
  }

  async function handleSubmitReport(event: React.FormEvent) {
    event.preventDefault();
    if (!profile || !request || actionBusy) return;

    const trimmed = reportReason.trim();
    if (trimmed.length < 3 || trimmed.length > 500) {
      setReportError("Describe the issue in 3 to 500 characters.");
      return;
    }

    setActionBusy("report");
    setReportError(null);
    try {
      if (!hasLiveBackend()) {
        await previewDelay(500);
        toast.success("Report submitted (local preview mode).");
        setReportReason("");
        setReportOpen(false);
        return;
      }

      const backend = getBackendClient();
      const { error } = await backend.from("reports").insert({
        request_id: request.id,
        reason: trimmed,
      });

      if (error) {
        setReportError(
          getFriendlyErrorMessage(error, "Could not submit your report.")
        );
        return;
      }

      toast.success("Report submitted. Thank you for keeping campus safe.");
      setReportReason("");
      setReportOpen(false);
    } catch (err) {
      setReportError(
        getFriendlyErrorMessage(err, "Could not submit your report.")
      );
    } finally {
      setActionBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex items-center justify-center px-4 dark:bg-[#0F0D0C]">
        <div className="w-full max-w-[680px] rounded-[28px] border border-[#E6E2D9] bg-white p-7 space-y-5 animate-pulse dark:border-[#2A2420] dark:bg-[#171412]">
          <div className="h-5 w-28 rounded-full bg-[#EFECE4] dark:bg-[#26211D]" />
          <div className="h-8 w-3/4 rounded-full bg-[#EFECE4] dark:bg-[#26211D]" />
          <div className="h-28 w-full rounded-[22px] bg-[#F5F2EB] dark:bg-[#201C19]" />
        </div>
      </div>
    );
  }

  if (errorMessage && (!profile || !school || !request)) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex items-center justify-center px-4 dark:bg-[#0F0D0C]">
        <div className="w-full max-w-sm rounded-[28px] border border-[#E6E2D9] bg-white p-7 text-center shadow-[0_22px_54px_-28px_rgba(17,17,17,0.2)] dark:border-[#2A2420] dark:bg-[#171412]">
          <p className="text-[15px] font-semibold text-[#0D0D0D] dark:text-[#F8F7F3]">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => router.replace("/feed")}
            className="mt-5 w-full cursor-pointer rounded-full bg-[#D6360D] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(214,54,13,0.6)] transition-[background-color,transform] duration-150 hover:bg-[#BD2E0A] active:scale-[0.98]"
          >
            Back to Campus Feed
          </button>
        </div>
      </div>
    );
  }

  if (!profile || !school || !request) return null;

  const isRequester = request.requester_id === profile.user_id;
  const isHelper = request.helper_id === profile.user_id;
  const isExpired =
    request.status === "open" &&
    nowMs !== undefined &&
    new Date(request.expires_at).getTime() <= nowMs;
  const requesterName = readJoinedName(request.profiles, "Classmate");
  const helperName = readJoinedName(request.helper, "Classmate");
  const urgencyMeta = URGENCY_BADGE[request.urgency];
  const stepIndex =
    request.status === "completed"
      ? 3
      : request.status === "claimed"
        ? 2
        : 1;

  const statusBadgeClass =
    request.status === "completed"
      ? "border-[#16A34A]/25 bg-[#16A34A]/10 text-[#166534] dark:border-[#4ADE80]/35 dark:bg-[#16A34A]/20 dark:text-[#86EFAC]"
      : request.status === "claimed"
        ? "border-[#D97706]/25 bg-[#D97706]/10 text-[#92400E] dark:border-[#F59E0B]/35 dark:bg-[#F59E0B]/15 dark:text-[#FCD34D]"
        : "border-[#E6E2D9] bg-[#F5F2EB] text-[#59534E] dark:border-[#2A2420] dark:bg-[#221D1A] dark:text-[#B8B1A9]";

  return (
    <AppShell
      borderless
      schoolName={school.name}
      isSandbox={school.is_sandbox}
      fullName={profile.full_name}
      pageTitle="Request Detail"
    >
      <div className="min-h-[calc(100vh-3.5rem)] w-full px-4 py-7 sm:px-8 md:px-12 lg:px-16">
        <div className="mx-auto max-w-[720px]">
          {/* Top Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
            <Link
              href="/feed"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E2D9] bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-[#59534E] transition-colors hover:border-[#111111] hover:text-[#0D0D0D] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#B8B1A9] dark:hover:border-[#F8F7F3] dark:hover:text-[#F8F7F3]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to feed</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              {!isRequester && (
                <button
                  type="button"
                  onClick={() => {
                    setReportError(null);
                    setReportOpen(true);
                  }}
                  aria-label="Report request"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E6E2D9] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#59534E] transition-colors hover:border-[#D6360D]/40 hover:bg-[#D6360D]/8 hover:text-[#B42A08] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#B8B1A9] dark:hover:border-[#D6360D]/50 dark:hover:bg-[#D6360D]/15 dark:hover:text-[#FFA085]"
                >
                  <Flag className="h-3 w-3" />
                  <span>Report</span>
                </button>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-bold ${urgencyMeta.className}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${urgencyMeta.dotClass}`} />
                {urgencyMeta.label}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-[11.5px] font-bold ${statusBadgeClass}`}
              >
                {isExpired
                  ? "Expired"
                  : request.status.charAt(0).toUpperCase() + request.status.slice(1)}
              </span>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-5"
          >
            {/* Main Editorial Card */}
            <div className="rounded-[28px] border border-[#E6E2D9] bg-white p-6 sm:p-7 dark:border-[#2A2420] dark:bg-[#171412]">
              {/* 3-Step Handoff Stepper */}
              <div className="flex items-center text-[12px]">
                <div className="flex items-center gap-2 font-bold text-[#0D0D0D] dark:text-[#F8F7F3]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-[#D8F944] dark:bg-[#D8F944] dark:text-[#111111]">
                    {stepIndex > 1 ? (
                      <Check className="h-3 w-3" strokeWidth={3} />
                    ) : (
                      <span className="text-[11px] tabular-nums">1</span>
                    )}
                  </span>
                  <span>Open</span>
                </div>
                <div
                  className={`mx-3 h-[1.5px] flex-1 rounded-full ${
                    stepIndex >= 2
                      ? "bg-[#111111] dark:bg-[#D8F944]"
                      : "bg-[#E6E2D9] dark:bg-[#2A2420]"
                  }`}
                />
                <div
                  className={`flex items-center gap-2 ${
                    stepIndex >= 2
                      ? "font-bold text-[#0D0D0D] dark:text-[#F8F7F3]"
                      : "font-medium text-[#8B857F] dark:text-[#7A736B]"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                      stepIndex > 2
                        ? "bg-[#16A34A] text-white"
                        : stepIndex === 2
                          ? "bg-[#D6360D] text-white ring-4 ring-[#D6360D]/15"
                          : "bg-[#F5F2EB] text-[#7D7873] dark:bg-[#221D1A] dark:text-[#8B857F]"
                    }`}
                  >
                    {stepIndex > 2 ? (
                      <Check className="h-3 w-3" strokeWidth={3} />
                    ) : (
                      "2"
                    )}
                  </span>
                  <span>Claimed</span>
                </div>
                <div
                  className={`mx-3 h-[1.5px] flex-1 rounded-full ${
                    stepIndex >= 3
                      ? "bg-[#16A34A]"
                      : "bg-[#E6E2D9] dark:bg-[#2A2420]"
                  }`}
                />
                <div
                  className={`flex items-center gap-2 ${
                    stepIndex >= 3
                      ? "font-bold text-[#166534] dark:text-[#86EFAC]"
                      : request.status === "cancelled"
                        ? "font-medium text-[#635E59] dark:text-[#A8A29C]"
                        : "font-medium text-[#8B857F] dark:text-[#7A736B]"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                      stepIndex >= 3
                        ? "bg-[#16A34A] text-white"
                        : "bg-[#F5F2EB] text-[#7D7873] dark:bg-[#221D1A] dark:text-[#8B857F]"
                    }`}
                  >
                    {stepIndex >= 3 ? (
                      <Check className="h-3 w-3" strokeWidth={3} />
                    ) : (
                      "3"
                    )}
                  </span>
                  <span>
                    {request.status === "cancelled" ? "Cancelled" : "Completed"}
                  </span>
                </div>
              </div>

              {/* Request Content */}
              <div className="mt-6 border-t border-[#EFECE4] pt-6 dark:border-[#24201C]">
                <h1 className="text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-[#0D0D0D] dark:text-[#F8F7F3] sm:text-[28px]">
                  {request.title}
                </h1>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[13px] text-[#635E59] dark:text-[#A8A29C]">
                  <span>
                    Posted by{" "}
                    <Link
                      href={
                        isRequester
                          ? "/profile"
                          : getPeerProfileHref(requesterName, request.requester_id)
                      }
                      className="font-bold text-[#0D0D0D] underline-offset-2 hover:underline dark:text-[#F8F7F3]"
                    >
                      {requesterName}
                    </Link>
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#4A4642] dark:text-[#D6D1CB]">
                    <MapPin className="h-3.5 w-3.5 text-[#D6360D]" />
                    {request.rough_location}
                  </span>
                </div>
                <p className="mt-4 text-[14.5px] leading-relaxed text-[#3F3A36] whitespace-pre-line dark:text-[#D6D1CB]">
                  {request.description}
                </p>
              </div>
            </div>

            {/* Open State */}
            {request.status === "open" && !isExpired && (
              <div className="space-y-4">
                {!isRequester ? (
                  <div className="flex flex-col gap-4 rounded-[26px] border border-[#E6E2D9] bg-white p-6 sm:flex-row sm:items-center sm:justify-between dark:border-[#2A2420] dark:bg-[#171412]">
                    <div>
                      <p className="text-[15.5px] font-extrabold tracking-[-0.015em] text-[#0D0D0D] dark:text-[#F8F7F3]">
                        Can you help {requesterName}?
                      </p>
                      <p className="mt-1 text-[13px] text-[#635E59] dark:text-[#A8A29C]">
                        Claiming unlocks the private meetup note and handoff chat for 4 hours.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleClaim}
                      disabled={actionBusy !== null}
                      className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#D6360D] px-6 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(214,54,13,0.62)] transition-[background-color,transform,opacity] duration-150 hover:bg-[#BD2E0A] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {actionBusy === "claim" && (
                        <UTurnSpinner size="xs" label="Claiming request" />
                      )}
                      <span>
                        {actionBusy === "claim" ? "Claiming…" : "Claim Request"}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pinCode && (
                      <div className="rounded-[26px] bg-[#111111] p-6 text-white space-y-4 shadow-[0_20px_50px_-24px_rgba(17,17,17,0.45)] dark:border dark:border-[#2A2420]">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <KeyRound className="h-4 w-4 text-[#D8F944]" />
                            <span className="text-[12.5px] font-semibold text-[#E5E2DC]">
                              Your 4-Digit Safety PIN
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyPin}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-white transition-colors hover:bg-white/18"
                          >
                            <Copy className="h-3 w-3" />
                            <span>{copiedPin ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2.5">
                          {pinCode.split("").map((digit, i) => (
                            <div
                              key={i}
                              className="flex h-14 items-center justify-center rounded-2xl bg-white font-mono text-2xl font-bold tabular-nums text-[#111111]"
                            >
                              {digit}
                            </div>
                          ))}
                        </div>
                        <p className="text-[12px] text-[#B8B1A9]">
                          Share this code only when you meet your helper in person.
                        </p>
                      </div>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={actionBusy !== null}
                        onClick={handleCancel}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E6E2D9] bg-white px-4 py-2 text-[12.5px] font-semibold text-[#59534E] transition-colors hover:border-[#D6360D]/40 hover:text-[#B42A08] disabled:opacity-50 dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#B8B1A9] dark:hover:border-[#D6360D]/50 dark:hover:text-[#FFA085]"
                      >
                        {actionBusy === "cancel" && (
                          <UTurnSpinner size="xs" label="Cancelling request" />
                        )}
                        <span>
                          {actionBusy === "cancel" ? "Cancelling…" : "Cancel Request"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Claimed State */}
            {request.status === "claimed" && (
              <div className="space-y-4">
                {(isRequester || isHelper) && (
                  <div className="rounded-[26px] border border-[#E6E2D9] bg-white p-6 dark:border-[#2A2420] dark:bg-[#171412]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#0D0D0D] dark:text-[#F8F7F3]">
                        <Lock className="h-3.5 w-3.5 text-[#D6360D]" />
                        <span>Private Meetup Note</span>
                      </div>
                      {request.claim_expires_at && formatRemaining(request.claim_expires_at, nowMs) ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#59534E] tabular-nums dark:bg-[#221D1A] dark:text-[#B8B1A9]">
                          <Clock className="h-3 w-3" />
                          {formatRemaining(request.claim_expires_at, nowMs)}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-3 text-[14.5px] leading-relaxed text-[#0D0D0D] whitespace-pre-line dark:text-[#F8F7F3]">
                      {meetupNote ?? "Meetup instructions unavailable."}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE4] pt-4 dark:border-[#24201C]">
                      <p className="text-[12px] text-[#635E59] dark:text-[#A8A29C]">
                        Claimed by{" "}
                        {isHelper ? (
                          <span className="font-semibold text-[#0D0D0D] dark:text-[#F8F7F3]">you</span>
                        ) : (
                          <Link
                            href={getPeerProfileHref(helperName, request.helper_id)}
                            className="font-semibold text-[#0D0D0D] underline-offset-2 hover:underline dark:text-[#F8F7F3]"
                          >
                            {helperName}
                          </Link>
                        )}
                        . Auto-releases if unconfirmed after 4 hours.
                      </p>
                      <Link
                        href={`/chat?request=${request.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-4 py-1.5 text-[12px] font-bold text-[#D8F944] transition-opacity hover:opacity-90 dark:bg-[#D8F944] dark:text-[#111111]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Open Chat</span>
                      </Link>
                    </div>
                  </div>
                )}

                {/* Requester Obsidian Safety Handoff Pass */}
                {isRequester && (
                  <div className="rounded-[26px] bg-[#111111] p-6 text-white space-y-4 shadow-[0_20px_50px_-24px_rgba(17,17,17,0.45)] dark:border dark:border-[#2A2420]">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#D8F944]">
                          Safety Handoff Pass
                        </p>
                        <p className="mt-1 text-[13px] text-[#CFC9C2]">
                          Share this PIN with {helperName} only when you meet in person.
                        </p>
                      </div>
                      {pinCode && (
                        <button
                          type="button"
                          onClick={handleCopyPin}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-white/18"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copiedPin ? "Copied" : "Copy PIN"}</span>
                        </button>
                      )}
                    </div>

                    <div className="border-t border-dashed border-white/15" />

                    <div className="grid grid-cols-4 gap-2.5">
                      {(pinCode ?? "----").split("").map((digit, i) => (
                        <div
                          key={i}
                          className="flex h-16 items-center justify-center rounded-2xl bg-white font-mono text-2xl font-bold tabular-nums text-[#111111]"
                        >
                          {digit}
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={actionBusy !== null}
                        onClick={handleRelease}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/18 disabled:opacity-50"
                      >
                        {actionBusy === "release" && (
                          <UTurnSpinner size="xs" label="Releasing claim" />
                        )}
                        <span>
                          {actionBusy === "release" ? "Releasing…" : "Release Claim"}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy !== null}
                        onClick={handleCancel}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-semibold text-[#B8B1A9] transition-colors hover:text-white disabled:opacity-50"
                      >
                        {actionBusy === "cancel" && (
                          <UTurnSpinner size="xs" label="Cancelling request" />
                        )}
                        <span>
                          {actionBusy === "cancel" ? "Cancelling…" : "Cancel Request"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Helper 4-Slot input-otp Safety PIN Verification */}
                {isHelper && (
                  <form
                    onSubmit={handleVerifyPin}
                    noValidate
                    className="rounded-[26px] border border-[#E6E2D9] bg-white p-6 text-center space-y-5 dark:border-[#2A2420] dark:bg-[#171412]"
                  >
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-[15px] font-extrabold text-[#0D0D0D] dark:text-[#F8F7F3]">
                        <ShieldCheck className="h-4 w-4 text-[#16A34A] dark:text-[#4ADE80]" />
                        <span>Enter Requester&apos;s 4-Digit Safety PIN</span>
                      </div>
                      <p className="mt-1 text-[13px] text-[#635E59] dark:text-[#A8A29C]">
                        Ask {requesterName} for the code when you meet in person.
                      </p>
                    </div>

                    <div
                      key={pinShakeKey}
                      className={`flex justify-center ${
                        pinShakeKey > 0 ? "animate-shake" : ""
                      }`}
                    >
                      <OTPInput
                        maxLength={4}
                        pattern="^[0-9]*$"
                        inputMode="numeric"
                        disabled={actionBusy !== null}
                        value={pinInput}
                        onChange={(value) => setPinInput(value)}
                        aria-label="4-digit Safety PIN"
                        containerClassName="flex items-center gap-2.5"
                        render={({ slots }) => (
                          <>
                            {slots.map((slot, idx) => (
                              <PinSlot key={idx} {...slot} />
                            ))}
                          </>
                        )}
                      />
                    </div>

                    {pinFeedback && (
                      <p className="text-[12.5px] font-semibold text-[#B42A08] dark:text-[#FFA085]">
                        {pinFeedback}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={actionBusy !== null || pinInput.length !== 4}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#D6360D] px-6 py-3 text-[13.5px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(214,54,13,0.62)] transition-[background-color,transform,opacity] duration-150 hover:bg-[#BD2E0A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {actionBusy === "verify" && (
                        <UTurnSpinner size="xs" label="Verifying PIN" />
                      )}
                      <span>
                        {actionBusy === "verify"
                          ? "Verifying…"
                          : "Complete Handoff"}
                      </span>
                    </button>

                    <div>
                      <button
                        type="button"
                        disabled={actionBusy !== null}
                        onClick={handleRelease}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-semibold text-[#635E59] transition-colors hover:text-[#0D0D0D] disabled:opacity-50 dark:text-[#A8A29C] dark:hover:text-[#F8F7F3]"
                      >
                        {actionBusy === "release" && (
                          <UTurnSpinner size="xs" label="Releasing claim" />
                        )}
                        <span>
                          {actionBusy === "release"
                            ? "Releasing…"
                            : "Can't make it? Release Claim"}
                        </span>
                      </button>
                    </div>
                  </form>
                )}

                {!isRequester && !isHelper && (
                  <div className="rounded-[24px] border border-[#E6E2D9] bg-[#F5F2EB] p-5 text-[13px] font-medium text-[#59534E] dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#B8B1A9]">
                    This request is currently claimed by another classmate.
                  </div>
                )}
              </div>
            )}

            {/* Completed Summary */}
            {request.status === "completed" && (
              <div className="flex items-center gap-3.5 rounded-[26px] border border-[#16A34A]/25 bg-[#16A34A]/10 p-5 dark:border-[#4ADE80]/30 dark:bg-[#16A34A]/15">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#16A34A] dark:text-[#4ADE80]" />
                <div>
                  <p className="text-[14.5px] font-extrabold text-[#14532D] dark:text-[#BBF7D0]">
                    Handoff Completed
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#166534] dark:text-[#86EFAC]">
                    Confirmed with the 4-digit Safety PIN. Private meetup details are now closed.
                  </p>
                </div>
              </div>
            )}

            {/* Cancelled / Expired Summary */}
            {(request.status === "cancelled" || isExpired) && (
              <div className="flex items-center gap-3.5 rounded-[26px] border border-[#E6E2D9] bg-[#F5F2EB] p-5 dark:border-[#2A2420] dark:bg-[#171412]">
                <XCircle className="h-5 w-5 shrink-0 text-[#7D7873] dark:text-[#9A938C]" />
                <div>
                  <p className="text-[14.5px] font-extrabold text-[#0D0D0D] dark:text-[#F8F7F3]">
                    {request.status === "cancelled"
                      ? "Request Cancelled"
                      : "Request Expired"}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#635E59] dark:text-[#A8A29C]">
                    This request is no longer active on the campus feed.
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Report Request Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-request-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-[28px] border border-[#E6E2D9] bg-white p-6 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.35)] dark:border-[#2A2420] dark:bg-[#171412]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="report-request-title"
                  className="text-[18px] font-extrabold tracking-[-0.025em] text-[#0D0D0D] dark:text-[#F8F7F3]"
                >
                  Report Request
                </h3>
                <p className="mt-1 text-[12.5px] text-[#635E59] dark:text-[#A8A29C]">
                  Flag unsafe, misleading, or inappropriate content for review.
                </p>
              </div>
              <button
                type="button"
                disabled={actionBusy === "report"}
                onClick={() => setReportOpen(false)}
                aria-label="Close report modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#635E59] transition-colors hover:bg-[#F5F2EB] hover:text-[#0D0D0D] dark:text-[#A8A29C] dark:hover:bg-[#24201C] dark:hover:text-[#F8F7F3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitReport} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="report-reason"
                  className="block text-[12.5px] font-bold text-[#0D0D0D] dark:text-[#F8F7F3]"
                >
                  Reason
                </label>
                <textarea
                  id="report-reason"
                  rows={4}
                  required
                  minLength={3}
                  maxLength={500}
                  disabled={actionBusy === "report"}
                  value={reportReason}
                  onChange={(e) => {
                    setReportReason(e.target.value);
                    if (reportError) setReportError(null);
                  }}
                  placeholder="Explain briefly why this request should be reviewed..."
                  className="mt-1.5 w-full rounded-2xl border border-[#E6E2D9] bg-[#F8F7F3] px-3.5 py-2.5 text-[13.5px] text-[#0D0D0D] placeholder:text-[#8B857F] transition-colors focus:border-[#111111] focus:bg-white focus:outline-none dark:border-[#2A2420] dark:bg-[#0F0D0C] dark:text-[#F8F7F3] dark:placeholder:text-[#6E6761] dark:focus:border-[#D8F944]"
                />
                <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[#7D7873] dark:text-[#9A938C]">
                  <span>{reportError ? "" : "3 to 500 characters"}</span>
                  <span className="tabular-nums">{reportReason.length}/500</span>
                </div>
                {reportError && (
                  <p className="mt-1 text-[12px] font-semibold text-[#B42A08] dark:text-[#FFA085]">
                    {reportError}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={actionBusy === "report"}
                  onClick={() => setReportOpen(false)}
                  className="cursor-pointer rounded-full border border-[#E6E2D9] bg-white px-4 py-2 text-[12.5px] font-semibold text-[#59534E] transition-colors hover:border-[#111111] hover:text-[#0D0D0D] disabled:opacity-50 dark:border-[#2A2420] dark:bg-[#171412] dark:text-[#B8B1A9] dark:hover:border-[#F8F7F3] dark:hover:text-[#F8F7F3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy === "report"}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#D6360D] px-5 py-2 text-[12.5px] font-semibold text-white shadow-[0_10px_22px_-12px_rgba(214,54,13,0.6)] transition-[background-color,opacity] hover:bg-[#BD2E0A] disabled:opacity-50"
                >
                  {actionBusy === "report" && (
                    <UTurnSpinner size="xs" label="Submitting report" />
                  )}
                  <span>
                    {actionBusy === "report" ? "Submitting…" : "Submit Report"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function RequestDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F7F3] flex flex-col items-center justify-center gap-3 px-4 text-sm font-medium text-[#59534E] dark:bg-[#0F0D0C] dark:text-[#B8B1A9]">
          <UTurnSpinner size="lg" label="Loading request" />
          <span>Loading request...</span>
        </div>
      }
    >
      <RequestDetailContent />
    </Suspense>
  );
}
