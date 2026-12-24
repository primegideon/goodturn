import { NextResponse } from "next/server";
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

  try {
    // Verify the caller's session directly against the Amplify Auth backend.
    const sessionHeaders: Record<string, string> = {
      "x-amplify-publishable-key": publishableKey,
    };
    if (authHeader) sessionHeaders.authorization = authHeader;
    if (cookieHeader) sessionHeaders.cookie = cookieHeader;

    const sessionRes = await fetch(`${backendUrl}/auth/get-session`, {
      method: "GET",
      headers: sessionHeaders,
      cache: "no-store",
    });

    if (!sessionRes.ok) {
      return NextResponse.json(
        { ok: false, error: "Not authenticated." },
        { status: 401 }
      );
    }

    const sessionBody = (await sessionRes.json()) as {
      user?: { id?: string };
      session?: { userId?: string };
    } | null;

    const verifiedUserId =
      sessionBody?.user?.id?.trim() || sessionBody?.session?.userId?.trim();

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
