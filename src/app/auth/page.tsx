"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  Eye,
  EyeOff,
  LogIn,
  MailCheck,
  UserPlus,
} from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";

type AuthMode = "signin" | "signup";

function getFriendlyAuthError(code?: string, message?: string): string {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email or password does not match an active account.";
    case "EMAIL_NOT_VERIFIED":
      return "Verify your email first using the link in your inbox.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account already exists with this email. Try signing in instead.";
    case "PASSWORD_TOO_SHORT":
      return "Use at least 8 characters for your password.";
    case "over_request_rate_limit":
      return "Too many email requests. Wait one minute before trying again.";
    default:
      if (message?.toLowerCase().includes("failed to fetch")) {
        return "Unable to reach the authentication server. Check your connection and retry.";
      }
      return message || "Something went wrong. Please try again.";
  }
}

function AuthCardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode: AuthMode =
    searchParams.get("mode") === "signup" ? "signup" : "signin";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [step, setStep] = useState<"form" | "verify">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    let active = true;
    async function redirectIfAuthenticated() {
      try {
        const backend = getBackendClient();
        const { data } = await backend.auth.getSession();
        if (!active || !data?.session?.user) return;
        const { data: profile } = await backend
          .from("profiles")
          .select("user_id")
          .eq("user_id", data.session.user.id)
          .maybeSingle();
        if (!active) return;
        router.replace(profile ? "/feed" : "/onboarding");
      } catch {
        // Ignore if signed out
      }
    }
    redirectIfAuthenticated();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  async function routeAfterSignIn(userId: string) {
    const backend = getBackendClient();
    const { data: profile } = await backend
      .from("profiles")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    router.replace(profile ? "/feed" : "/onboarding");
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setErrorMessage("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const backend = getBackendClient();

      if (mode === "signup") {
        const callbackURL = `${window.location.origin}/onboarding`;
        const defaultName = normalizedEmail.split("@")[0] || "Student";
        const { error } = await backend.auth.signUp.email({
          email: normalizedEmail,
          password,
          name: defaultName,
          callbackURL,
        });

        if (error) {
          setErrorMessage(
            getFriendlyAuthError(
              (error as { code?: string }).code,
              error.message
            )
          );
          return;
        }

        setEmail(normalizedEmail);
        setStep("verify");
        setResendCooldown(60);
        return;
      }

      const { data, error } = await backend.auth.signIn.email({
        email: normalizedEmail,
        password,
      });

      if (error) {
        const errCode = (error as { code?: string }).code;
        setErrorMessage(getFriendlyAuthError(errCode, error.message));
        if (errCode === "EMAIL_NOT_VERIFIED") {
          setEmail(normalizedEmail);
          setStep("verify");
          setResendCooldown(60);
        }
        return;
      }

      const userId =
        data?.user?.id ??
        (await backend.auth.getSession()).data?.session?.user?.id;

      if (!userId) {
        setErrorMessage("Sign-in succeeded, but no active session was found.");
        return;
      }

      await routeAfterSignIn(userId);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (resendCooldown > 0 || submitting) return;
    setErrorMessage(null);
    setInfoMessage(null);
    setSubmitting(true);

    try {
      const backend = getBackendClient();
      const { error } = await backend.auth.resendVerificationEmail({
        email: email.trim().toLowerCase(),
        callbackURL: `${window.location.origin}/onboarding`,
      });

      if (error) {
        setErrorMessage(
          getFriendlyAuthError(
            (error as { code?: string }).code,
            error.message
          )
        );
        return;
      }

      setInfoMessage("Verification link sent again. Check your inbox.");
      setResendCooldown(60);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col ambient-canvas">
      <header className="w-full">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
          <GoodTurnBrand href="/" />
          <Link
            href="/"
            className="inline-flex min-h-10 items-center rounded-full border border-stone-200 bg-white px-4 py-1.5 text-sm font-medium text-zinc-700 transition-transform duration-150 hover:bg-stone-50 active:scale-[0.97]"
          >
            Back to Home
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[400px] animate-enter">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-7">
            {step === "form" ? (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-zinc-700">
                  {mode === "signin" ? (
                    <LogIn className="h-5 w-5" />
                  ) : (
                    <UserPlus className="h-5 w-5" />
                  )}
                </div>

                <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-zinc-900">
                  {mode === "signin"
                    ? "Welcome to GoodTurn"
                    : "Create Your Account"}
                </h1>
                <p className="mt-1 text-sm text-stone-600">
                  {mode === "signin"
                    ? "Sign in with your school or sandbox email."
                    : "Use your university email (or any email for Demo Campus)."}
                </p>

                <div className="mt-5 grid grid-cols-2 rounded-xl bg-stone-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMessage(null);
                    }}
                    className={`min-h-9 rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer ${
                      mode === "signin"
                        ? "bg-white text-zinc-900"
                        : "text-stone-600 hover:text-zinc-900"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup");
                      setErrorMessage(null);
                    }}
                    className={`min-h-9 rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer ${
                      mode === "signup"
                        ? "bg-white text-zinc-900"
                        : "text-stone-600 hover:text-zinc-900"
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-sm font-medium text-zinc-800"
                    >
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="mt-1.5 w-full min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-sm font-medium text-zinc-800"
                    >
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={
                          mode === "signin"
                            ? "current-password"
                            : "new-password"
                        }
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="w-full min-h-11 rounded-xl border border-stone-200 bg-white pl-3.5 pr-11 text-sm text-zinc-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-zinc-800 cursor-pointer"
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
                    className="w-full min-h-11 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-[0.97] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting
                      ? "Working..."
                      : mode === "signin"
                        ? "Continue with Email"
                        : "Create Campus Account"}
                  </button>
                </form>
              </>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setStep("form");
                    setErrorMessage(null);
                    setInfoMessage(null);
                  }}
                  aria-label="Back to email form"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-zinc-700 transition-colors hover:bg-stone-200 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                  <MailCheck className="h-5 w-5" />
                </div>

                <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-zinc-900">
                  Check Your Inbox
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                  We sent a verification link to{" "}
                  <span className="font-medium text-zinc-900">{email}</span>.
                  Open that link to activate your account and finish onboarding.
                </p>

                {infoMessage && (
                  <p className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900">
                    {infoMessage}
                  </p>
                )}

                <div className="mt-5 flex items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={handleResendVerification}
                    className="min-h-10 rounded-lg border border-stone-200 bg-stone-50 px-3.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-stone-100 disabled:opacity-50 cursor-pointer"
                  >
                    {resendCooldown > 0
                      ? `Resend link in ${resendCooldown}s`
                      : "Resend verification link"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setStep("form");
                      setErrorMessage(null);
                    }}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    Already verified? Sign in
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {errorMessage && (
        <div
          role="alert"
          className="fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 animate-enter"
        >
          <div className="flex items-center gap-2.5 rounded-xl bg-red-600 px-4 py-3 text-sm font-medium text-white shadow-lg">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center ambient-canvas text-sm text-stone-600">
          Loading sign-in...
        </div>
      }
    >
      <AuthCardContent />
    </Suspense>
  );
}
