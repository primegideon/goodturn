import { NextResponse } from "next/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";

export async function POST(request: Request) {
  const backendUrl = process.env.AMPLIFY_BACKEND_URL?.trim().replace(/\/+$/, "");
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim();

  if (!backendUrl || !publishableKey) {
    return NextResponse.json(
      { ok: false, error: "Account service is not configured." },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const cookieHeader = request.headers.get("cookie") ?? "";

  if (!authHeader && !cookieHeader) {
    return NextResponse.json(
      { ok: false, error: "Not authenticated." },
      { status: 401 }
    );
  }

  const bearerToken = authHeader.replace(/^Bearer\s+/i, "").trim();

  try {
    let verifiedUserId: string | undefined;

    if (bearerToken) {
      const userClient = createClient(backendUrl, publishableKey, {
        webTokenProvider: async () => bearerToken,
      });

      // Verify caller identity via get_public_profile/session or cleanup RPC using the caller's token.
      const { data: sessionData, error: sessionErr } =
        await userClient.auth.getSession();
      if (!sessionErr && sessionData?.session?.user?.id) {
        verifiedUserId = sessionData.session.user.id;
      }

      // Run public.* cleanup on the server before deleting the auth user.
      const { data: cleanupData, error: cleanupErr } =
        await userClient.rpc("delete_my_account");
      if (cleanupErr) {
        return NextResponse.json(
          { ok: false, error: "Could not clean up your account data." },
          { status: 401 }
        );
      }
      const cleanupResult = cleanupData as { ok?: boolean; error?: string } | null;
      if (!cleanupResult?.ok) {
        return NextResponse.json(
          { ok: false, error: cleanupResult?.error || "Not authenticated." },
          { status: 401 }
        );
      }
    } else {
      return NextResponse.json(
        { ok: false, error: "Not authenticated." },
        { status: 401 }
      );
    }

    if (!verifiedUserId) {
      return NextResponse.json(
        { ok: false, error: "Not authenticated." },
        { status: 401 }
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
