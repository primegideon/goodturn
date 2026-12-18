"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getBackendClient } from "@/lib/backend";

export function LandingSessionRedirect() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function checkSession() {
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
        // Stay on landing page if session check cannot complete
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, [router]);

  return null;
}
