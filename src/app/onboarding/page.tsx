"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Info, ShieldCheck } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { SchoolPreview } from "@/lib/types";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export default function OnboardingPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [schoolPreview, setSchoolPreview] = useState<SchoolPreview | null>(null);
  const [fullName, setFullName] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOnboardingContext() {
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

        const { data: existingProfile } = await backend
          .from("profiles")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!active) return;
        if (existingProfile) {
          router.replace("/feed");
          return;
        }

        const email = (user.email ?? "").trim().toLowerCase();
        const { data: previewData, error: previewError } = await backend.rpc(
          "preview_school_for_email",
          { p_email: email }
        );

        if (previewError) throw previewError;
        if (!active) return;

        const preview = (previewData as SchoolPreview | null) ?? {
          matched: false,
          is_sandbox: true,
          school_name: "Demo Campus (Judge Sandbox)",
        };

        setUserEmail(email);
        setSchoolPreview(preview);
        if (user.name && user.name !== email.split("@")[0]) {
          setFullName(user.name);
        }
      } catch (err) {
        if (!active) return;
        toast.error(
          err instanceof Error
            ? err.message
            : "Could not load campus onboarding."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadOnboardingContext();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      toast.error("Enter your name (2 to 80 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const backend = getBackendClient();
      const { data: rpcData, error } = await backend.rpc(
        "complete_onboarding",
        {
          p_full_name: trimmedName,
        }
      );

      if (error) {
        toast.error(error.message || "Could not save your campus profile.");
        return;
      }

      const result = rpcData as { ok?: boolean; error?: string } | null;
      if (!result?.ok) {
        toast.error(result?.error || "Could not save your campus profile.");
        return;
      }

      toast.success(
        `Welcome to ${schoolPreview?.school_name ?? "your campus"}`
      );
      router.replace("/feed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    const backend = getBackendClient();
    await backend.auth.signOut();
    router.replace("/");
  }

  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "GT";

  return (
    <div className="min-h-screen flex flex-col auth-canvas">
      <header className="w-full">
        <div className="mx-auto flex h-18 w-full max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-10">
          <GoodTurnBrand href="/" />
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <ThemeToggle scope="onboarding" />
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-[400px]">
          <Card className="p-6 sm:p-7">
            {loading ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-6 w-44 rounded bg-stone-100 dark:bg-zinc-800" />
                <div className="h-4 w-full rounded bg-stone-100 dark:bg-zinc-800" />
                <div className="h-16 w-full rounded-xl bg-stone-100 dark:bg-zinc-800" />
                <div className="h-12 w-full rounded-xl bg-stone-100 dark:bg-zinc-800" />
                <div className="h-11 w-full rounded-xl bg-stone-100 dark:bg-zinc-800" />
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-900 dark:text-zinc-50">
                  Complete Your Profile
                </h1>
                <p className="mt-1 text-sm text-stone-600 dark:text-zinc-400">
                  Confirm your verified campus and enter your display name.
                </p>

                {schoolPreview && (
                  <div className="mt-4 rounded-xl border border-stone-200/90 bg-stone-50/80 px-3.5 py-3 dark:border-zinc-800 dark:bg-zinc-900/80">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 dark:text-teal-300">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" />
                        <span className="truncate">{schoolPreview.school_name}</span>
                      </span>
                      <span className="text-[11px] text-stone-500 dark:text-zinc-400 truncate max-w-[140px]">
                        {userEmail}
                      </span>
                    </div>
                    {schoolPreview.is_sandbox && (
                      <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-2 text-[11px] leading-relaxed text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
                        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" />
                        <span>
                          Your email domain is not linked to a registered
                          university, so you are entering Demo Campus (Judge
                          Sandbox).
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="mt-5 space-y-5"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      aria-hidden="true"
                      className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-700 to-teal-900 text-sm font-semibold text-white shadow-sm"
                    >
                      {initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <label
                        htmlFor="profile-name"
                        className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        Name
                      </label>
                      <Input
                        id="profile-name"
                        type="text"
                        disabled={submitting}
                        required
                        minLength={2}
                        maxLength={80}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your Name"
                        className="mt-1"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={submitting}
                    className="w-full"
                  >
                    {submitting ? "Entering Campus..." : "Let's Go"}
                  </Button>
                </form>
              </motion.div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
