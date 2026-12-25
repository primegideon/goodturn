import { NextResponse } from "next/server";

interface TurnstileVerifyBody {
  token?: string;
}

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

  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  const isProd = process.env.NODE_ENV === "production";

  if (!secret) {
    if (isProd) {
      return NextResponse.json(
        { ok: false, error: "Security verification is temporarily unavailable." },
        { status: 503 }
      );
    }
    // Allow local dev / preview environments without configured Cloudflare Turnstile keys
    return NextResponse.json({ ok: true, skipped: true });
  }

  let body: TurnstileVerifyBody = {};
  try {
    const raw = await request.text();
    if (raw.length > 8192) {
      return NextResponse.json(
        { ok: false, error: "Invalid verification request." },
        { status: 413 }
      );
    }
    body = (JSON.parse(raw) as TurnstileVerifyBody) ?? {};
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid verification request." },
      { status: 400 }
    );
  }

  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token || token.length > 4096) {
    return NextResponse.json(
      { ok: false, error: "Please complete the human verification check." },
      { status: 400 }
    );
  }

  try {
    const formData = new URLSearchParams();
    formData.set("secret", secret);
    formData.set("response", token);

    const forwardedFor = request.headers.get("x-forwarded-for");
    const remoteIp = forwardedFor?.split(",")[0]?.trim();
    if (remoteIp) {
      formData.set("remoteip", remoteIp);
    }

    const cfRes = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
        cache: "no-store",
      }
    );

    const result = (await cfRes.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    if (!result.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Bot verification failed. Please retry the check.",
          ...(isProd ? {} : { codes: result["error-codes"] ?? [] }),
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to verify security check right now." },
      { status: 502 }
    );
  }
}
