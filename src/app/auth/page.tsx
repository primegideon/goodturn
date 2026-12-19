"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  ChevronLeft,
  Eye,
  EyeOff,
  LogIn,
  MailCheck,
  UserPlus,
} from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { SchoolPreview } from "@/lib/types";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type AuthMode = "signin" | "signup";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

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
  const pendingVerify = searchParams.get("verify") === "pending";

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [step, setStep] = useState<"form" | "verify">(
    pendingVerify ? "verify" : "form"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [schoolPreview, setSchoolPreview] = useState<SchoolPreview | null>(null);

  useEffect(() => {
    let active = true;
    async function redirectIfAuthenticated() {
      try {
        const backend = getBackendClient();
        const { data } = await backend.auth.getSession();
        const user = data?.session?.user;
        if (!active || !user) return;

        if (user.emailVerified === false) {
          if (user.email) setEmail(user.email);
          setPassword("");
          setShowPassword(false);
          setStep("verify");
          return;
        }

        const { data: profile } = await backend
          .from("profiles")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!active) return;
        router.replace(profile ? "/feed" : "/onboarding");
      } catch {
        // Stay on auth page when signed out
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

  useEffect(() => {
    if (mode !== "signup") {
      setSchoolPreview(null);
      return;
    }

    const trimmed = email.trim().toLowerCase();
    const parts = trimmed.split("@");
    if (parts.length !== 2 || !parts[1].includes(".")) {
      setSchoolPreview(null);
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const backend = getBackendClient();
        const { data } = await backend.rpc("preview_school_for_email", {
          p_email: trimmed,
        });
        if (active && data) {
          setSchoolPreview(data as SchoolPreview);
        }
      } catch {
        // Non-blocking preview hint
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [email, mode]);

  function handleModeSwitch(nextMode: AuthMode) {
    if (submitting || mode === nextMode) return;
    setMode(nextMode);
    setEmail("");
    setPassword("");
    setShowPassword(false);
    setSchoolPreview(null);
  }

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
    if (submitting) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const backend = getBackendClient();

      if (mode === "signup") {
        // CloudFront WAF blocks http://localhost URLs inside JSON bodies during local dev.
        const isHttps = window.location.protocol === "https:";
        const defaultName = normalizedEmail.split("@")[0] || "Student";
        const { error } = await backend.auth.signUp.email({
          email: normalizedEmail,
          password,
          name: defaultName,
          ...(isHttps ? { callbackURL: `${window.location.origin}/onboarding` } : {}),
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
        setStep("verify");
        setResendCooldown(60);
        toast.success("Verification link sent. Check your inbox.");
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

      await routeAfterSignIn(userId);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    if (resendCooldown > 0 || submitting || !email.trim()) return;
    setSubmitting(true);

    try {
      const backend = getBackendClient();
      const isHttps = window.location.protocol === "https:";
      const { error } = await backend.auth.resendVerificationEmail({
        email: email.trim().toLowerCase(),
        ...(isHttps ? { callbackURL: `${window.location.origin}/onboarding` } : {}),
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

      toast.success("Verification link sent again.");
      setResendCooldown(60);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col auth-canvas">
      <header className="w-full">
        <div className="mx-auto flex h-18 w-full max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-10">
          <GoodTurnBrand href="/" />
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <ThemeToggle scope="auth" />
            <Link
              href="/"
              className="inline-flex min-h-9 sm:min-h-10 shrink-0 items-center whitespace-nowrap rounded-full border border-stone-200/90 bg-white/90 px-3.5 sm:px-4 py-1.5 text-sm font-medium text-zinc-700 shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-[background-color,border-color,color,transform] duration-150 hover:bg-white active:scale-[0.97] dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[400px]">
          <Card className="p-6 sm:p-7">
            <AnimatePresence mode="wait" initial={false}>
              {step === "form" ? (
                <motion.div
                  key="auth-form"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100">
                    {mode === "signin" ? (
                      <LogIn className="h-5 w-5" />
                    ) : (
                      <UserPlus className="h-5 w-5" />
                    )}
                  </div>

                  <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.025em] text-zinc-900 dark:text-zinc-50">
                    {mode === "signin"
                      ? "Welcome to GoodTurn"
                      : "Create Your Account"}
                  </h1>
                  <p className="mt-1 text-sm text-stone-600 dark:text-zinc-400">
                    {mode === "signin"
                      ? "Sign in with your email and password."
                      : "Enter your school email address to join your campus."}
                  </p>

                  <div className="mt-5 grid grid-cols-2 rounded-xl bg-stone-100 p-1 dark:bg-zinc-900">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleModeSwitch("signin")}
                      className={`min-h-9 rounded-lg text-sm font-medium transition-[background-color,color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${
                        mode === "signin"
                          ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.08)] dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleModeSwitch("signup")}
                      className={`min-h-9 rounded-lg text-sm font-medium transition-[background-color,color,box-shadow] duration-150 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${
                        mode === "signup"
                          ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.08)] dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-stone-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                      }`}
                    >
                      Create Account
                    </button>
                  </div>

                  <form
                    onSubmit={handleSubmit}
                    noValidate
                    className="mt-5 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        Email
                      </label>
                      <Input
                        id="auth-email"
                        type="email"
                        autoComplete="email"
                        disabled={submitting}
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@university.edu"
                        className="mt-1.5"
                      />
                      {mode === "signup" && schoolPreview && (
                        <p
                          className={`mt-1.5 text-xs ${
                            schoolPreview.matched
                              ? "font-medium text-teal-800 dark:text-teal-400"
                              : "text-stone-500 dark:text-zinc-400"
                          }`}
                        >
                          {schoolPreview.matched
                            ? `Campus detected: ${schoolPreview.school_name}`
                            : "Not in the university list — joins Demo Campus (Judge Sandbox)"}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="auth-password"
                        className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        Password
                      </label>
                      <div className="relative mt-1.5">
                        <Input
                          id="auth-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete={
                            mode === "signin"
                              ? "current-password"
                              : "new-password"
                          }
                          disabled={submitting}
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 8 characters"
                          className="pr-11"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 disabled:pointer-events-none cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={submitting}
                      className="w-full"
                    >
                      {submitting
                        ? mode === "signin"
                          ? "Signing in..."
                          : "Creating account..."
                        : mode === "signin"
                          ? "Continue with Email"
                          : "Create Account"}
                    </Button>
                  </form>
                </motion.div>
              ) : (
                <motion.div
                  key="auth-verify"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                >
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setStep("form");
                      setPassword("");
                      setShowPassword(false);
                    }}
                    aria-label="Back to email form"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-zinc-700 transition-colors hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-50 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
                    <MailCheck className="h-5 w-5" />
                  </div>

                  <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.025em] text-zinc-900 dark:text-zinc-50">
                    Verify Your Email
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-zinc-400">
                    We sent a confirmation link to{" "}
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {email || "your email address"}
                    </span>
                    . Open that link to activate your account and complete your
                    campus profile.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 dark:border-zinc-800">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={resendCooldown > 0 || submitting || !email.trim()}
                      onClick={handleResendVerification}
                    >
                      {resendCooldown > 0
                        ? `Resend in ${resendCooldown}s`
                        : "Resend link"}
                    </Button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setMode("signin");
                        setStep("form");
                        setPassword("");
                        setShowPassword(false);
                      }}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300 disabled:opacity-50 cursor-pointer"
                    >
                      Already verified? Sign in
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center auth-canvas text-sm text-stone-600 dark:text-zinc-400">
          Loading sign-in...
        </div>
      }
    >
      <AuthCardContent />
    </Suspense>
  );
}
