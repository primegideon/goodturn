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
  KeyRound,
  Lock,
  MapPin,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import {
  HelpRequest,
  Profile,
  RequestUrgency,
  School,
} from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface DetailRequestRow extends HelpRequest {
  profiles?: { full_name?: string } | { full_name?: string }[] | null;
  helper?: { full_name?: string } | { full_name?: string }[] | null;
}

const URGENCY_BADGE: Record<
  RequestUrgency,
  { label: string; variant: "amber" | "emerald" | "neutral" }
> = {
  urgent: { label: "Urgent", variant: "amber" },
  today: { label: "Today", variant: "emerald" },
  flexible: { label: "Flexible", variant: "neutral" },
};

function readJoinedName(
  joined: { full_name?: string } | { full_name?: string }[] | null | undefined,
  fallback: string
): string {
  if (!joined) return fallback;
  if (Array.isArray(joined)) return joined[0]?.full_name || fallback;
  return joined.full_name || fallback;
}

function formatRemaining(iso: string | null): string {
  if (!iso) return "";
  const diffMs = new Date(iso).getTime() - Date.now();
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
      className={`relative flex h-14 w-12 items-center justify-center rounded-xl border bg-white font-mono text-2xl font-bold tabular-nums text-[#09090B] transition-[border-color,box-shadow,transform] duration-150 ${
        props.isActive
          ? "border-[#09090B] ring-3 ring-zinc-900/12 -translate-y-0.5"
          : "border-zinc-200"
      }`}
    >
      {props.char !== null ? (
        <span>{props.char}</span>
      ) : (
        props.placeholderChar !== null && (
          <span className="text-zinc-300">{props.placeholderChar}</span>
        )
      )}
      {props.hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-6 w-px bg-[#09090B] animate-pulse" />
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

  const loadRequestState = useCallback(
    async (userId: string, options?: { silent?: boolean }) => {
      if (!Number.isFinite(requestId) || requestId <= 0) {
        if (!options?.silent) setErrorMessage("Request not found.");
        return;
      }

      try {
        const backend = getBackendClient();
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

        if (row.status === "claimed" && (isRequester || isHelper)) {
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
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;

        if (!user) {
          router.replace("/auth");
          return;
        }
        if (user.emailVerified === false) {
          router.replace("/auth?verify=pending");
          return;
        }

        const { data: profileData, error: profileError } = await backend
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (profileError) throw profileError;
        if (!active) return;

        if (!profileData) {
          router.replace("/onboarding");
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
          err instanceof Error ? err.message : "Could not load request details."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [loadRequestState, router]);

  useEffect(() => {
    if (!profile || !request) return;
    if (request.status !== "open" && request.status !== "claimed") return;

    const interval = window.setInterval(() => {
      void loadRequestState(profile.user_id, { silent: true });
    }, 5000);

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
      const backend = getBackendClient();
      const { data, error } = await backend.rpc("claim_request", {
        p_request_id: request.id,
      });

      if (error) {
        toast.error(error.message || "Could not claim this request.");
        return;
      }

      if (data !== true) {
        toast.error("Already claimed by another student or expired.");
        await loadRequestState(profile.user_id, { silent: true });
        return;
      }

      toast.success("Request claimed. Meetup details are now unlocked.");
      await loadRequestState(profile.user_id, { silent: true });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleRelease() {
    if (!profile || !request || actionBusy) return;
    setActionBusy("release");
    try {
      const backend = getBackendClient();
      const { data, error } = await backend.rpc("release_request", {
        p_request_id: request.id,
      });

      if (error || data !== true) {
        toast.error(error?.message || "Could not release this claim.");
        return;
      }

      setPinInput("");
      setPinFeedback(null);
      toast.success(
        "Claim released. Request returned to the feed with a fresh PIN."
      );
      await loadRequestState(profile.user_id, { silent: true });
    } finally {
      setActionBusy(null);
    }
  }

  async function handleCancel() {
    if (!profile || !request || actionBusy) return;
    setActionBusy("cancel");
    try {
      const backend = getBackendClient();
      const { data, error } = await backend.rpc("cancel_request", {
        p_request_id: request.id,
      });

      if (error || data !== true) {
        toast.error(error?.message || "Could not cancel this request.");
        return;
      }

      toast.success("Request cancelled.");
      await loadRequestState(profile.user_id, { silent: true });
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
      const backend = getBackendClient();
      const { data, error } = await backend.rpc("verify_handoff_pin", {
        p_request_id: request.id,
        p_pin: cleanPin,
      });

      if (error) {
        toast.error(error.message || "Could not verify PIN.");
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
        const msg = `${result?.error || "Incorrect PIN"}${remainingNote}`;
        setPinFeedback(msg);
        setPinShakeKey((prev) => prev + 1);
        toast.error(msg);
        return;
      }

      toast.success("Handoff confirmed.");
      setPinInput("");
      await loadRequestState(profile.user_id, { silent: true });
    } finally {
      setActionBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center px-4">
        <div className="w-full max-w-[620px] rounded-[22px] border border-zinc-200 bg-white p-6 space-y-4 animate-pulse">
          <div className="h-5 w-28 rounded bg-zinc-100" />
          <div className="h-7 w-3/4 rounded bg-zinc-100" />
          <div className="h-24 w-full rounded-2xl bg-zinc-100" />
        </div>
      </div>
    );
  }

  if (errorMessage && (!profile || !school || !request)) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center px-4">
        <div className="max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-medium text-[#09090B]">{errorMessage}</p>
          <Button
            onClick={() => router.replace("/feed")}
            className="mt-4 w-full"
          >
            Back to Campus Feed
          </Button>
        </div>
      </div>
    );
  }

  if (!profile || !school || !request) return null;

  const isRequester = request.requester_id === profile.user_id;
  const isHelper = request.helper_id === profile.user_id;
  const isExpired =
    request.status === "open" &&
    new Date(request.expires_at).getTime() <= Date.now();
  const requesterName = readJoinedName(request.profiles, "Classmate");
  const helperName = readJoinedName(request.helper, "Classmate");
  const urgencyMeta = URGENCY_BADGE[request.urgency];
  const stepIndex =
    request.status === "completed"
      ? 3
      : request.status === "claimed"
        ? 2
        : 1;

  return (
    <AppShell
      schoolName={school.name}
      isSandbox={school.is_sandbox}
      fullName={profile.full_name}
      pageTitle="Request Detail"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
        <Link
          href="/feed"
          className="inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-zinc-600 transition-colors hover:text-[#09090B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Feed</span>
        </Link>

        <div className="flex items-center gap-1.5">
          <Badge variant={urgencyMeta.variant}>
            {request.urgency === "urgent" && (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            )}
            {urgencyMeta.label}
          </Badge>
          <Badge
            variant={
              request.status === "completed"
                ? "emerald"
                : request.status === "claimed"
                  ? "amber"
                  : "neutral"
            }
          >
            {isExpired
              ? "Expired"
              : request.status.charAt(0).toUpperCase() + request.status.slice(1)}
          </Badge>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        className="p-5 sm:p-6 space-y-5"
      >
        {/* 3-Step Precision Progress Stepper */}
        <div className="flex items-center text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#09090B]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#09090B] text-white">
              {stepIndex > 1 ? (
                <Check className="h-3 w-3" strokeWidth={3} />
              ) : (
                <span className="text-[10px] tabular-nums">1</span>
              )}
            </span>
            <span>Open</span>
          </div>
          <div
            className={`mx-2.5 h-px flex-1 ${
              stepIndex >= 2 ? "bg-[#09090B]" : "bg-zinc-200"
            }`}
          />
          <div
            className={`flex items-center gap-1.5 ${
              stepIndex >= 2
                ? "font-semibold text-[#09090B]"
                : "text-zinc-400"
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] tabular-nums ${
                stepIndex > 2
                  ? "bg-emerald-700 text-white"
                  : stepIndex === 2
                    ? "bg-[#09090B] text-white ring-3 ring-zinc-900/10"
                    : "bg-zinc-100 text-zinc-500 ring-1 ring-zinc-200"
              }`}
            >
              {stepIndex > 2 ? <Check className="h-3 w-3" strokeWidth={3} /> : "2"}
            </span>
            <span>Claimed</span>
          </div>
          <div
            className={`mx-2.5 h-px flex-1 ${
              stepIndex >= 3 ? "bg-emerald-700" : "bg-zinc-200"
            }`}
          />
          <div
            className={`flex items-center gap-1.5 ${
              stepIndex >= 3
                ? "font-semibold text-emerald-800"
                : request.status === "cancelled"
                  ? "font-medium text-zinc-500"
                  : "text-zinc-400"
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] tabular-nums ${
                stepIndex >= 3
                  ? "bg-emerald-700 text-white"
                  : "bg-zinc-100 text-zinc-500 ring-1 ring-zinc-200"
              }`}
            >
              {stepIndex >= 3 ? <Check className="h-3 w-3" strokeWidth={3} /> : "3"}
            </span>
            <span>
              {request.status === "cancelled" ? "Cancelled" : "Completed"}
            </span>
          </div>
        </div>

        {/* Request Content */}
        <div className="border-t border-zinc-100 pt-4">
          <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#09090B]">
            {request.title}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span>
              Posted by{" "}
              <strong className="font-medium text-[#09090B]">
                {requesterName}
              </strong>
            </span>
            <span className="text-zinc-300">·</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-700">
              <MapPin className="h-3 w-3 text-zinc-500" />
              {request.rough_location}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-zinc-700 whitespace-pre-line">
            {request.description}
          </p>
        </div>

        {/* Open State */}
        {request.status === "open" && !isExpired && (
          <div className="space-y-4">
            {!isRequester ? (
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/75 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#09090B]">
                    Can you help {requesterName}?
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Claiming unlocks the private meetup note for 4 hours.
                  </p>
                </div>
                <Button
                  onClick={handleClaim}
                  disabled={actionBusy !== null}
                  className="shrink-0"
                >
                  {actionBusy === "claim" ? "Claiming..." : "Claim Request"}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {pinCode && (
                  <div className="rounded-2xl bg-[#09090B] p-5 text-white space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4 text-zinc-400" />
                        <span className="text-xs font-medium text-zinc-300">
                          Your 4-Digit Safety PIN
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyPin}
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedPin ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-2.5">
                      {pinCode.split("").map((digit, i) => (
                        <div
                          key={i}
                          className="flex h-14 items-center justify-center rounded-xl bg-white font-mono text-2xl font-bold tabular-nums text-[#09090B]"
                        >
                          {digit}
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      Share this code only when you meet your helper in person.
                    </p>
                  </div>
                )}
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actionBusy !== null}
                    onClick={handleCancel}
                  >
                    {actionBusy === "cancel" ? "Cancelling..." : "Cancel Request"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Claimed State */}
        {request.status === "claimed" && (
          <div className="space-y-4">
            {(isRequester || isHelper) && (
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/85 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#09090B]">
                    <Lock className="h-3.5 w-3.5 text-zinc-600" />
                    <span>Private Meetup Note</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {formatRemaining(request.claim_expires_at)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#09090B] whitespace-pre-line">
                  {meetupNote ?? "Meetup instructions unavailable."}
                </p>
                <p className="mt-2 text-[11px] text-zinc-500">
                  Claimed by {isHelper ? "you" : helperName}. Automatically
                  returns to the open feed if unconfirmed after 4 hours.
                </p>
              </div>
            )}

            {/* Requester Obsidian Safety Handoff Pass */}
            {isRequester && (
              <div className="rounded-2xl bg-[#09090B] p-5 text-white space-y-4 shadow-[0_20px_50px_-24px_rgba(9,9,11,0.45)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                      Safety Handoff Pass
                    </p>
                    <p className="mt-1 text-xs text-zinc-300">
                      Share this PIN with {helperName} only when you meet in person.
                    </p>
                  </div>
                  {pinCode && (
                    <button
                      type="button"
                      onClick={handleCopyPin}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/15 transition-colors cursor-pointer"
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
                      className="flex h-16 items-center justify-center rounded-xl bg-white font-mono text-2xl font-bold tabular-nums text-[#09090B]"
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
                    className="rounded-lg bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15 disabled:opacity-50 cursor-pointer"
                  >
                    {actionBusy === "release" ? "Releasing..." : "Release Claim"}
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={handleCancel}
                    className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 transition-colors hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    {actionBusy === "cancel" ? "Cancelling..." : "Cancel Request"}
                  </button>
                </div>
              </div>
            )}

            {/* Helper 4-Slot input-otp Safety PIN Verification */}
            {isHelper && (
              <form
                onSubmit={handleVerifyPin}
                noValidate
                className="rounded-2xl border border-zinc-200 bg-zinc-50/75 p-5 text-center space-y-4"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#09090B]">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" />
                    <span>Enter Requester&apos;s 4-Digit Safety PIN</span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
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
                  <p className="text-xs font-medium text-amber-800">
                    {pinFeedback}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={actionBusy !== null || pinInput.length !== 4}
                  className="w-full"
                >
                  {actionBusy === "verify"
                    ? "Verifying..."
                    : "Complete Handoff"}
                </Button>

                <div className="pt-1">
                  <button
                    type="button"
                    disabled={actionBusy !== null}
                    onClick={handleRelease}
                    className="text-xs font-medium text-zinc-500 transition-colors hover:text-[#09090B] disabled:opacity-50 cursor-pointer"
                  >
                    {actionBusy === "release"
                      ? "Releasing..."
                      : "Can't make it? Release Claim"}
                  </button>
                </div>
              </form>
            )}

            {!isRequester && !isHelper && (
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600">
                This request is currently claimed by another classmate.
              </div>
            )}
          </div>
        )}

        {/* Completed Summary */}
        {request.status === "completed" && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                Handoff Completed
              </p>
              <p className="text-xs text-emerald-900 mt-0.5">
                Confirmed with the 4-digit Safety PIN. Private meetup details are
                now closed.
              </p>
            </div>
          </div>
        )}

        {/* Cancelled / Expired Summary */}
        {(request.status === "cancelled" || isExpired) && (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 flex items-center gap-3">
            <XCircle className="h-5 w-5 text-zinc-500 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#09090B]">
                {request.status === "cancelled"
                  ? "Request Cancelled"
                  : "Request Expired"}
              </p>
              <p className="text-xs text-zinc-500 mt-0.5">
                This request is no longer active on the campus feed.
              </p>
            </div>
          </div>
        )}
      </motion.div>
    </AppShell>
  );
}

export default function RequestDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F5F5F7] flex items-center justify-center px-4">
          <div className="text-sm text-zinc-500">Loading request...</div>
        </div>
      }
    >
      <RequestDetailContent />
    </Suspense>
  );
}
