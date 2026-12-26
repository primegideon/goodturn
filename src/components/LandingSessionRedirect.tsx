"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { getBackendClient } from "@/lib/backend";
import { ensureProfileExists } from "@/lib/ensure-profile";
import { resolveRouteAccess } from "@/lib/navigation-guard";
import {
  clearLocalUserData,
  getSessionMarker,
  hasLiveBackend,
  isSessionInactive,
  markSignedIn,
  markSignedOut,
} from "@/lib/preview-store";
import { UTurnSpinner } from "@/components/UTurnSpinner";

export function LandingSessionRedirect() {
  const [redirecting, setRedirecting] = useState(false);

  useLayoutEffect(() => {
    if (!hasLiveBackend() && getSessionMarker() === "signed_in") {
      if (isSessionInactive()) {
        markSignedOut();
        clearLocalUserData();
        return;
      }
      window.location.replace("/feed");
    }
  }, []);

  useEffect(() => {
    let active = true;

    const params = new URLSearchParams(window.location.search);
    const errCode = (params.get("error") ?? "").toUpperCase();
    const errDesc = (params.get("error_description") ?? "").toLowerCase();
    if (
      errCode === "TOKEN_EXPIRED" ||
      errCode === "INVALID_TOKEN" ||
      errDesc.includes("expired")
    ) {
      window.location.replace("/expired");
      return;
    }

    async function checkSession() {
      const marker = getSessionMarker();
      if (isSessionInactive()) {
        markSignedOut();
        clearLocalUserData();
        if (hasLiveBackend()) {
          try {
            await getBackendClient().auth.signOut();
          } catch {
            // Stay signed out on landing page
          }
        }
        return;
      }
      if (!hasLiveBackend()) {
        const decision = resolveRouteAccess({
          routeKind: "landing",
          hasLiveBackend: false,
          sessionMarker: marker,
          hasUser: false,
          emailVerified: false,
        });
        if (!decision.allow && decision.redirectTo && active) {
          setRedirecting(true);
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
          routeKind: "landing",
          hasLiveBackend: true,
          sessionMarker: marker,
          hasUser: Boolean(user),
          emailVerified: user?.emailVerified === true,
        });

        if (!decision.allow && decision.redirectTo) {
          setRedirecting(true);
          if (user && user.emailVerified === true) {
            await ensureProfileExists(backend, user);
            markSignedIn();
          }
          if (!active) return;
          window.location.replace(decision.redirectTo);
        } else if (!user) {
          markSignedOut();
        }
      } catch {
        // Stay on landing page if live session check cannot complete
      }
    }

    const handleNavRecheck = () => {
      void checkSession();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "goodturn_session_state_v1" && e.newValue === "signed_in") {
        void checkSession();
      }
    };

    void checkSession();
    window.addEventListener("pageshow", handleNavRecheck);
    window.addEventListener("popstate", handleNavRecheck);
    window.addEventListener("focus", handleNavRecheck);
    window.addEventListener("storage", handleStorage);
    return () => {
      active = false;
      window.removeEventListener("pageshow", handleNavRecheck);
      window.removeEventListener("popstate", handleNavRecheck);
      window.removeEventListener("focus", handleNavRecheck);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  if (!redirecting) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F8F7F3] dark:bg-[#0F0D0C]"
    >
      <UTurnSpinner size="lg" label="Opening your campus feed" />
    </div>
  );
}
