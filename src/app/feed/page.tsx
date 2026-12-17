"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Inbox, ShieldCheck } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { Profile, School } from "@/lib/types";
import { AppShell } from "@/components/AppShell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface CampusContext {
  profile: Profile;
  school: School;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export default function FeedPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [context, setContext] = useState<CampusContext | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadCampusContext() {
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

        const profile = profileData as Profile;

        const { data: schoolData, error: schoolError } = await backend
          .from("schools")
          .select("*")
          .eq("id", profile.school_id)
          .single();

        if (schoolError) throw schoolError;
        if (!active) return;

        setContext({
          profile,
          school: schoolData as School,
        });
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Could not load your campus."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCampusContext();
    return () => {
      active = false;
    };
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center auth-canvas">
        <div className="text-sm text-stone-600">Loading your campus...</div>
      </div>
    );
  }

  if (errorMessage || !context) {
    return (
      <div className="min-h-screen flex items-center justify-center auth-canvas px-4">
        <Card className="max-w-sm p-6 text-center">
          <p className="text-sm font-medium text-zinc-900">
            {errorMessage ?? "Unable to load campus feed."}
          </p>
          <Button
            onClick={() => router.replace("/auth")}
            className="mt-4 w-full"
          >
            Back to Sign In
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <AppShell
      schoolName={context.school.name}
      isSandbox={context.school.is_sandbox}
      fullName={context.profile.full_name}
    >
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.025em] text-zinc-900">
              Campus Feed
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-stone-600">
              <Badge variant="teal">
                <ShieldCheck className="h-3.5 w-3.5" />
                {context.school.name}
              </Badge>
            </div>
          </div>
        </div>

        <Card className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-stone-200/90 bg-stone-50 text-stone-500">
            <Inbox className="h-7 w-7" />
            <span className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full border border-stone-200 bg-white px-1.5 text-xs font-semibold tabular-nums text-stone-600 shadow-xs">
              0
            </span>
          </div>
          <h2 className="mt-5 text-lg font-semibold text-zinc-900">
            No Open Requests Yet
          </h2>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-stone-600">
            Welcome, {context.profile.full_name}. Your verified campus session
            is active—Slice 2 will bring urgency filters, rough-location
            browsing, and the Request Composer here.
          </p>
        </Card>
      </motion.div>
    </AppShell>
  );
}
