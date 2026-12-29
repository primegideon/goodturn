"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Monitor, Moon, Smartphone, Sun } from "lucide-react";
import { UTurnSpinner } from "@/components/UTurnSpinner";

interface EmailMeta {
  id: "claimed" | "completed-helper" | "completed-requester" | "password-reset";
  label: string;
  subject: string;
}

const EMAILS: EmailMeta[] = [
  {
    id: "claimed",
    label: "Claim Accepted",
    subject: 'Someone stepped up — "USB-C charger near Snell Library" on GoodTurn',
  },
  {
    id: "completed-helper",
    label: "Completed (Helper)",
    subject: 'Legendary move — assist verified for "USB-C charger near Snell Library"',
  },
  {
    id: "completed-requester",
    label: "Completed (Requester)",
    subject: 'Favor sorted — "USB-C charger near Snell Library" is complete',
  },
  {
    id: "password-reset",
    label: "Password Reset",
    subject: "Brain lag? Reset your GoodTurn password",
  },
];

function EmailPreviewWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("template");
  const initialId = EMAILS.some((item) => item.id === initialParam)
    ? (initialParam as EmailMeta["id"])
    : "claimed";

  const [activeId, setActiveId] = useState<EmailMeta["id"]>(initialId);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const activeEmail =
    EMAILS.find((item) => item.id === activeId) ?? EMAILS[0];

  function selectTemplate(id: EmailMeta["id"]) {
    setActiveId(id);
    router.replace(`/emails/preview?template=${id}`, { scroll: false });
  }

  const iframeSrc = `/api/email/preview?template=${activeEmail.id}&theme=${theme}`;

  return (
    <div className="min-h-dvh w-full bg-[#FCFBF9] text-[#111111] font-[family-name:var(--font-body)]">
      <header className="sticky top-0 z-20 border-b border-[#E3DFD6] bg-[#FCFBF9]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3.5">
            <Link
              href="/"
              aria-label="GoodTurn home"
              className="inline-flex items-center transition-opacity hover:opacity-80"
            >
              <Image
                src="/assets/brand/goodturn-wordmark.png"
                width={797}
                height={148}
                priority
                alt="GoodTurn"
                className="h-[22px] w-auto object-contain"
              />
            </Link>
            <span className="h-4 w-px bg-[#D7D2C8]" aria-hidden="true" />
            <h1 className="text-[14px] font-semibold tracking-[-0.01em] text-[#4B4743]">
              Email Previews
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Preview viewport"
              className="inline-flex items-center rounded-full border border-[#E0DBD0] bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                aria-pressed={viewport === "desktop"}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition-colors ${
                  viewport === "desktop"
                    ? "bg-[#111111] text-white"
                    : "text-[#4B4743] hover:text-[#111111]"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                aria-pressed={viewport === "mobile"}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold transition-colors ${
                  viewport === "mobile"
                    ? "bg-[#111111] text-white"
                    : "text-[#4B4743] hover:text-[#111111]"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Mobile
              </button>
            </div>

            <div
              role="group"
              aria-label="Preview color theme"
              className="inline-flex items-center rounded-full border border-[#E0DBD0] bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setTheme("light")}
                aria-pressed={theme === "light"}
                aria-label="Light mode preview"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  theme === "light"
                    ? "bg-[#D8FF3E] text-[#111111]"
                    : "text-[#4B4743] hover:text-[#111111]"
                }`}
              >
                <Sun className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                aria-pressed={theme === "dark"}
                aria-label="Dark mode preview"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
                  theme === "dark"
                    ? "bg-[#111111] text-[#D8FF3E]"
                    : "text-[#4B4743] hover:text-[#111111]"
                }`}
              >
                <Moon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <nav
          aria-label="Email templates"
          className="mx-auto flex max-w-[1100px] items-center gap-2 overflow-x-auto px-5 pb-3 sm:px-8"
        >
          {EMAILS.map((email) => {
            const isActive = email.id === activeId;
            return (
              <button
                key={email.id}
                type="button"
                onClick={() => selectTemplate(email.id)}
                aria-pressed={isActive}
                className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                  isActive
                    ? "bg-[#E5390D] text-white"
                    : "border border-[#E0DBD0] bg-white text-[#4B4743] hover:border-[#111111] hover:text-[#111111]"
                }`}
              >
                {email.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto flex max-w-[1100px] flex-col items-center px-5 py-8 sm:px-8">
        <div
          className={`w-full overflow-hidden rounded-[22px] border border-[#E3DFD6] shadow-[0_22px_54px_-28px_rgba(17,17,17,0.16)] transition-[max-width] duration-200 ${
            viewport === "mobile" ? "max-w-[390px]" : "max-w-[820px]"
          } ${theme === "dark" ? "bg-[#11100F]" : "bg-white"}`}
        >
          <div
            className={`flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-5 py-3 text-[13px] ${
              theme === "dark"
                ? "border-[#2E2925] bg-[#1C1917] text-[#B8B1A9]"
                : "border-[#ECE8DF] bg-[#FCFBFA] text-[#4B4743]"
            }`}
          >
            <span className="font-semibold uppercase tracking-[0.06em] text-[10.5px] opacity-75">
              Subject
            </span>
            <span
              className={`font-semibold ${
                theme === "dark" ? "text-[#FCFBF9]" : "text-[#111111]"
              }`}
            >
              {activeEmail.subject}
            </span>
          </div>

          <iframe
            key={`${activeEmail.id}-${theme}`}
            title={`${activeEmail.label} email preview`}
            src={iframeSrc}
            className="block h-[760px] w-full border-0"
          />
        </div>
      </main>
    </div>
  );
}

export default function EmailPreviewPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#FCFBF9]">
          <UTurnSpinner size="lg" label="Loading email previews" />
        </div>
      }
    >
      <EmailPreviewWorkspace />
    </Suspense>
  );
}
