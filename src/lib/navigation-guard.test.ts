import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAuthModeUrl,
  buildAuthRedirectUrl,
  isProtectedPathname,
  resolveRouteAccess,
  sanitizeNextPath,
} from "./navigation-guard";

test("sanitizeNextPath prevents external redirects and auth loops", () => {
  assert.equal(sanitizeNextPath(null), "/feed");
  assert.equal(sanitizeNextPath(""), "/feed");
  assert.equal(sanitizeNextPath("https://evil.com/feed"), "/feed");
  assert.equal(sanitizeNextPath("//evil.com/feed"), "/feed");
  assert.equal(sanitizeNextPath("/\\evil.com"), "/feed");
  assert.equal(sanitizeNextPath("/auth"), "/feed");
  assert.equal(sanitizeNextPath("/auth?mode=signup"), "/feed");
  assert.equal(sanitizeNextPath("/"), "/feed");
  assert.equal(sanitizeNextPath("/create?focus=102"), "/create?focus=102");
  assert.equal(sanitizeNextPath("/chat?request=104"), "/chat?request=104");
  assert.equal(sanitizeNextPath("/requests/101"), "/requests/101");
});

test("buildAuthRedirectUrl preserves deep routes without double-nesting /feed or /auth", () => {
  assert.equal(buildAuthRedirectUrl("/feed"), "/auth");
  assert.equal(buildAuthRedirectUrl("/auth"), "/auth");
  assert.equal(
    buildAuthRedirectUrl("/requests/101"),
    "/auth?next=%2Frequests%2F101"
  );
  assert.equal(
    buildAuthRedirectUrl("/chat?request=104", "verify"),
    "/auth?verify=pending"
  );
});

test("buildAuthModeUrl preserves safe next target across login/signup mode switches", () => {
  assert.equal(buildAuthModeUrl("signin"), "/auth");
  assert.equal(buildAuthModeUrl("signup"), "/auth?mode=signup");
  assert.equal(
    buildAuthModeUrl("signup", "/requests/101"),
    "/auth?mode=signup&next=%2Frequests%2F101"
  );
  assert.equal(
    buildAuthModeUrl("signin", "/requests/101"),
    "/auth?next=%2Frequests%2F101"
  );
  assert.equal(buildAuthModeUrl("signin", "https://evil.com"), "/auth");
});

test("authenticated users cannot stay on /auth or / (back button enforcement)", () => {
  // Preview mode: pressing Back onto /auth or / after login
  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "auth",
      hasLiveBackend: false,
      sessionMarker: "signed_in",
      hasUser: false,
      emailVerified: false,
      nextParam: null,
    }),
    { allow: false, redirectTo: "/feed" }
  );

  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "auth",
      hasLiveBackend: false,
      sessionMarker: "signed_in",
      hasUser: false,
      emailVerified: false,
      nextParam: "/create?focus=105",
    }),
    { allow: false, redirectTo: "/create?focus=105" }
  );

  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "landing",
      hasLiveBackend: false,
      sessionMarker: "signed_in",
      hasUser: false,
      emailVerified: false,
    }),
    { allow: false, redirectTo: "/feed" }
  );

  // Live backend: verified user is redirected away from / and /auth
  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "auth",
      hasLiveBackend: true,
      sessionMarker: null,
      hasUser: true,
      emailVerified: true,
      nextParam: "/profile",
    }),
    { allow: false, redirectTo: "/profile" }
  );

  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "landing",
      hasLiveBackend: true,
      sessionMarker: null,
      hasUser: true,
      emailVerified: true,
    }),
    { allow: false, redirectTo: "/feed" }
  );
});

test("unverified live users cannot bypass into /feed from / or protected pages", () => {
  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "landing",
      hasLiveBackend: true,
      sessionMarker: null,
      hasUser: true,
      emailVerified: false,
    }),
    { allow: false, redirectTo: "/auth?verify=pending" }
  );

  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "protected",
      currentPathWithSearch: "/feed",
      hasLiveBackend: true,
      sessionMarker: null,
      hasUser: true,
      emailVerified: false,
    }),
    { allow: false, redirectTo: "/auth?verify=pending" }
  );

  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "auth",
      hasLiveBackend: true,
      sessionMarker: null,
      hasUser: true,
      emailVerified: false,
    }),
    { allow: true, redirectTo: null, requireVerifyStep: true }
  );
});

test("unauthenticated or signed-out users are blocked from all protected routes", () => {
  for (const state of [null, "signed_out"] as const) {
    assert.deepEqual(
      resolveRouteAccess({
        routeKind: "protected",
        currentPathWithSearch: "/create",
        hasLiveBackend: false,
        sessionMarker: state,
        hasUser: false,
        emailVerified: false,
      }),
      { allow: false, redirectTo: "/auth?next=%2Fcreate" }
    );
  }

  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "protected",
      currentPathWithSearch: "/requests/101",
      hasLiveBackend: true,
      sessionMarker: null,
      hasUser: false,
      emailVerified: false,
    }),
    { allow: false, redirectTo: "/auth?next=%2Frequests%2F101" }
  );
});

test("legal routes /terms and /privacy remain accessible whether signed in or out", () => {
  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "legal",
      hasLiveBackend: false,
      sessionMarker: "signed_in",
      hasUser: false,
      emailVerified: false,
    }),
    { allow: true, redirectTo: null }
  );

  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "legal",
      hasLiveBackend: true,
      sessionMarker: null,
      hasUser: true,
      emailVerified: true,
    }),
    { allow: true, redirectTo: null }
  );

  assert.deepEqual(
    resolveRouteAccess({
      routeKind: "legal",
      hasLiveBackend: false,
      sessionMarker: "signed_out",
      hasUser: false,
      emailVerified: false,
    }),
    { allow: true, redirectTo: null }
  );
});

test("isProtectedPathname accurately classifies app routes", () => {
  assert.equal(isProtectedPathname("/feed"), true);
  assert.equal(isProtectedPathname("/create"), true);
  assert.equal(isProtectedPathname("/chat"), true);
  assert.equal(isProtectedPathname("/profile"), true);
  assert.equal(isProtectedPathname("/requests/101"), true);
  assert.equal(isProtectedPathname("/u/devon-patel"), true);
  assert.equal(isProtectedPathname("/"), false);
  assert.equal(isProtectedPathname("/about"), false);
  assert.equal(isProtectedPathname("/auth"), false);
  assert.equal(isProtectedPathname("/terms"), false);
  assert.equal(isProtectedPathname("/privacy"), false);
});
