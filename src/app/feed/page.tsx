"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox, MapPin, ShieldCheck } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { Area, Profile, School } from "@/lib/types";
import { AppShell } from "@/components/AppShell";

interface CampusContext {
  profile: Profile;
  school: School;
  area: Area;
}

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

        const [{ data: schoolData }, { data: areaData }] = await Promise.all([
          backend.from("schools").select("*").eq("id", profile.school_id).single(),
          backend.from("areas").select("*").eq("id", profile.area_id).single(),
        ]);

        if (!active) return;
        setContext({
          profile,
          school: schoolData as School,
          area: areaData as Area,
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
      <div className="min-h-screen flex items-center justify-center ambient-canvas">
        <div className="text-sm text-stone-600">Loading your campus...</div>
      </div>
    );
  }

  if (errorMessage || !context) {
    return (
      <div className="min-h-screen flex items-center justify-center ambient-canvas px-4">
        <div className="max-w-sm rounded-2xl border border-stone-200 bg-white p-6 text-center">
          <p className="text-sm font-medium text-zinc-900">
            {errorMessage ?? "Unable to load campus feed."}
          </p>
          <button
            type="button"
            onClick={() => router.replace("/auth")}
            className="mt-4 min-h-10 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white cursor-pointer"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      schoolName={context.school.name}
      isSandbox={context.school.is_sandbox}
      areaName={context.area.name}
      fullName={context.profile.full_name}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-zinc-900">
              Campus Feed
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-stone-600">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-4 w-4 text-teal-700" />
                {context.school.name}
              </span>
              <span className="text-stone-300">/</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4 text-stone-500" />
                {context.area.name}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white px-6 py-16 text-center animate-enter">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-stone-200 bg-stone-50 text-stone-500">
            <Inbox className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-zinc-900">
            No Open Requests Yet
          </h2>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-stone-600">
            Welcome, {context.profile.full_name}. Your verified campus session is
            active—Slice 2 will add Area filters and the Request Composer here.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
