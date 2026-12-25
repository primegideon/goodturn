import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import {
  createServerAdmin,
  createServerAuth,
} from "@aws-amplifygen3/auth-js/server";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const requestHost =
        request.headers.get("x-forwarded-host") ??
        request.headers.get("host") ??
        new URL(request.url).host;
      if (new URL(origin).host !== requestHost) {
        return NextResponse.json(
          { ok: false, error: "Forbidden cross-origin request." },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { ok: false, error: "Forbidden cross-origin request." },
        { status: 403 }
      );
    }
  }

  const backendUrl = process.env.AMPLIFY_BACKEND_URL?.trim().replace(/\/+$/, "");
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim();

  if (!backendUrl || !publishableKey) {
    return NextResponse.json(
      { ok: false, error: "Account service is not configured." },
      { status: 503 }
    );
  }

  try {
    const authHeader = request.headers.get("authorization") ?? "";
    const bearerJwt = authHeader.replace(/^Bearer\s+/i, "").trim();

    const serverAuth = createServerAuth({
      baseUrl: `${backendUrl}/auth`,
      publishableKey,
      cookies: await cookies(),
    });

    const { data: sessionData, error: sessionErr } =
      await serverAuth.getSession();

    const verifiedUserId =
      !sessionErr && sessionData?.session?.user?.id
        ? sessionData.session.user.id
        : undefined;

    const accessToken =
      bearerJwt ||
      (
        sessionData?.session as
          | { access_token?: string }
          | undefined
      )?.access_token;

    if (!verifiedUserId || !accessToken) {
      return NextResponse.json(
        { ok: false, error: "Your session expired. Please sign in again." },
        { status: 401 }
      );
    }

    // Run public.* cleanup on the server as the verified user before deleting auth."user".
    const userClient = createClient(backendUrl, publishableKey, {
      webTokenProvider: async () => accessToken,
    });
    const { data: cleanupData, error: cleanupErr } =
      await userClient.rpc("delete_my_account");
    if (cleanupErr) {
      return NextResponse.json(
        { ok: false, error: "Could not clean up your account data." },
        { status: 500 }
      );
    }
    const cleanupResult = cleanupData as { ok?: boolean; error?: string } | null;
    if (!cleanupResult?.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: cleanupResult?.error || "Could not clean up your account data.",
        },
        { status: 400 }
      );
    }

    const admin = createServerAdmin({ baseUrl: `${backendUrl}/auth` });
    const { error } = await admin.deleteUser({ userId: verifiedUserId });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error: "Could not delete your sign-in account. Please try again.",
        },
        { status: error.status ?? 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to delete account right now." },
      { status: 500 }
    );
  }
}
