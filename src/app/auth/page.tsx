"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { OTPInput, SlotProps } from "input-otp";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Eye,
  EyeOff,
  Undo2,
  Zap,
} from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { ensureProfileExists } from "@/lib/ensure-profile";
import { isValidEmailAddress } from "@/lib/campus-lookup";
import {
  DEFAULT_PREVIEW_PROFILE,
  getSessionMarker,
  hasLiveBackend,
  inferPreviewCampusFromEmail,
  loadPreviewProfile,
  markSignedIn,
  markSignedOut,
  previewDelay,
  savePreviewProfile,
} from "@/lib/preview-store";
import {
  buildAuthModeUrl,
  resolveRouteAccess,
  sanitizeNextPath,
} from "@/lib/navigation-guard";
import { SchoolPreview } from "@/lib/types";
import { LegalDocKey } from "@/lib/legal-content";
import { LegalModal } from "@/components/LegalModal";
import { markOnboardingTourPending } from "@/lib/onboarding-tour";
import {
  hasTurnstileEnabled,
  TurnstileWidget,
} from "@/components/TurnstileWidget";
import { UTurnSpinner } from "@/components/UTurnSpinner";

type AuthMode = "signin" | "signup";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

function GoogleGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function OtpDigitSlot({ char, isActive, hasFakeCaret }: SlotProps) {
  return (
    <div
      className={`relative flex h-[54px] w-[44px] sm:h-[58px] sm:w-[48px] items-center justify-center rounded-2xl border-[1.5px] bg-white font-mono text-[22px] font-bold tabular-nums text-[#0D0D0D] transition-[border-color,box-shadow,transform] duration-150 ${
        isActive
          ? "border-[#111111] ring-4 ring-[#D8F944]/60 scale-[1.03]"
          : char
            ? "border-[#111111]/40"
            : "border-[#DDD8D0]"
      }`}
    >
      {char ?? ""}
      {hasFakeCaret && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="h-5 w-[2px] rounded-full bg-[#111111] animate-pulse" />
        </span>
      )}
    </div>
  );
}

function VerifyEnvelopeIcon() {
  return (
    <svg
      viewBox="0 0 88 76"
      className="mx-auto h-[66px] w-[76px] select-none"
      fill="none"
      aria-hidden="true"
    >
      {/* Tilted red-orange envelope */}
      <g transform="rotate(-10 42 44)">
        <rect
          x="10"
          y="23"
          width="60"
          height="40"
          rx="7"
          fill="#FF4B1F"
          stroke="#111111"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <path
          d="M12 27L40 46L68 27"
          stroke="#111111"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13 60L30 43M67 60L50 43"
          stroke="#111111"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>
      {/* Main lime sparkle star */}
      <path
        d="M61 6C62.2 15.6 66.2 19.6 76 21C66.2 22.4 62.2 26.4 61 36C59.8 26.4 55.8 22.4 46 21C55.8 19.6 59.8 15.6 61 6Z"
        fill="#D8F944"
        stroke="#111111"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Tiny top-left lime sparkle */}
      <path
        d="M44 4C44.5 7.4 45.9 8.8 49.4 9.3C45.9 9.8 44.5 11.2 44 14.6C43.5 11.2 42.1 9.8 38.6 9.3C42.1 8.8 43.5 7.4 44 4Z"
        fill="#D8F944"
        stroke="#111111"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function getFriendlyAuthError(code?: string, message?: string): string {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email or password does not match an active account.";
    case "EMAIL_NOT_VERIFIED":
      return "Verify your email first using the link sent to your inbox.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account already exists with this email. Try signing in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Use at least 8 characters for your password.";
    case "over_request_rate_limit":
      return "Too many email requests. Wait one minute before trying again.";
    case "access_denied":
      return "Google sign-in was cancelled. Try again whenever you're ready.";
    case "PROVIDER_NOT_FOUND":
    case "provider_not_found":
      return "Google sign-in is currently unavailable. Please use email instead.";
    default: {
      const lower = (message ?? "").toLowerCase();
      if (lower.includes("failed to fetch") || lower.includes("network")) {
        return "Unable to reach the authentication server. Check your connection and retry.";
      }
      if (lower.includes("timeout")) {
        return "The request timed out. Please try again.";
      }
      if (lower.includes("rate limit") || lower.includes("too many")) {
        return "Too many attempts right now. Please wait a minute before trying again.";
      }
      if (lower.includes("provider") && lower.includes("not")) {
        return "Google sign-in is currently unavailable. Please use email instead.";
      }
      if (lower.includes("expired")) {
        return "That link or session has expired. Please try again.";
      }
      return "Something went wrong. Please try again.";
    }
  }
}

function isSafeRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function AuthCardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode: AuthMode =
    searchParams.get("mode") === "signup" ? "signup" : "signin";
  const pendingVerify = searchParams.get("verify") === "pending";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [step, setStep] = useState<"form" | "verify">(
    pendingVerify ? "verify" : "form"
  );
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [liveSchoolPreview, setLiveSchoolPreview] = useState<{
    email: string;
    preview: SchoolPreview;
  } | null>(null);
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocKey | null>(null);
  const [verifyAction, setVerifyAction] = useState<"check" | "resend" | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [redirectingAway, setRedirectingAway] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [formInstanceKey, setFormInstanceKey] = useState(0);
  const formRef = useRef<HTMLFormElement | null>(null);

  const urlModeParam = searchParams.get("mode");
  const urlVerifyParam = searchParams.get("verify");
  const urlNextParam = searchParams.get("next");
  const safeNextPath = sanitizeNextPath(urlNextParam);

  const resetAuthInputs = useCallback(() => {
    setDisplayName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setAcceptedLegal(false);
    setLiveSchoolPreview(null);
    setTurnstileToken(null);
    setTurnstileResetKey((k) => k + 1);
    setFormInstanceKey((k) => k + 1);
    formRef.current?.reset();
  }, []);

  useLayoutEffect(() => {
    if (!hasLiveBackend() && getSessionMarker() === "signed_in") {
      window.location.replace(safeNextPath);
    }
  }, [safeNextPath]);

  const [prevUrlMode, setPrevUrlMode] = useState(urlModeParam);
  const [prevUrlVerify, setPrevUrlVerify] = useState(urlVerifyParam);
  if (urlModeParam !== prevUrlMode || urlVerifyParam !== prevUrlVerify) {
    setPrevUrlMode(urlModeParam);
    setPrevUrlVerify(urlVerifyParam);
    const nextMode: AuthMode = urlModeParam === "signup" ? "signup" : "signin";
    setMode(nextMode);
    if (urlVerifyParam === "pending") {
      setStep("verify");
    } else {
      setStep("form");
    }
    setPassword("");
    setShowPassword(false);
    setAcceptedLegal(false);
  }

  useEffect(() => {
    if (searchParams.get("reason") === "inactive") {
      toast.info("Signed out after inactivity. Please sign in again.");
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete("reason");
      window.history.replaceState({}, "", nextUrl.pathname + nextUrl.search);
    }
  }, [searchParams]);

  useEffect(() => {
    const oauthError = searchParams.get("error");
    const oauthErrorDesc = searchParams.get("error_description");
    if (!oauthError && !oauthErrorDesc) return;
    const errCode = (oauthError ?? "").toUpperCase();
    const errDesc = (oauthErrorDesc ?? "").toLowerCase();
    if (
      errCode === "TOKEN_EXPIRED" ||
      errCode === "INVALID_TOKEN" ||
      errDesc.includes("expired")
    ) {
      window.location.replace("/expired");
      return;
    }
    toast.error(
      getFriendlyAuthError(oauthError ?? undefined, oauthErrorDesc ?? undefined)
    );
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete("error");
    nextUrl.searchParams.delete("error_description");
    window.history.replaceState({}, "", nextUrl.pathname + nextUrl.search);
  }, [searchParams]);

  useEffect(() => {
    let active = true;

    async function redirectIfAuthenticated() {
      const marker = getSessionMarker();

      if (!hasLiveBackend()) {
        const decision = resolveRouteAccess({
          routeKind: "auth",
          hasLiveBackend: false,
          sessionMarker: marker,
          hasUser: false,
          emailVerified: false,
          nextParam: urlNextParam,
        });
        if (!decision.allow && decision.redirectTo && active) {
          setRedirectingAway(true);
          window.location.replace(decision.redirectTo);
        }
        return;
      }

      try {
        const backend = getBackendClient();
        const { data } = await backend.auth.getSession();
        const user = data?.session?.user;
        if (!active) return;

        const decision = resolveRouteAccess({
          routeKind: "auth",
          hasLiveBackend: true,
          sessionMarker: marker,
          hasUser: Boolean(user),
          emailVerified: user?.emailVerified === true,
          nextParam: urlNextParam,
        });

        if (decision.requireVerifyStep && user) {
          if (user.email) setEmail(user.email);
          setPassword("");
          setShowPassword(false);
          setStep("verify");
          return;
        }

        if (!decision.allow && decision.redirectTo && user) {
          setRedirectingAway(true);
          const { created } = await ensureProfileExists(backend, user);
          if (created) {
            markOnboardingTourPending();
          }
          markSignedIn();
          if (!active) return;
          window.location.replace(decision.redirectTo);
          return;
        }

        if (!user && urlVerifyParam === "pending") {
          setStep("form");
          router.replace(buildAuthModeUrl(urlModeParam === "signup" ? "signup" : "signin", urlNextParam), {
            scroll: false,
          });
        }
      } catch {
        // Stay on auth page when session check fails offline
      }
    }

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        resetAuthInputs();
      }
      void redirectIfAuthenticated();
    };
    const handlePopState = () => {
      resetAuthInputs();
      void redirectIfAuthenticated();
    };
    const handlePageHide = () => {
      resetAuthInputs();
    };
    const handleFocus = () => {
      void redirectIfAuthenticated();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "goodturn_session_state_v1" && e.newValue === "signed_in") {
        void redirectIfAuthenticated();
      }
    };

    void redirectIfAuthenticated();
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("storage", handleStorage);
    return () => {
      active = false;
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("storage", handleStorage);
    };
  }, [resetAuthInputs, router, urlModeParam, urlNextParam, urlVerifyParam]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const localSchoolPreview: SchoolPreview | null = useMemo(() => {
    if (mode !== "signup" && step !== "verify") return null;
    const trimmed = email.trim().toLowerCase();
    if (!isValidEmailAddress(trimmed)) return null;
    if (!hasLiveBackend()) {
      const inferred = inferPreviewCampusFromEmail(trimmed);
      return {
        matched: inferred.matched,
        is_sandbox: inferred.isSandbox,
        school_name: inferred.schoolName,
      };
    }
    return null;
  }, [email, mode, step]);

  const normalizedInputEmail = email.trim().toLowerCase();
  const schoolPreview =
    localSchoolPreview ??
    (isValidEmailAddress(normalizedInputEmail) &&
    liveSchoolPreview &&
    liveSchoolPreview.email === normalizedInputEmail
      ? liveSchoolPreview.preview
      : null);

  useEffect(() => {
    if ((mode !== "signup" && step !== "verify") || !hasLiveBackend()) return;

    const trimmed = email.trim().toLowerCase();
    if (!isValidEmailAddress(trimmed)) return;

    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const backend = getBackendClient();
        const { data } = await backend.rpc("preview_school_for_email", {
          p_email: trimmed,
        });
        if (active && data) {
          setLiveSchoolPreview({
            email: trimmed,
            preview: data as SchoolPreview,
          });
        }
      } catch {
        // Non-blocking preview hint
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [email, mode, step]);

  function handleModeSwitch(nextMode: AuthMode) {
    if (submitting || mode === nextMode) return;
    setMode(nextMode);
    setDisplayName("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setLiveSchoolPreview(null);
    setAcceptedLegal(false);
    setTurnstileToken(null);
    setTurnstileResetKey((k) => k + 1);
    setFormInstanceKey((k) => k + 1);
    formRef.current?.reset();
    router.replace(buildAuthModeUrl(nextMode, urlNextParam), {
      scroll: false,
    });
  }

  async function routeAfterSignIn(
    userId: string,
    fallbackName?: string,
    userEmail?: string | null
  ) {
    const backend = getBackendClient();
    const { created } = await ensureProfileExists(backend, {
      id: userId,
      name: fallbackName,
      email: userEmail,
      emailVerified: true,
    });
    if (created) {
      markOnboardingTourPending();
    }
    markSignedIn();
    setRedirectingAway(true);
    window.location.replace(safeNextPath);
  }

  async function handleGoogleSignIn() {
    if (submitting || googleLoading) return;
    if (mode === "signup" && !acceptedLegal) {
      toast.error(
        "Please agree to the Terms of Service and Privacy Policy first."
      );
      return;
    }

    if (!hasLiveBackend()) {
      setGoogleLoading(true);
      await previewDelay(900);
      const existing = loadPreviewProfile();
      savePreviewProfile({
        ...existing,
        schoolName: "Demo Campus",
        isSandbox: true,
      });
      markSignedIn();
      setGoogleLoading(false);
      setRedirectingAway(true);
      toast.success("Signed in with Demo Campus (local preview mode)");
      window.location.replace(safeNextPath);
      return;
    }

    setGoogleLoading(true);
    try {
      const backend = getBackendClient();
      const isHttps = window.location.protocol === "https:";
      const { data, error } = await backend.auth.signIn.social({
        provider: "google",
        ...(isHttps
          ? { callbackURL: `${window.location.origin}${safeNextPath}` }
          : {}),
      });

      if (error) {
        toast.error(
          getFriendlyAuthError(
            (error as { code?: string }).code,
            error.message
          )
        );
        return;
      }

      if (!data?.url || !isSafeRedirectUrl(data.url)) {
        toast.error(
          "Could not start Google sign-in right now. Please try again or use email."
        );
        return;
      }

      window.location.assign(data.url);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not start Google sign-in.";
      toast.error(getFriendlyAuthError(undefined, message));
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (mode === "signup" && !acceptedLegal) {
      toast.error(
        "Please agree to the Terms of Service and Privacy Policy first."
      );
      return;
    }

    if (hasTurnstileEnabled()) {
      if (!turnstileToken) {
        toast.error("Please complete the human verification check.");
        return;
      }
      try {
        const cfRes = await fetch("/api/turnstile/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: turnstileToken }),
        });
        const cfData = (await cfRes.json()) as { ok?: boolean; error?: string };
        if (!cfRes.ok || !cfData.ok) {
          setTurnstileToken(null);
          setTurnstileResetKey((k) => k + 1);
          toast.error(cfData.error || "Security check failed. Try again.");
          return;
        }
        // Turnstile tokens are single-use; clear and reset so retries get a fresh token.
        setTurnstileToken(null);
        setTurnstileResetKey((k) => k + 1);
      } catch {
        setTurnstileToken(null);
        setTurnstileResetKey((k) => k + 1);
        toast.error("Could not verify security check. Please retry.");
        return;
      }
    }

    if (!hasLiveBackend()) {
      setSubmitting(true);
      await previewDelay(900);
      const normalizedEmail = email.trim().toLowerCase() || DEFAULT_PREVIEW_PROFILE.email;
      const inferredCampus = inferPreviewCampusFromEmail(normalizedEmail);
      const cleanedHandle = displayName.trim().replace(/^@+/, "");
      const existing = loadPreviewProfile();
      if (mode === "signup") {
        savePreviewProfile({
          ...existing,
          fullName: cleanedHandle || existing.fullName || DEFAULT_PREVIEW_PROFILE.fullName,
          handle: cleanedHandle
            ? cleanedHandle.toLowerCase().replace(/[^a-z0-9.]+/g, "")
            : existing.handle || DEFAULT_PREVIEW_PROFILE.handle,
          email: normalizedEmail,
          schoolName: inferredCampus.schoolName,
          isSandbox: inferredCampus.isSandbox,
        });
        setEmail(normalizedEmail);
        setPassword("");
        setShowPassword(false);
        setStep("verify");
        setResendCooldown(60);
        setSubmitting(false);
        toast.success("Preview mode — check the verification screen.");
        return;
      }
      savePreviewProfile({
        ...existing,
        email: normalizedEmail,
        schoolName: inferredCampus.schoolName,
        isSandbox: inferredCampus.isSandbox,
      });
      markSignedIn();
      setSubmitting(false);
      setRedirectingAway(true);
      toast.success("Signed in (local preview mode)");
      window.location.replace(safeNextPath);
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmailAddress(normalizedEmail)) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (mode === "signin" && password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const backend = getBackendClient();

      if (mode === "signup") {
        // Send ONLY the 6-digit OTP email (avoids Amplify sending a second verification link email
        // and avoids signIn.emailOtp wiping a password set via signUp.email).
        const { error } = await backend.auth.emailOtp.sendVerificationOtp({
          email: normalizedEmail,
        });

        if (error) {
          toast.error(
            getFriendlyAuthError(
              (error as { code?: string }).code,
              error.message
            )
          );
          return;
        }

        setEmail(normalizedEmail);
        setPassword("");
        setShowPassword(false);
        setOtpCode("");
        setStep("verify");
        setResendCooldown(60);
        toast.success("6-digit code sent. Check your inbox.");
        return;
      }

      const { data, error } = await backend.auth.signIn.email({
        email: normalizedEmail,
        password,
      });

      if (error) {
        const errCode = (error as { code?: string }).code;
        toast.error(getFriendlyAuthError(errCode, error.message));
        if (errCode === "EMAIL_NOT_VERIFIED") {
          setEmail(normalizedEmail);
          setPassword("");
          setShowPassword(false);
          setOtpCode("");
          await backend.auth.emailOtp
            .sendVerificationOtp({ email: normalizedEmail })
            .catch(() => undefined);
          setStep("verify");
          setResendCooldown(60);
        }
        return;
      }

      const userId =
        data?.user?.id ??
        (await backend.auth.getSession()).data?.session?.user?.id;

      if (!userId) {
        toast.error("Sign-in succeeded, but no active session was found.");
        return;
      }

      await routeAfterSignIn(
        userId,
        data?.user?.name || normalizedEmail.split("@")[0],
        data?.user?.email || normalizedEmail
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (resendCooldown > 0 || submitting || !email.trim()) return;
    if (!hasLiveBackend()) {
      setSubmitting(true);
      setVerifyAction("resend");
      await previewDelay(850);
      setSubmitting(false);
      setVerifyAction(null);
      toast.success("Verification link resent (local preview mode).");
      setResendCooldown(60);
      return;
    }
    setSubmitting(true);
    setVerifyAction("resend");

    try {
      const backend = getBackendClient();
      const { error } = await backend.auth.emailOtp.sendVerificationOtp({
        email: email.trim().toLowerCase(),
      });

      if (error) {
        toast.error(
          getFriendlyAuthError(
            (error as { code?: string }).code,
            error.message
          )
        );
        return;
      }

      toast.success("Fresh 6-digit code sent.");
      setResendCooldown(60);
    } finally {
      setSubmitting(false);
      setVerifyAction(null);
    }
  }

  async function handleVerifyOtp(codeOverride?: string) {
    const code = (codeOverride ?? otpCode).replace(/\D/g, "").slice(0, 6);
    if (submitting || code.length !== 6) return;

    if (!hasLiveBackend()) {
      setSubmitting(true);
      setVerifyAction("check");
      await previewDelay(700);
      markSignedIn();
      markOnboardingTourPending();
      setSubmitting(false);
      setVerifyAction(null);
      setRedirectingAway(true);
      toast.success("Verified (local preview mode)");
      window.location.replace(safeNextPath);
      return;
    }

    setSubmitting(true);
    setVerifyAction("check");
    try {
      const backend = getBackendClient();
      const normalizedEmail = email.trim().toLowerCase();
      const { data, error } = await backend.auth.signIn.emailOtp({
        email: normalizedEmail,
        otp: code,
      });

      if (error) {
        setOtpCode("");
        toast.error(
          getFriendlyAuthError(
            (error as { code?: string }).code,
            error.message || "That code didn't match or expired."
          )
        );
        return;
      }

      const userId =
        data?.user?.id ??
        (await backend.auth.getSession()).data?.session?.user?.id;

      if (!userId) {
        toast.error("Verified, but could not start your session. Please sign in.");
        return;
      }

      markOnboardingTourPending();
      await routeAfterSignIn(
        userId,
        data?.user?.name || normalizedEmail.split("@")[0],
        data?.user?.email || normalizedEmail
      );
    } catch {
      setOtpCode("");
      toast.error("Could not verify that code. Try again.");
    } finally {
      setSubmitting(false);
      setVerifyAction(null);
    }
  }

  const isSignUp = mode === "signup";
  const isVerify = step === "verify";
  const consentBlocked = isSignUp && !acceptedLegal;
  const mailHref = email.trim().toLowerCase().endsWith("@gmail.com")
    ? "https://mail.google.com"
    : "mailto:";
  const isExternalMail = mailHref.startsWith("https://");

  if (redirectingAway) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#F8F7F3] text-[#111111]">
        <UTurnSpinner size="lg" label="Opening your campus feed" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F8F7F3] text-[#111111] grid grid-cols-1 lg:grid-cols-2 font-[family-name:var(--font-body)]">
      {/* Left column: Brand + clean centered auth form */}
      <div className="relative flex min-h-screen flex-col px-6 py-6 sm:px-10 sm:py-8 lg:px-14">
        {/* Top-left wordmark */}
        <header className="shrink-0">
          <Link
            href="/"
            aria-label="GoodTurn home"
            className="inline-flex items-center transition-opacity hover:opacity-80"
          >
            <img
              src="/assets/brand/goodturn-wordmark.png"
              alt="GoodTurn"
              className="h-[22px] w-auto object-contain sm:h-[24px]"
            />
          </Link>
        </header>

        {/* Centered form stack */}
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[390px]">
            <AnimatePresence mode="wait" initial={false}>
              {step === "form" ? (
                <motion.div
                  key={`auth-form-${mode}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  {/* Acid lime pill badge */}
                  <div className="flex justify-center">
                    <span className="inline-flex items-center rounded-full bg-[#D8F944] px-3.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#111111]">
                      {isSignUp ? "Join the loop" : "Pass it on"}
                    </span>
                  </div>

                  {/* Display heading */}
                  <h1 className="mt-4 text-center text-[36px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[#0D0D0D] sm:text-[42px]">
                    {isSignUp ? (
                      <>
                        Start your
                        <br />
                        karma streak.
                      </>
                    ) : (
                      <>
                        Back for more
                        <br />
                        good karma?
                      </>
                    )}
                  </h1>

                  <p className="mt-3 text-center text-[14.5px] leading-[1.45] text-[#59534E]">
                    {isSignUp
                      ? "Create an account to ask for favors or help people nearby."
                      : "Sign in to claim favors or drop a quick request nearby."}
                  </p>

                  {/* Outlined Google button (gated by consent on signup) */}
                  <button
                    type="button"
                    disabled={submitting || googleLoading || consentBlocked}
                    aria-disabled={submitting || googleLoading || consentBlocked}
                    onClick={handleGoogleSignIn}
                    className={`mt-7 flex h-[48px] w-full items-center justify-center gap-2.5 rounded-full border-[1.5px] px-5 text-[14.5px] font-semibold transition-[background-color,border-color,color,transform,opacity] duration-150 ${
                      consentBlocked
                        ? "border-[#DDD8D0] bg-[#ECEAE4] text-[#8E8780] cursor-not-allowed"
                        : "border-[#111111] bg-white text-[#111111] hover:bg-[#F3F1EC] active:scale-[0.985] cursor-pointer disabled:opacity-65"
                    }`}
                  >
                    {!googleLoading && <GoogleGlyph />}
                    <span>
                      {googleLoading
                        ? "Connecting"
                        : isSignUp
                          ? "Sign up with Google"
                          : "Continue with Google"}
                    </span>
                  </button>

                  {/* Divider */}
                  <div className="my-5 flex items-center gap-3">
                    <span className="h-px flex-1 bg-[#E4E0D8]" />
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#59534E]">
                      {isSignUp ? "Or create with email" : "Or with email"}
                    </span>
                    <span className="h-px flex-1 bg-[#E4E0D8]" />
                  </div>

                  {/* Email/Password form */}
                  <form
                    key={formInstanceKey}
                    ref={formRef}
                    onSubmit={handleSubmit}
                    autoComplete="off"
                    noValidate
                    className="space-y-3.5"
                  >
                    {isSignUp && (
                      <div>
                        <label
                          htmlFor="auth-handle"
                          className="block text-[13px] font-semibold text-[#1C1A19]"
                        >
                          Display name / Handle
                        </label>
                        <input
                          id="auth-handle"
                          type="text"
                          autoComplete="off"
                          disabled={submitting}
                          maxLength={80}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="@alex.moves"
                          className="mt-1.5 h-[46px] w-full rounded-xl border border-[#DDD8D0] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#9C968F] transition-[border-color,box-shadow] duration-150 focus:border-[#0D0D0D] focus:outline-none focus:ring-2 focus:ring-[#0D0D0D]/10 disabled:opacity-60"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block text-[13px] font-semibold text-[#1C1A19]"
                      >
                        Email address
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        autoComplete="off"
                        disabled={submitting}
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="mt-1.5 h-[46px] w-full rounded-xl border border-[#DDD8D0] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#9C968F] transition-[border-color,box-shadow] duration-150 focus:border-[#0D0D0D] focus:outline-none focus:ring-2 focus:ring-[#0D0D0D]/10 disabled:opacity-60"
                      />
                      {isSignUp && schoolPreview && (
                        <p
                          className={`mt-1.5 text-[12px] ${
                            schoolPreview.matched
                              ? "font-semibold text-[#16A34A]"
                              : "text-[#59534E]"
                          }`}
                        >
                          {schoolPreview.matched
                            ? schoolPreview.school_name.includes(".") &&
                              !schoolPreview.school_name.includes(" ")
                              ? `Academic email detected (${schoolPreview.school_name})`
                              : `Campus detected: ${schoolPreview.school_name}`
                            : "Not in the university list — joins Demo Campus"}
                        </p>
                      )}
                    </div>

                    {!isSignUp && (
                      <div>
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="auth-password"
                            className="block text-[13px] font-semibold text-[#1C1A19]"
                          >
                            Password
                          </label>
                          <button
                            type="button"
                            disabled={submitting || !email.trim()}
                            onClick={async () => {
                              const normalized = email.trim().toLowerCase();
                              if (!isValidEmailAddress(normalized)) {
                                toast.error("Enter your email first to receive a code.");
                                return;
                              }
                              setSubmitting(true);
                              try {
                                if (hasLiveBackend()) {
                                  const { error } = await getBackendClient().auth.emailOtp.sendVerificationOtp({
                                    email: normalized,
                                  });
                                  if (error) {
                                    toast.error(
                                      getFriendlyAuthError(
                                        (error as { code?: string }).code,
                                        error.message
                                      )
                                    );
                                    return;
                                  }
                                }
                                setEmail(normalized);
                                setPassword("");
                                setShowPassword(false);
                                setOtpCode("");
                                setStep("verify");
                                setResendCooldown(60);
                                toast.success("6-digit code sent. Check your inbox.");
                              } finally {
                                setSubmitting(false);
                              }
                            }}
                            className="text-[12px] font-medium text-[#59534E] hover:text-[#111111] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Send 6-digit code
                          </button>
                        </div>
                        <div className="relative mt-1.5">
                          <input
                            id="auth-password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            disabled={submitting}
                            required
                            minLength={8}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="h-[46px] w-full rounded-xl border border-[#DDD8D0] bg-white px-3.5 pr-11 text-[14px] text-[#111111] placeholder:text-[#78716A] transition-[border-color,box-shadow] duration-150 focus:border-[#0D0D0D] focus:outline-none focus:ring-2 focus:ring-[#0D0D0D]/10 disabled:opacity-60"
                          />
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={
                              showPassword ? "Hide password" : "Show password"
                            }
                            className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-[#59534E] transition-colors hover:bg-[#F3F1EC] hover:text-[#111111] disabled:pointer-events-none cursor-pointer"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {isSignUp && (
                      <div className="flex items-start gap-2.5 pt-1">
                        <input
                          id="auth-legal-consent"
                          type="checkbox"
                          checked={acceptedLegal}
                          onChange={(e) => setAcceptedLegal(e.target.checked)}
                          disabled={submitting || googleLoading}
                          className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded-[5px] border-[1.5px] border-[#8E8780] accent-[#D6360D] cursor-pointer disabled:opacity-60"
                        />
                        <label
                          htmlFor="auth-legal-consent"
                          className="text-[12.5px] leading-[1.45] text-[#59534E] cursor-pointer select-none"
                        >
                          By creating an account, you agree to our{" "}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setActiveLegalDoc("terms");
                            }}
                            className="font-semibold text-[#D6360D] underline underline-offset-2 hover:text-[#BD2E0A] cursor-pointer"
                          >
                            Terms of Service
                          </button>{" "}
                          and{" "}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              setActiveLegalDoc("privacy");
                            }}
                            className="font-semibold text-[#D6360D] underline underline-offset-2 hover:text-[#BD2E0A] cursor-pointer"
                          >
                            Privacy Policy
                          </button>
                          , and confirm you are at least 16 years old.
                        </label>
                      </div>
                    )}

                    <TurnstileWidget
                      resetKey={turnstileResetKey}
                      onTokenChange={setTurnstileToken}
                    />

                    <button
                      type="submit"
                      disabled={submitting || googleLoading || consentBlocked}
                      aria-disabled={submitting || googleLoading || consentBlocked}
                      className={`mt-2 flex h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-[background-color,color,box-shadow,transform] duration-150 ${
                        consentBlocked
                          ? "bg-[#E2DFD9] text-[#8E8780] shadow-none cursor-not-allowed"
                          : "bg-[#D6360D] text-white shadow-[0_12px_26px_-12px_rgba(214,54,13,0.62)] hover:bg-[#BD2E0A] active:scale-[0.98] disabled:opacity-70 cursor-pointer"
                      }`}
                    >
                      <span>
                        {submitting
                          ? isSignUp
                            ? "Claimed"
                            : "Rolling in"
                          : isSignUp
                            ? "Claim my spot"
                            : "Let's roll"}
                      </span>
                      {!submitting && <ArrowRight className="h-4 w-4" />}
                    </button>
                  </form>

                  {/* Switch mode link */}
                  <p className="mt-5 text-center text-[13.5px] text-[#59534E]">
                    {isSignUp ? (
                      <>
                        Already in the loop?{" "}
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleModeSwitch("signin")}
                          className="font-semibold text-[#D6360D] underline underline-offset-2 hover:text-[#BD2E0A] cursor-pointer"
                        >
                          Sign in
                        </button>
                      </>
                    ) : (
                      <>
                        New here?{" "}
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleModeSwitch("signup")}
                          className="font-semibold text-[#D6360D] underline underline-offset-2 hover:text-[#BD2E0A] cursor-pointer"
                        >
                          Create an account
                        </button>
                      </>
                    )}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="auth-verify"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="text-center"
                >
                  <VerifyEnvelopeIcon />

                  {/* Acid lime pill badge */}
                  <div className="mt-4 flex justify-center">
                    <span className="inline-flex items-center rounded-full bg-[#D8F944] px-3.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#111111]">
                      One-time code
                    </span>
                  </div>

                  <h1 className="mt-4 text-[34px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[#0D0D0D] sm:text-[40px]">
                    Check your inbox.
                  </h1>
                  <p className="mt-2.5 text-[14.5px] leading-[1.5] text-[#5C5855]">
                    6 digits sent to{" "}
                    <span className="font-semibold text-[#111111]">
                      {email || "you@domain.com"}
                    </span>
                    .
                  </p>
                  <p className="mt-1 text-[12px] text-[#7D7873]">
                    Expires in 5 min · Check spam if it takes a minute.
                  </p>

                  {/* 6-digit OTP input */}
                  <div className="mt-7 flex justify-center">
                    <OTPInput
                      maxLength={6}
                      value={otpCode}
                      disabled={submitting}
                      autoFocus
                      onChange={(val) => {
                        const digits = val.replace(/\D/g, "").slice(0, 6);
                        setOtpCode(digits);
                        if (digits.length === 6) {
                          void handleVerifyOtp(digits);
                        }
                      }}
                      render={({ slots }) => (
                        <div className="flex items-center gap-2 sm:gap-2.5">
                          {slots.map((slot, idx) => (
                            <OtpDigitSlot key={idx} {...slot} />
                          ))}
                        </div>
                      )}
                    />
                  </div>

                  {/* Primary Verify CTA */}
                  <button
                    type="button"
                    disabled={submitting || otpCode.length !== 6}
                    onClick={() => void handleVerifyOtp()}
                    className="mt-7 flex h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#D6360D] px-6 text-[15px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(214,54,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#BD2E0A] active:scale-[0.98] disabled:opacity-55 cursor-pointer"
                  >
                    <span>
                      {verifyAction === "check" ? "Verified" : "Verify and jump in"}
                    </span>
                    {verifyAction !== "check" && <ArrowRight className="h-4 w-4" />}
                  </button>

                  {/* Secondary Mail App CTA */}
                  <a
                    href={mailHref}
                    target={isExternalMail ? "_blank" : undefined}
                    rel={isExternalMail ? "noopener noreferrer" : undefined}
                    className="mt-3 flex h-[46px] w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#111111] bg-white px-5 text-[14px] font-semibold text-[#111111] transition-[background-color,transform] duration-150 hover:bg-[#F3F1EC] active:scale-[0.985]"
                  >
                    <span>Open mail app</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>

                  {/* Quiet single footer row */}
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[13px] text-[#59534E] tabular-nums">
                    {resendCooldown > 0 ? (
                      <span>Resend in {formatCountdown(resendCooldown)}</span>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting || !email.trim()}
                        onClick={handleResendVerification}
                        className="font-semibold text-[#111111] underline underline-offset-2 hover:text-[#D6360D] disabled:opacity-50 cursor-pointer"
                      >
                        {verifyAction === "resend" ? "Sent" : "Resend code"}
                      </button>
                    )}
                    <span aria-hidden="true" className="text-[#CBC4B9]">·</span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setStep("form");
                        setMode("signin");
                        setOtpCode("");
                        setPassword("");
                        setShowPassword(false);
                        router.replace(buildAuthModeUrl("signin", urlNextParam), {
                          scroll: false,
                        });
                      }}
                      className="font-medium hover:text-[#111111] disabled:opacity-50 cursor-pointer"
                    >
                      Sign in
                    </button>
                    <span aria-hidden="true" className="text-[#CBC4B9]">·</span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={async () => {
                        if (hasLiveBackend()) {
                          try {
                            await getBackendClient().auth.signOut();
                          } catch {
                            // Ignore sign-out errors when resetting verification step
                          }
                        }
                        markSignedOut();
                        setStep("form");
                        setOtpCode("");
                        setPassword("");
                        setShowPassword(false);
                        router.replace(buildAuthModeUrl("signup", urlNextParam), {
                          scroll: false,
                        });
                      }}
                      className="font-medium hover:text-[#111111] disabled:opacity-50 cursor-pointer"
                    >
                      Change email
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Right column: Dark editorial showcase card */}
      <div className="hidden lg:flex items-center justify-center p-5 xl:p-7">
        <div className="auth-showcase-card relative flex h-full min-h-[620px] max-h-[840px] w-full items-center justify-center overflow-hidden rounded-[32px] p-9 xl:p-11">
          <div className="relative h-full w-full max-w-[520px] max-h-[690px]">
            {/* Top-left floating sticker badge */}
            {isVerify ? (
              <div className="pointer-events-none absolute -left-7 top-6 z-20 flex h-[126px] w-[126px] items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_20px_42px_-12px_rgba(0,0,0,0.45)] xl:-left-9 xl:h-[142px] xl:w-[142px]">
                <img
                  src="/assets/brand/good-karma-sun-sticker.jpg"
                  alt="Good Karma smiling sun sticker"
                  className="h-[92%] w-[92%] -rotate-6 rounded-full object-contain mix-blend-multiply brightness-[1.03] contrast-[1.06] select-none"
                />
              </div>
            ) : (
              <div className="pointer-events-none absolute -left-8 top-10 z-20 flex h-[112px] w-[112px] items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_20px_42px_-12px_rgba(0,0,0,0.45)] xl:-left-10 xl:h-[126px] xl:w-[126px]">
                <img
                  src="/assets/brand/uturn-spark-sticker.jpg"
                  alt="GoodTurn spark"
                  className="animate-uturn-fire h-[86%] w-[86%] rounded-full object-contain mix-blend-multiply brightness-[1.04] contrast-[1.03] select-none"
                />
              </div>
            )}

            {/* Main squircle photo */}
            <div className="relative h-full w-full overflow-hidden rounded-[54px] bg-[#1E1A18] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.55)] xl:rounded-[66px]">
              {isVerify ? (
                <img
                  src="/assets/campus/student-inbox-notes.jpg"
                  alt="Smiling student checking her phone over study notes"
                  className="h-full w-full object-cover object-[50%_22%]"
                />
              ) : (
                <img
                  src="/assets/campus/friends-fixing-bicycle.jpg"
                  alt="Friends helping each other fix a bicycle outdoors"
                  className="h-full w-full object-cover object-[52%_38%]"
                />
              )}
            </div>

            {/* Bottom-left crisp white caption card */}
            <div className="absolute bottom-5 -left-3 z-20 rounded-2xl bg-white px-4 py-3 text-[13px] leading-[1.35] text-[#111111] shadow-[0_16px_38px_-14px_rgba(0,0,0,0.42)] xl:bottom-7 xl:-left-5">
              {isVerify ? (
                <>
                  <p className="font-medium">Real neighbors only.</p>
                  <p className="font-medium">Zero spam, ever.</p>
                </>
              ) : isSignUp ? (
                <>
                  <p className="font-medium">Real neighbors nearby.</p>
                  <p className="font-bold">4-digit PIN handoffs.</p>
                </>
              ) : (
                <>
                  <p className="font-medium">Small favors. Real people.</p>
                  <p className="font-medium">Zero awkwardness.</p>
                </>
              )}
            </div>

            {/* Bottom-right overlapping sticker & status card */}
            {isVerify ? (
              <div className="absolute bottom-14 -right-4 z-20 w-[282px] rounded-[24px] bg-white p-4 shadow-[0_24px_52px_-16px_rgba(0,0,0,0.48)] xl:bottom-16 xl:-right-6 xl:w-[300px] xl:p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D8F944] text-[#111111]">
                    <BadgeCheck className="h-6 w-6" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[15.5px] font-bold leading-tight tracking-[-0.02em] text-[#0D0D0D]">
                      Loop Verified
                    </p>
                    <p className="text-[12.5px] text-[#6E6964]">Just now</p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center gap-2">
                  <span className="inline-flex h-[32px] items-center justify-center rounded-full bg-[#D6360D] px-3.5 text-[12px] font-semibold text-white whitespace-nowrap">
                    Inbox unlocked
                  </span>
                  <span className="inline-flex h-[32px] items-center justify-center gap-1 rounded-full bg-[#F5F2EC] px-3 text-[12px] font-semibold text-[#111111] whitespace-nowrap">
                    <span>Loop Ready</span>
                    <Zap className="h-3.5 w-3.5 fill-[#D8F944] text-[#111111]" />
                  </span>
                </div>
              </div>
            ) : (
              <div className="absolute bottom-14 -right-4 z-20 w-[274px] rounded-[24px] bg-white p-4 shadow-[0_24px_52px_-16px_rgba(0,0,0,0.48)] xl:bottom-16 xl:-right-6 xl:w-[292px] xl:p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15.5px] font-bold leading-[1.18] tracking-[-0.02em] text-[#0D0D0D]">
                    Need a favor?
                    <br />
                    Pass it on
                  </p>

                  <div className="flex shrink-0 -space-x-1.5" aria-hidden="true">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D6360D] text-white ring-2 ring-white">
                      <Undo2 className="h-4 w-4 stroke-[2.5] rotate-180" />
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D8F944] text-[#111111] ring-2 ring-white">
                      <Zap className="h-4 w-4 fill-current" />
                    </span>
                    <span className="auth-checker-badge h-9 w-9 rounded-full ring-2 ring-white" />
                  </div>
                </div>

                <div className="mt-3.5 flex items-center gap-2">
                  <span className="inline-flex h-[34px] items-center justify-center rounded-full bg-[#D6360D] px-4 text-[12.5px] font-semibold text-white whitespace-nowrap">
                    {isSignUp ? "Got you" : "Pass a favor"}
                  </span>
                  <span className="inline-flex h-[34px] items-center justify-center gap-1 rounded-full bg-[#D8F944] px-3.5 text-[12.5px] font-bold text-[#111111] whitespace-nowrap">
                    <span>{isSignUp ? "PIN Safe" : "+1 GoodTurn"}</span>
                    <Zap className="h-3.5 w-3.5 fill-current" />
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <LegalModal
        docKey={activeLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
      />
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F8F7F3] text-sm font-medium text-[#59534E]">
          <UTurnSpinner size="lg" label="Loading sign-in" />
          <span>Loading sign-in...</span>
        </div>
      }
    >
      <AuthCardContent />
    </Suspense>
  );
}
