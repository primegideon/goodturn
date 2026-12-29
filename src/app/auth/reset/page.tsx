"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { ResetBackdropArt } from "@/components/ResetBackdropArt";
import { UTurnSpinner } from "@/components/UTurnSpinner";
import { getBackendClient } from "@/lib/backend";
import { getFriendlyErrorMessage } from "@/lib/errors";
import { isValidEmailAddress } from "@/lib/campus-lookup";
import { hasLiveBackend, previewDelay } from "@/lib/preview-store";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const RESEND_COOLDOWN_SEC = 60;

function PasswordResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const previewSent = searchParams.get("preview") === "sent";

  const [email, setEmail] = useState("");
  const [sentEmail, setSentEmail] = useState(
    previewSent ? "you@campus.edu" : ""
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [linkSent, setLinkSent] = useState(previewSent);
  const [resendCooldown, setResendCooldown] = useState(
    previewSent ? RESEND_COOLDOWN_SEC : 0
  );
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  async function sendResetRequest(targetEmail: string) {
    if (!hasLiveBackend()) {
      await previewDelay(450);
      toast.success("Preview mode: showing the inbox confirmation.");
      return true;
    }

    const { error } = await getBackendClient().auth.requestPasswordReset({
      email: targetEmail,
      redirectTo: `${window.location.origin}/auth/reset`,
    });
    if (error) {
      toast.error(getFriendlyErrorMessage(error));
      return false;
    }
    return true;
  }

  async function handleRequestReset(event: React.FormEvent) {
    event.preventDefault();
    if (submitLockRef.current || submitting) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmailAddress(normalizedEmail)) {
      toast.error("Enter a valid email address.");
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const ok = await sendResetRequest(normalizedEmail);
      if (!ok) return;
      setSentEmail(normalizedEmail);
      setLinkSent(true);
      setResendCooldown(RESEND_COOLDOWN_SEC);
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (
      submitLockRef.current ||
      submitting ||
      resendCooldown > 0 ||
      !sentEmail
    )
      return;
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const ok = await sendResetRequest(sentEmail);
      if (!ok) return;
      setResendCooldown(RESEND_COOLDOWN_SEC);
      if (hasLiveBackend()) {
        toast.success("Fresh reset link sent.");
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleSetPassword(event: React.FormEvent) {
    event.preventDefault();
    if (submitLockRef.current || submitting) return;
    if (!token) {
      toast.error("This password reset link is invalid or expired.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      if (!hasLiveBackend()) {
        await previewDelay(450);
        toast.success("Preview mode: password updated.");
        router.replace("/auth");
        return;
      }

      const { error } = await getBackendClient().auth.resetPassword({
        token,
        newPassword: password,
      });
      if (error) {
        toast.error(getFriendlyErrorMessage(error));
        return;
      }
      toast.success("Password updated. Sign in with your new password.");
      router.replace("/auth");
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-dvh w-full overflow-x-clip bg-[#FCFBF9] text-[#111111] font-[family-name:var(--font-body)]">
      {/* Crisp edge-to-edge unplugged cord & geometric line art backdrop */}
      <ResetBackdropArt />

      {/* Centered wordmark + bordered modal card floating above the grid */}
      <main className="pointer-events-none relative z-10 flex min-h-dvh flex-col items-center justify-center px-5 py-10 sm:px-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
          className="flex w-full max-w-[420px] flex-col items-center"
        >
          <Link
            href="/"
            aria-label="GoodTurn home"
            className="pointer-events-auto mb-6 inline-flex items-center transition-opacity hover:opacity-80 sm:mb-7"
          >
            <Image
              src="/assets/brand/goodturn-wordmark.png"
              width={797}
              height={148}
              priority
              alt="GoodTurn"
              className="h-[24px] w-auto object-contain sm:h-[27px]"
            />
          </Link>

          <div className="pointer-events-auto w-full rounded-[28px] border border-[#E3DFD6] bg-white/95 p-7 shadow-[0_24px_60px_-24px_rgba(17,17,17,0.14)] backdrop-blur-md sm:p-8">
            <AnimatePresence mode="wait">
              {token ? (
                <motion.div
                  key="set-password"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  <div className="flex justify-center">
                    <span className="inline-flex items-center rounded-full bg-[#D8FF3E] px-3.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#111111]">
                      Almost back in
                    </span>
                  </div>
                  <h1 className="mt-4 text-center text-balance text-[32px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#0D0D0D] sm:text-[36px]">
                    Pick a new password.
                  </h1>
                  <p className="mt-2.5 text-center text-[14.5px] leading-[1.5] text-[#4B4743]">
                    Use at least 8 characters—something easier to remember this time.
                  </p>

                  <form
                    onSubmit={handleSetPassword}
                    autoComplete="on"
                    className="mt-6 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="new-password"
                        className="block text-[13px] font-semibold text-[#1C1A19]"
                      >
                        New password
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          id="new-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          minLength={8}
                          required
                          disabled={submitting}
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          placeholder="••••••••"
                          className="h-[46px] w-full rounded-xl border border-[#D7D2C8] bg-white px-3.5 pr-11 text-[14px] text-[#111111] placeholder:text-[#78716A] transition-[border-color,box-shadow] duration-150 focus:border-[#0D0D0D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D]/10 disabled:opacity-60"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() =>
                            setShowPassword((previous) => !previous)
                          }
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#4B4743] transition-colors hover:bg-[#F3F1EC] hover:text-[#111111] disabled:pointer-events-none"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      aria-disabled={submitting}
                      className="mt-1 flex h-[46px] w-full cursor-pointer items-center justify-center rounded-full bg-[#E5390D] px-6 text-[14.5px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(229,57,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#C9300A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <span>{submitting ? "Updating password" : "Set new password"}</span>
                    </button>
                  </form>
                </motion.div>
              ) : linkSent ? (
                <motion.div
                  key="link-sent"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EASE_OUT }}
                  className="text-center"
                >
                  <motion.div
                    initial={{ opacity: 0, x: -16, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                    transition={{ duration: 0.45, ease: EASE_OUT }}
                    className="mx-auto -mt-2 mb-1 w-full max-w-[270px] bg-white sm:max-w-[295px]"
                  >
                    <Image
                      src="/assets/auth/reset-inbox-plane.jpg"
                      width={1104}
                      height={738}
                      priority
                      unoptimized
                      alt="Paper airplane launched with a tiny orange paperclip and a lime check sticker"
                      className="mx-auto block h-auto w-full select-none object-contain mix-blend-multiply"
                      draggable={false}
                    />
                  </motion.div>
                  <h1 className="text-[30px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#0D0D0D] sm:text-[34px]">
                    Check your inbox.
                  </h1>
                  <p
                    role="status"
                    className="mx-auto mt-2.5 max-w-[330px] text-[14.5px] leading-[1.55] text-[#4B4743]"
                  >
                    If an account matches{" "}
                    <span className="font-semibold text-[#111111]">
                      {sentEmail}
                    </span>
                    , a fresh reset link is on its way. Peek in spam just in case.
                  </p>

                  <div className="mt-6 flex flex-col gap-2.5">
                    <button
                      type="button"
                      disabled={submitting || resendCooldown > 0}
                      aria-disabled={submitting || resendCooldown > 0}
                      onClick={handleResend}
                      className="flex h-[46px] w-full cursor-pointer items-center justify-center rounded-full bg-[#111111] px-6 text-[14px] font-semibold text-[#D8FF3E] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55 tabular-nums"
                    >
                      <span>
                        {submitting
                          ? "Sending link"
                          : resendCooldown > 0
                            ? `Resend link in ${resendCooldown}s`
                            : "Resend link"}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      aria-disabled={submitting}
                      onClick={() => {
                        setLinkSent(false);
                        setResendCooldown(0);
                      }}
                      className="flex h-[44px] w-full cursor-pointer items-center justify-center rounded-full border border-[#DDD8D0] bg-white px-6 text-[14px] font-semibold text-[#4B4743] transition-colors hover:border-[#111111] hover:text-[#111111] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Use a different email
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="request-reset"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  <div className="flex justify-center">
                    <span className="inline-flex items-center rounded-full bg-[#D8FF3E] px-3.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#111111]">
                      Locked out?
                    </span>
                  </div>
                  <h1 className="mt-4 text-center text-balance text-[32px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#0D0D0D] sm:text-[36px]">
                    Happens to the best of us.
                  </h1>
                  <p className="mt-2.5 text-center text-[14.5px] leading-[1.5] text-[#4B4743]">
                    Drop your email and we’ll send a fresh link to get you back on campus.
                  </p>

                  <form
                    onSubmit={handleRequestReset}
                    autoComplete="on"
                    className="mt-6 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="reset-email"
                        className="block text-[13px] font-semibold text-[#1C1A19]"
                      >
                        Email address
                      </label>
                      <input
                        id="reset-email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={submitting}
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@domain.com"
                        className="mt-1.5 h-[46px] w-full rounded-xl border border-[#D7D2C8] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#9C968F] transition-[border-color,box-shadow] duration-150 focus:border-[#0D0D0D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D]/10 disabled:opacity-60"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      aria-disabled={submitting}
                      className="mt-1 flex h-[46px] w-full cursor-pointer items-center justify-center rounded-full bg-[#E5390D] px-6 text-[14.5px] font-semibold text-white shadow-[0_10px_24px_-12px_rgba(229,57,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#C9300A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      <span>{submitting ? "Sending link" : "Send my link"}</span>
                    </button>
                  </form>

                  <p className="mt-4 text-center text-[12px] leading-[1.5] text-[#7A746D]">
                    Signed up with Google?{" "}
                    <Link
                      href="/auth"
                      className="whitespace-nowrap font-semibold text-[#111111] underline underline-offset-2 hover:text-[#E5390D]"
                    >
                      Continue with Google
                    </Link>
                    .
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            <p className="mt-6 border-t border-[#ECE8E0] pt-5 text-center text-[13.5px] text-[#4B4743]">
              Remembered it?{" "}
              <Link
                href="/auth"
                className="font-semibold text-[#E5390D] underline underline-offset-2 hover:text-[#C9300A]"
              >
                Sign in
              </Link>
            </p>
          </div>
        </motion.div>
      </main>
    </div>
  );
}

export default function PasswordResetPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#FCFBF9]">
          <UTurnSpinner size="lg" label="Loading password reset" />
        </div>
      }
    >
      <PasswordResetForm />
    </Suspense>
  );
}
