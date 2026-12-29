import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const TEMPLATE_FILES: Record<string, string[]> = {
  claimed: ["src", "emails", "request-claimed.html"],
  "completed-helper": ["src", "emails", "handoff-completed-helper.html"],
  "completed-requester": ["src", "emails", "handoff-completed-requester.html"],
  "password-reset": ["email-templates", "passwordReset.html"],
};

const SAMPLE_VARS: Record<string, string> = {
  appName: "GoodTurn",
  requestTitle: "USB-C charger near Snell Library",
  actionUrl: "/requests/demo",
  resetUrl: "/auth/reset?token=demo",
  feedUrl: "/feed",
};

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

function buildThemeOverride(theme: string | null): string {
  if (theme === "dark") {
    return `<style type="text/css">
      .email-bg { background-color: #11100f !important; }
      .email-card { background-color: #1c1917 !important; border-color: #2e2925 !important; }
      .email-hero-frame { background-color: #ffffff !important; border-radius: 16px !important; padding: 12px 16px !important; }
      .email-title { color: #f8f7f3 !important; }
      .email-copy { color: #b8b1a9 !important; }
      .email-footer { color: #8c857e !important; }
      .light-only { display: none !important; max-height: 0 !important; overflow: hidden !important; line-height: 0 !important; font-size: 0 !important; }
      .dark-only { display: block !important; max-height: none !important; overflow: visible !important; line-height: normal !important; font-size: inherit !important; }
    </style>`;
  }

  return `<style type="text/css">
    @media (prefers-color-scheme: dark) {
      .email-bg { background-color: #f6f4ef !important; }
      .email-card { background-color: #ffffff !important; border-color: #ece8df !important; }
      .email-hero-frame { background-color: transparent !important; border-radius: 0 !important; padding: 0 !important; }
      .email-title { color: #111111 !important; }
      .email-copy { color: #59534e !important; }
      .email-footer { color: #8f8880 !important; }
      .light-only { display: block !important; max-height: none !important; overflow: visible !important; line-height: normal !important; font-size: inherit !important; }
      .dark-only { display: none !important; max-height: 0 !important; overflow: hidden !important; line-height: 0 !important; font-size: 0 !important; }
    }
  </style>`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const templateId = searchParams.get("template") ?? "claimed";
  const theme = searchParams.get("theme") ?? "light";

  const relativeParts = TEMPLATE_FILES[templateId];
  if (!relativeParts) {
    return NextResponse.json({ error: "Unknown template." }, { status: 404 });
  }

  const filePath = path.join(process.cwd(), ...relativeParts);
  const rawHtml = await readFile(filePath, "utf8");
  let html = stripSubjectDirective(rawHtml);

  for (const [key, value] of Object.entries(SAMPLE_VARS)) {
    html = html.replaceAll(`{{${key}}}`, escapeHtml(value));
  }

  // Point asset URLs to local public assets so previews reflect latest edits immediately
  html = html.replaceAll("https://goodturncampus.me/assets/", "/assets/");

  // Prevent navigation away from preview when clicking links inside the iframe
  html = html.replace(
    "</head>",
    `${buildThemeOverride(theme)}\n<base target="_top" /></head>`
  );

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
