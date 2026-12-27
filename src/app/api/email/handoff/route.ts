import { readFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import {
  createServerAdmin,
  createServerAuth,
} from "@aws-amplifygen3/auth-js/server";
import { sendSmtpMail } from "@/lib/smtp";

const FROM_ADDRESS = "noreply@goodturncampus.me";
const SMTP_HOST = "email-smtp.us-east-1.amazonaws.com";
const SMTP_PORT = 587;

type HandoffEvent = "claimed" | "completed";

interface HandoffEmailBody {
  requestId?: number;
  event?: HandoffEvent;
}

function stripSubjectDirective(html: string): string {
  return html.replace(/^\s*\{\{!subject:[^\r\n]*\}\}\s*/i, "");
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function renderTemplate(
  filename: string,
  vars: Record<string, string>
): Promise<string> {
  const templatePath = path.join(process.cwd(), "src", "emails", filename);
  let html = stripSubjectDirective(await readFile(templatePath, "utf8"));
  for (const [key, value] of Object.entries(vars)) {
    html = html.replaceAll(`{{${key}}}`, escapeHtml(value));
  }
  return html;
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

  let body: HandoffEmailBody = {};
  try {
    const raw = await request.text();
    if (raw.length > 2048) {
      return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 413 });
    }
    body = (JSON.parse(raw) as HandoffEmailBody) ?? {};
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const requestId = Number(body.requestId);
  const event = body.event;
  if (
    !Number.isInteger(requestId) ||
    requestId <= 0 ||
    (event !== "claimed" && event !== "completed")
  ) {
    return NextResponse.json({ ok: false, error: "Invalid parameters." }, { status: 400 });
  }

  const backendUrl = process.env.AMPLIFY_BACKEND_URL?.trim().replace(/\/+$/, "");
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim();
  const smtpUser = (
    process.env.WEB_SMTP_USERNAME ?? process.env.SMTP_USERNAME
  )?.trim();
  const smtpPass = (
    process.env.WEB_SMTP_PASSWORD ?? process.env.SMTP_PASSWORD
  )?.trim();

  if (!backendUrl || !publishableKey || !smtpUser || !smtpPass) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  try {
    const serverAuth = createServerAuth({
      baseUrl: `${backendUrl}/auth`,
      publishableKey,
      cookies: await cookies(),
    });
    const { data: sessionData, error: sessionErr } =
      await serverAuth.getSession();
    const user = !sessionErr ? sessionData?.session?.user : undefined;
    const accessToken = (
      sessionData?.session as { access_token?: string } | undefined
    )?.access_token;

    if (!user?.id || !accessToken || user.emailVerified !== true) {
      return NextResponse.json(
        { ok: false, error: "Verified session required." },
        { status: 401 }
      );
    }

    const userClient = createClient(backendUrl, publishableKey, {
      webTokenProvider: async () => accessToken,
    });
    const { data: reqData, error: reqErr } = await userClient
      .from("requests")
      .select("id, title, status, requester_id, helper_id")
      .eq("id", requestId)
      .maybeSingle();

    const row = reqData as {
      id: number;
      title: string;
      status: string;
      requester_id: string;
      helper_id: string | null;
    } | null;

    if (reqErr || !row) {
      return NextResponse.json({ ok: false, error: "Request not found." }, { status: 404 });
    }

    const isParticipant =
      row.requester_id === user.id || row.helper_id === user.id;
    if (!isParticipant) {
      return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
    }

    const appOrigin =
      process.env.NODE_ENV === "production"
        ? "https://goodturncampus.me"
        : origin || "http://localhost:3000";
    const baseOrigin = appOrigin.replace(/\/+$/, "");
    const requestUrl = `${baseOrigin}/requests/${row.id}`;
    const feedUrl = `${baseOrigin}/feed`;
    const admin = createServerAdmin({ baseUrl: `${backendUrl}/auth` });

    if (event === "claimed") {
      if (row.status !== "claimed" || row.helper_id !== user.id) {
        return NextResponse.json({ ok: true, skipped: true });
      }
      const { data: reqUser } = await admin.getUser({ id: row.requester_id });
      const requesterEmail = reqUser?.user?.email;
      if (!requesterEmail) {
        return NextResponse.json({ ok: true, skipped: true });
      }

      const html = await renderTemplate("request-claimed.html", {
        appName: "GoodTurn",
        requestTitle: row.title,
        actionUrl: requestUrl,
      });
      const text = [
        "Someone's got your back.",
        "",
        `A classmate just claimed your request ("${row.title}").`,
        "Hop in to check your 4-digit Safety PIN and coordinate the meetup — no ghosting allowed.",
        "",
        `Open handoff & PIN: ${requestUrl}`,
      ].join("\n");

      await sendSmtpMail({
        host: SMTP_HOST,
        port: SMTP_PORT,
        username: smtpUser,
        password: smtpPass,
        from: FROM_ADDRESS,
        fromName: "GoodTurn",
        to: requesterEmail,
        subject: `Someone claimed "${row.title}" on GoodTurn`,
        html,
        text,
      });
      return NextResponse.json({ ok: true, sent: 1 });
    }

    // event === "completed"
    if (row.status !== "completed" || !row.helper_id) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const [{ data: reqUser }, { data: helperUser }] = await Promise.all([
      admin.getUser({ id: row.requester_id }),
      admin.getUser({ id: row.helper_id }),
    ]);

    const jobs: Promise<void>[] = [];

    if (reqUser?.user?.email) {
      const html = await renderTemplate("handoff-completed-requester.html", {
        appName: "GoodTurn",
        requestTitle: row.title,
        actionUrl: requestUrl,
      });
      const text = [
        "All sorted. Loop closed.",
        "",
        `Your request ("${row.title}") was verified with your 4-digit Safety PIN. Glad campus came through for you.`,
        "",
        `View completed request: ${requestUrl}`,
      ].join("\n");
      jobs.push(
        sendSmtpMail({
          host: SMTP_HOST,
          port: SMTP_PORT,
          username: smtpUser,
          password: smtpPass,
          from: FROM_ADDRESS,
          fromName: "GoodTurn",
          to: reqUser.user.email,
          subject: `All sorted — "${row.title}" is complete`,
          html,
          text,
        })
      );
    }

    if (helperUser?.user?.email) {
      const html = await renderTemplate("handoff-completed-helper.html", {
        appName: "GoodTurn",
        requestTitle: row.title,
        actionUrl: feedUrl,
      });
      const text = [
        "Massive W. Assist verified.",
        "",
        `You entered the 4-digit Safety PIN and completed the handoff for "${row.title}". Good karma officially logged on campus.`,
        "",
        `Browse more requests: ${feedUrl}`,
      ].join("\n");
      jobs.push(
        sendSmtpMail({
          host: SMTP_HOST,
          port: SMTP_PORT,
          username: smtpUser,
          password: smtpPass,
          from: FROM_ADDRESS,
          fromName: "GoodTurn",
          to: helperUser.user.email,
          subject: `Massive W — assist verified for "${row.title}"`,
          html,
          text,
        })
      );
    }

    await Promise.allSettled(jobs);
    return NextResponse.json({ ok: true, sent: jobs.length });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not send handoff email." },
      { status: 500 }
    );
  }
}
