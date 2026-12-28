"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { UTurnSpinner } from "@/components/UTurnSpinner";
import { getBackendClient } from "@/lib/backend";
import { getFriendlyErrorMessage } from "@/lib/errors";
import { isValidEmailAddress } from "@/lib/campus-lookup";
import { hasLiveBackend } from "@/lib/preview-store";

function PasswordResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [linkSent, setLinkSent] = useState(false);

  async function handleRequestReset(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmailAddress(normalizedEmail)) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (!hasLiveBackend()) {
      toast.error("Password reset is unavailable in local preview mode.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await getBackendClient().auth.requestPasswordReset({
        email: normalizedEmail,
        redirectTo: `${window.location.origin}/auth/reset`,
      });
      if (error) {
        toast.error(getFriendlyErrorMessage(error));
        return;
      }
      setLinkSent(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetPassword(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    if (!token) {
      toast.error("This password reset link is invalid or expired.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (!hasLiveBackend()) {
      toast.error("Password reset is unavailable in local preview mode.");
      return;
    }

    setSubmitting(true);
    try {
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
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#F8F7F3] text-[#111111] font-[family-name:var(--font-body)]">
      <header className="px-6 py-6 sm:px-10 sm:py-8 lg:px-14">
        <Link
          href="/"
          aria-label="GoodTurn home"
          className="inline-flex items-center transition-opacity hover:opacity-80"
        >
          <Image
            src="/assets/brand/goodturn-wordmark.png"
            width={797}
            height={148}
            alt="GoodTurn"
            className="h-[22px] w-auto object-contain sm:h-[24px]"
          />
        </Link>
      </header>

      <main className="flex min-h-[calc(100vh-80px)] items-center justify-center px-6 py-10">
        <div className="w-full max-w-[390px]">
          <div className="flex justify-center">
            <span className="inline-flex items-center rounded-full bg-[#D8F944] px-3.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#111111]">
              Account access
            </span>
          </div>
          <h1 className="mt-4 text-center text-[36px] font-extrabold leading-[1.05] tracking-[-0.035em] text-[#0D0D0D] sm:text-[42px]">
            {token ? "Choose a new password." : "Reset your password."}
          </h1>
          <p className="mt-3 text-center text-[14.5px] leading-[1.45] text-[#59534E]">
            {token
              ? "Choose a password with at least 8 characters."
              : "We’ll email you a secure link to set a new password."}
          </p>

          {token ? (
            <form
              onSubmit={handleSetPassword}
              autoComplete="on"
              className="mt-7 space-y-4"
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
                    className="h-[46px] w-full rounded-xl border border-[#DDD8D0] bg-white px-3.5 pr-11 text-[14px] text-[#111111] placeholder:text-[#78716A] transition-[border-color,box-shadow] duration-150 focus:border-[#0D0D0D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D]/10 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#59534E] transition-colors hover:bg-[#F3F1EC] hover:text-[#111111] disabled:pointer-events-none"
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
                className="flex h-[48px] w-full items-center justify-center rounded-full bg-[#D6360D] px-6 text-[15px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(214,54,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#BD2E0A] active:scale-[0.98] disabled:opacity-70"
              >
                {submitting ? "Updating password" : "Set new password"}
              </button>
            </form>
          ) : linkSent ? (
            <p
              role="status"
              className="mt-7 rounded-2xl border border-[#DDD8D0] bg-white p-4 text-center text-[14px] leading-relaxed text-[#59534E]"
            >
              If an account matches that email, a password reset link is on its
              way. Check your inbox and spam folder.
            </p>
          ) : (
            <form
              onSubmit={handleRequestReset}
              autoComplete="on"
              className="mt-7 space-y-4"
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
                  className="mt-1.5 h-[46px] w-full rounded-xl border border-[#DDD8D0] bg-white px-3.5 text-[14px] text-[#111111] placeholder:text-[#9C968F] transition-[border-color,box-shadow] duration-150 focus:border-[#0D0D0D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D0D0D]/10 disabled:opacity-60"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex h-[48px] w-full items-center justify-center rounded-full bg-[#D6360D] px-6 text-[15px] font-semibold text-white shadow-[0_12px_26px_-12px_rgba(214,54,13,0.62)] transition-[background-color,transform] duration-150 hover:bg-[#BD2E0A] active:scale-[0.98] disabled:opacity-70"
              >
                {submitting ? "Sending link" : "Send reset link"}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-[13.5px] text-[#59534E]">
            Remembered it?{" "}
            <Link
              href="/auth"
              className="font-semibold text-[#D6360D] underline underline-offset-2 hover:text-[#BD2E0A]"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default function PasswordResetPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8F7F3]">
          <UTurnSpinner size="lg" label="Loading password reset" />
        </div>
      }
    >
      <PasswordResetForm />
    </Suspense>
  );
}
