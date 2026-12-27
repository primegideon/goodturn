import { readFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { sendSmtpMail } from "@/lib/smtp";

const WELCOME_SUBJECT = "You're officially in the loop — welcome to GoodTurn";
const FROM_ADDRESS = "noreply@goodturncampus.me";
const SMTP_HOST = "email-smtp.us-east-1.amazonaws.com";
const SMTP_PORT = 587;

function stripSubjectDirective(html: string): string {
  return html.replace(/^\s*\{\{!subject:[^\r\n]*\}\}\s*/i, "");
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

  const backendUrl = process.env.AMPLIFY_BACKEND_URL?.trim().replace(/\/+$/, "");
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim();
  const smtpUser = process.env.SMTP_USERNAME?.trim();
  const smtpPass = process.env.SMTP_PASSWORD?.trim();

  if (!backendUrl || !publishableKey) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let claimedByThisRequest = false;
  let userClient: ReturnType<typeof createClient> | undefined;

  try {
    const serverAuth = createServerAuth({
      baseUrl: `${backendUrl}/auth`,
      publishableKey,
      cookies: await cookies(),
    });
    const { data: sessionData, error: sessionErr } =
      await serverAuth.getSession();
    const user = !sessionErr ? sessionData?.session?.user : undefined;

    if (!user?.id || !user.email || user.emailVerified !== true) {
      return NextResponse.json(
        { ok: false, error: "Verified session required." },
        { status: 401 }
      );
    }

    if (!smtpUser || !smtpPass) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const accessToken = (
      sessionData?.session as { access_token?: string } | undefined
    )?.access_token;

    if (!accessToken) {
      return NextResponse.json(
        { ok: false, error: "Session token unavailable." },
        { status: 401 }
      );
    }

    // Server-side once-only claim so a verified account can never consume shared SES quota repeatedly
    userClient = createClient(backendUrl, publishableKey, {
      webTokenProvider: async () => accessToken,
    });
    const { data: claimData, error: claimErr } = await userClient.rpc(
      "claim_welcome_email_send"
    );
    const claimRes = claimData as { ok?: boolean; claimed?: boolean } | null;
    if (claimErr || !claimRes?.ok) {
      return NextResponse.json(
        { ok: false, error: "Could not verify welcome email eligibility." },
        { status: 500 }
      );
    }
    if (!claimRes.claimed) {
      return NextResponse.json({ ok: true, alreadySent: true });
    }
    claimedByThisRequest = true;

    const templatePath = path.join(
      process.cwd(),
      "src",
      "emails",
      "welcome.html"
    );
    const rawHtml = await readFile(templatePath, "utf8");
    const appOrigin =
      process.env.NODE_ENV === "production"
        ? "https://goodturncampus.me"
        : origin || "http://localhost:3000";
    const feedUrl = `${appOrigin.replace(/\/+$/, "")}/feed`;

    const html = stripSubjectDirective(rawHtml)
      .replaceAll("{{appName}}", "GoodTurn")
      .replaceAll("{{feedUrl}}", feedUrl);

    const text = [
      "You're officially in the loop.",
      "",
      "Your profile is verified. Ask for a quick hand or help someone nearby — no cash, no awkward IOUs.",
      "",
      `Open live feed: ${feedUrl}`,
      "",
      "Copyright 2026 GoodTurn",
      "Built for real campus & neighborhood loops.",
    ].join("\n");

    await sendSmtpMail({
      host: SMTP_HOST,
      port: SMTP_PORT,
      username: smtpUser,
      password: smtpPass,
      from: FROM_ADDRESS,
      fromName: "GoodTurn",
      to: user.email,
      subject: WELCOME_SUBJECT,
      html,
      text,
    });

    return NextResponse.json({ ok: true, sent: true });
  } catch {
    if (claimedByThisRequest && userClient) {
      try {
        await userClient.rpc("release_welcome_email_claim");
      } catch {
        // Best-effort release so transient failures can retry
      }
    }
    return NextResponse.json(
      { ok: false, error: "Could not send welcome email." },
      { status: 500 }
    );
  }
}
