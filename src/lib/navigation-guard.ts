export type PreviewSessionState = "signed_in" | "signed_out" | null;

export interface RouteGuardInput {
  routeKind: "landing" | "auth" | "legal" | "protected";
  currentPathWithSearch?: string | null;
  hasLiveBackend: boolean;
  sessionMarker: PreviewSessionState;
  hasUser: boolean;
  emailVerified: boolean;
  nextParam?: string | null;
}

export interface RouteGuardDecision {
  allow: boolean;
  redirectTo: string | null;
  requireVerifyStep?: boolean;
}

const PROTECTED_PREFIXES = ["/feed", "/create", "/chat", "/profile", "/requests", "/u"];

export function isProtectedPathname(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Only permits safe in-app redirect targets after sign-in.
 * Rejects external hosts, protocol-relative URLs, and auth loops.
 */
export function sanitizeNextPath(rawNext: string | null | undefined): string {
  if (!rawNext) return "/feed";
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/feed";
  }

  try {
    const parsed = new URL(trimmed, "https://goodturn.local");
    if (parsed.origin !== "https://goodturn.local") return "/feed";
    if (
      parsed.pathname === "/auth" ||
      parsed.pathname.startsWith("/auth/") ||
      parsed.pathname === "/" ||
      parsed.pathname.startsWith("/api/")
    ) {
      return "/feed";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/feed";
  }
}

export function buildAuthRedirectUrl(
  currentPathWithSearch?: string | null,
  reason?: "verify"
): string {
  if (reason === "verify") {
    return "/auth?verify=pending";
  }
  const safeTarget = sanitizeNextPath(currentPathWithSearch);
  if (safeTarget === "/feed") {
    return "/auth";
  }
  return `/auth?next=${encodeURIComponent(safeTarget)}`;
}

export function buildAuthModeUrl(
  mode: "signin" | "signup",
  nextParam?: string | null
): string {
  const params = new URLSearchParams();
  if (mode === "signup") {
    params.set("mode", "signup");
  }
  if (nextParam) {
    const safe = sanitizeNextPath(nextParam);
    if (safe !== "/feed") {
      params.set("next", safe);
    }
  }
  const qs = params.toString();
  return qs ? `/auth?${qs}` : "/auth";
}

export function resolveRouteAccess(input: RouteGuardInput): RouteGuardDecision {
  const {
    routeKind,
    currentPathWithSearch,
    hasLiveBackend,
    sessionMarker,
    hasUser,
    emailVerified,
    nextParam,
  } = input;

  if (routeKind === "landing") {
    if (hasLiveBackend) {
      if (hasUser && !emailVerified) {
        return { allow: false, redirectTo: "/auth?verify=pending" };
      }
      if (hasUser && emailVerified) {
        return { allow: false, redirectTo: "/feed" };
      }
      return { allow: true, redirectTo: null };
    }

    if (sessionMarker === "signed_in") {
      return { allow: false, redirectTo: "/feed" };
    }
    return { allow: true, redirectTo: null };
  }

  if (routeKind === "auth") {
    if (hasLiveBackend) {
      if (hasUser && !emailVerified) {
        return { allow: true, redirectTo: null, requireVerifyStep: true };
      }
      if (hasUser && emailVerified) {
        return { allow: false, redirectTo: sanitizeNextPath(nextParam) };
      }
      return { allow: true, redirectTo: null };
    }

    if (sessionMarker === "signed_in") {
      return { allow: false, redirectTo: sanitizeNextPath(nextParam) };
    }
    return { allow: true, redirectTo: null };
  }

  if (routeKind === "legal") {
    return { allow: true, redirectTo: null };
  }

  // Protected routes: /feed, /create, /chat, /profile, /requests/[id], /u/[id]
  if (hasLiveBackend) {
    if (!hasUser) {
      return {
        allow: false,
        redirectTo: buildAuthRedirectUrl(currentPathWithSearch),
      };
    }
    if (!emailVerified) {
      return {
        allow: false,
        redirectTo: buildAuthRedirectUrl(currentPathWithSearch, "verify"),
      };
    }
    return { allow: true, redirectTo: null };
  }

  if (sessionMarker !== "signed_in") {
    return {
      allow: false,
      redirectTo: buildAuthRedirectUrl(currentPathWithSearch),
    };
  }
  return { allow: true, redirectTo: null };
}
