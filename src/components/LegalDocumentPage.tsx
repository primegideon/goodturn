"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import {
  clearLocalUserData,
  getSessionMarker,
  hasLiveBackend,
  isSessionInactive,
  markSignedOut,
} from "@/lib/preview-store";
import { LEGAL_DOCUMENTS, LegalDocKey } from "@/lib/legal-content";

import { resolveRouteAccess } from "@/lib/navigation-guard";
import { UTurnSpinner } from "@/components/UTurnSpinner";

function useLegalNavigationState(otherHref: string) {
  const searchParams = useSearchParams();
  const fromParam = searchParams.get("from");
  const [redirecting, setRedirecting] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkAuthAndRedirect() {
      const marker = getSessionMarker();
      if (isSessionInactive()) {
        markSignedOut();
        clearLocalUserData();
        if (hasLiveBackend()) {
          try {
            await getBackendClient().auth.signOut();
          } catch {
            // Stay signed out on legal page
          }
        }
        if (active) {
          setSignedIn(false);
          setRedirecting(false);
        }
        return;
      }
      if (!hasLiveBackend()) {
        const decision = resolveRouteAccess({
          routeKind: "legal",
          hasLiveBackend: false,
          sessionMarker: marker,
          hasUser: false,
          emailVerified: false,
        });
        if (!decision.allow && decision.redirectTo && active) {
          setRedirecting(true);
          window.location.replace(decision.redirectTo);
        } else if (active) {
          setSignedIn(marker === "signed_in");
          setRedirecting(false);
        }
        return;
      }

      try {
        const { data } = await getBackendClient().auth.getSession();
        const user = data?.session?.user;
        if (!active) return;

        setSignedIn(Boolean(user));

        const decision = resolveRouteAccess({
          routeKind: "legal",
          hasLiveBackend: true,
          sessionMarker: marker,
          hasUser: Boolean(user),
          emailVerified: user?.emailVerified !== false,
        });

        if (!decision.allow && decision.redirectTo) {
          setRedirecting(true);
          window.location.replace(decision.redirectTo);
        } else {
          setRedirecting(false);
        }
      } catch {
        if (active) setRedirecting(false);
      }
    }

    const onRecheck = () => {
      void checkAuthAndRedirect();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "goodturn_session_state_v1") {
        void checkAuthAndRedirect();
      }
    };

    void checkAuthAndRedirect();
    window.addEventListener("pageshow", onRecheck);
    window.addEventListener("popstate", onRecheck);
    window.addEventListener("focus", onRecheck);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("pageshow", onRecheck);
      window.removeEventListener("popstate", onRecheck);
      window.removeEventListener("focus", onRecheck);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const preservedOtherHref = fromParam
    ? `${otherHref}?from=${encodeURIComponent(fromParam)}`
    : otherHref;

  let backHref = signedIn ? "/feed" : "/auth?mode=signup";
  let backLabel = signedIn ? "Back to Feed" : "Back to sign up";
  if (fromParam === "about") {
    backHref = "/about";
    backLabel = "Back to About";
  } else if (fromParam === "home") {
    backHref = "/";
    backLabel = "Back home";
  } else if (fromParam === "login") {
    backHref = "/auth";
    backLabel = "Back to Login";
  }

  return { redirecting, preservedOtherHref, backHref, backLabel };
}

function LegalHeaderInner({ docKey }: { docKey: LegalDocKey }) {
  const otherKey: LegalDocKey = docKey === "terms" ? "privacy" : "terms";
  const otherDoc = LEGAL_DOCUMENTS[otherKey];
  const { redirecting, preservedOtherHref, backHref, backLabel } =
    useLegalNavigationState(otherDoc.href);

  if (redirecting) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FCFBF9] dark:bg-[#0F0D0C]"
      >
        <UTurnSpinner size="lg" label="Opening your campus feed" />
      </div>
    );
  }

  return (
    <header className="sticky top-0 z-20 border-b border-[#E6D5BD]/90 bg-[#FFF4E4]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[780px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
        <Link
          href="/"
          aria-label="GoodTurn home"
          className="inline-flex shrink-0 items-center transition-opacity hover:opacity-80"
        >
          <img
            src="/assets/brand/goodturn-wordmark.png"
            alt="GoodTurn"
            className="h-[18px] w-auto object-contain sm:h-[20px]"
          />
        </Link>

        <div className="flex min-w-0 shrink-0 items-center gap-2.5 text-[12px] font-semibold sm:gap-4 sm:text-[13px]">
          <Link
            href={preservedOtherHref}
            className="hidden whitespace-nowrap text-[#4B4743] transition-colors hover:text-[#0D0D0D] sm:inline"
          >
            {otherDoc.title}
          </Link>
          <Link
            href={backHref}
            className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#E5390D] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#C9300A] sm:h-9 sm:px-3.5 sm:text-[12.5px]"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>{backLabel}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function LegalDocumentPage({ docKey }: { docKey: LegalDocKey }) {
  const doc = LEGAL_DOCUMENTS[docKey];
  const otherKey: LegalDocKey = docKey === "terms" ? "privacy" : "terms";
  const otherDoc = LEGAL_DOCUMENTS[otherKey];

  return (
    <div className="min-h-screen bg-[#FFF4E4] text-[#111111] font-[family-name:var(--font-body)]">
      <Suspense
        fallback={
          <header className="sticky top-0 z-20 border-b border-[#E6D5BD]/90 bg-[#FFF4E4]/90 backdrop-blur-md">
            <div className="mx-auto flex h-14 max-w-[780px] items-center justify-between gap-4 px-5 sm:px-8">
              <img
                src="/assets/brand/goodturn-wordmark.png"
                alt="GoodTurn"
                className="h-[20px] w-auto object-contain"
              />
            </div>
          </header>
        }
      >
        <LegalHeaderInner docKey={docKey} />
      </Suspense>

      <main className="mx-auto max-w-[65ch] px-5 py-12 sm:px-8 sm:py-16">
        <h1 className="font-[family-name:var(--font-display)] text-[38px] leading-[1.06] tracking-[-0.03em] text-[#0D0D0D] sm:text-[52px]">
          {doc.title}
        </h1>

        <div className="mt-10 space-y-8 text-[15.5px] leading-[1.72] text-[#1F1B18]">
          <section>
            <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#0D0D0D]">
              Introduction
            </h2>
            <p className="mt-2.5">{doc.intro}</p>
          </section>

          {doc.sections.map((section) => (
            <section key={section.id} id={section.id}>
              <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#0D0D0D]">
                {section.heading}
              </h2>
              {section.paragraphs?.map((para, idx) => (
                <p key={idx} className="mt-2.5">
                  {para}
                </p>
              ))}
              {section.bullets && (
                <ul className="mt-3 list-disc space-y-2 pl-5">
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <footer className="mt-14 border-t border-[#E6D5BD] pt-6 flex flex-wrap items-center justify-between gap-4 text-[13.5px] text-[#4B4743]">
          <span>
            Questions? Email{" "}
            <a
              href="mailto:support@goodturncampus.me"
              className="font-semibold text-[#E5390D] underline underline-offset-2 hover:text-[#C9300A]"
            >
              support@goodturncampus.me
            </a>
          </span>
          <Link
            href={otherDoc.href}
            className="font-semibold text-[#0D0D0D] underline underline-offset-2 hover:text-[#E5390D]"
          >
            Read {otherDoc.title}
          </Link>
        </footer>
      </main>
    </div>
  );
}
