import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { sendSmtpMail } from "@/lib/smtp";

const FROM_ADDRESS = "noreply@goodturncampus.me";
const SUPPORT_ADDRESS = "support@goodturncampus.me";
const SMTP_HOST = "email-smtp.us-east-1.amazonaws.com";
const SMTP_PORT = 587;

interface ReportEmailBody {
  requestId?: number;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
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

  let body: ReportEmailBody = {};
  try {
    const raw = await request.text();
    if (raw.length > 1024) {
      return NextResponse.json(
        { ok: false, error: "Invalid request." },
        { status: 413 }
      );
    }
    body = (JSON.parse(raw) as ReportEmailBody) ?? {};
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400 }
    );
  }

  const requestId = Number(body.requestId);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    return NextResponse.json(
      { ok: false, error: "Invalid request ID." },
      { status: 400 }
    );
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

    const { data: reportRow, error: reportErr } = await userClient
      .from("reports")
      .select("id, request_id, reason, created_at")
      .eq("request_id", requestId)
      .eq("reporter_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const report = reportRow as {
      id: number;
      request_id: number;
      reason: string;
      created_at: string;
    } | null;

    if (reportErr || !report) {
      return NextResponse.json(
        { ok: false, error: "Report not found." },
        { status: 404 }
      );
    }

    // Atomically claim the one-time email alert so repeated POSTs cannot spam support.
    const { data: claimed, error: claimErr } = await userClient.rpc(
      "claim_report_alert",
      { p_request_id: requestId }
    );
    if (claimErr || claimed !== true) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const { data: reqRow } = await userClient
      .from("requests")
      .select("id, title, status, rough_location, requester_id, school_id")
      .eq("id", requestId)
      .maybeSingle();

    const req = reqRow as {
      id: number;
      title: string;
      status: string;
      rough_location: string;
      requester_id: string;
      school_id: number;
    } | null;

    let schoolName = "Unknown school";
    if (req?.school_id) {
      const { data: schoolRow } = await userClient
        .from("schools")
        .select("name")
        .eq("id", req.school_id)
        .maybeSingle();
      const s = schoolRow as { name?: string } | null;
      if (s?.name) schoolName = s.name;
    }

    const { data: reporterProf } = await userClient
      .from("profiles")
      .select("full_name")
      .eq("user_id", user.id)
      .maybeSingle();
    const reporterName =
      (reporterProf as { full_name?: string } | null)?.full_name || "Student";

    const title = req?.title || `Request #${requestId}`;
    const subject = `Safety report #${report.id} — "${title}" (${schoolName})`;

    const text = [
      "A GoodTurn safety report was submitted.",
      "",
      `Report ID: #${report.id}`,
      `Request ID: #${requestId}`,
      `Request Title: ${title}`,
      `Status: ${req?.status || "unknown"}`,
      `School: ${schoolName}`,
      `Area: ${req?.rough_location || "unknown"}`,
      `Requester ID: ${req?.requester_id || "unknown"}`,
      `Reported by: ${reporterName} (${user.id})`,
      `Submitted at: ${report.created_at}`,
      "",
      "Reason:",
      report.reason,
    ].join("\n");

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111111; max-width: 600px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px; font-size: 20px;">Safety report #${report.id}</h2>
        <p style="margin: 0 0 16px; color: #4B4743; font-size: 14px;">A student submitted a report inside GoodTurn.</p>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
          <tr><td style="padding: 6px 0; color: #6B6661; width: 130px;">Request</td><td style="padding: 6px 0; font-weight: 600;">#${requestId} — ${escapeHtml(title)}</td></tr>
          <tr><td style="padding: 6px 0; color: #6B6661;">Status</td><td style="padding: 6px 0;">${escapeHtml(req?.status || "unknown")}</td></tr>
          <tr><td style="padding: 6px 0; color: #6B6661;">School</td><td style="padding: 6px 0;">${escapeHtml(schoolName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #6B6661;">Area</td><td style="padding: 6px 0;">${escapeHtml(req?.rough_location || "unknown")}</td></tr>
          <tr><td style="padding: 6px 0; color: #6B6661;">Requester ID</td><td style="padding: 6px 0; font-family: monospace; font-size: 12px;">${escapeHtml(req?.requester_id || "unknown")}</td></tr>
          <tr><td style="padding: 6px 0; color: #6B6661;">Reporter</td><td style="padding: 6px 0;">${escapeHtml(reporterName)} (<span style="font-family: monospace; font-size: 12px;">${escapeHtml(user.id)}</span>)</td></tr>
          <tr><td style="padding: 6px 0; color: #6B6661;">Submitted</td><td style="padding: 6px 0;">${escapeHtml(report.created_at)}</td></tr>
        </table>
        <div style="background: #FAF9F5; border: 1px solid #E3DFD6; border-radius: 12px; padding: 14px;">
          <div style="font-size: 12px; font-weight: 600; color: #6B6661; margin-bottom: 6px;">REASON</div>
          <div style="font-size: 14px; line-height: 1.5; white-space: pre-wrap;">${escapeHtml(report.reason)}</div>
        </div>
      </div>
    `.trim();

    await sendSmtpMail({
      host: SMTP_HOST,
      port: SMTP_PORT,
      username: smtpUser,
      password: smtpPass,
      from: FROM_ADDRESS,
      fromName: "GoodTurn Safety",
      to: SUPPORT_ADDRESS,
      subject,
      html,
      text,
    });

    return NextResponse.json({ ok: true, sent: 1 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not send report alert." },
      { status: 500 }
    );
  }
}
