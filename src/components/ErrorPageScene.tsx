"use client";

import Link from "next/link";
import { ArrowRight, RotateCw } from "lucide-react";

export type ErrorVariant = "404" | "500" | "410";

interface ErrorPageSceneProps {
  variant: ErrorVariant;
  heading: string;
  subtitle: string;
  primaryLabel: string;
  primaryHref?: string;
  onPrimaryAction?: () => void;
  primaryIcon?: "arrow" | "retry";
  footerPrompt?: string;
  footerLinkLabel?: string;
  footerLinkHref?: string;
  digest?: string;
}

const META_BY_VARIANT: Record<
  ErrorVariant,
  { statusBadge: string; imageSrc: string; imageAlt: string }
> = {
  "404": {
    statusBadge: "STATUS • 404",
    imageSrc: "/assets/errors/error-404.jpg",
    imageAlt: "404 — Dead end",
  },
  "500": {
    statusBadge: "STATUS • 500",
    imageSrc: "/assets/errors/error-500.jpg",
    imageAlt: "500 — 0% battery",
  },
  "410": {
    statusBadge: "STATUS • EXPIRED",
    imageSrc: "/assets/errors/error-410.jpg",
    imageAlt: "410 — Pass expired",
  },
};

export function ErrorPageScene({
  variant,
  heading,
  subtitle,
  primaryLabel,
  primaryHref,
  onPrimaryAction,
  primaryIcon = "arrow",
  footerPrompt = "Need help?",
  footerLinkLabel,
  footerLinkHref,
  digest,
}: ErrorPageSceneProps) {
  const is500 = variant === "500";
  const meta = META_BY_VARIANT[variant];

  const buttonClasses = is500
    ? "inline-flex h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#141414] px-6 text-[14px] font-semibold text-white shadow-[0_12px_24px_-12px_rgba(17,17,17,0.45)] transition-[background-color,transform] duration-150 hover:bg-[#262626] active:scale-[0.98]"
    : "inline-flex h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#FF5722] px-6 text-[14px] font-semibold text-white shadow-[0_12px_24px_-12px_rgba(255,87,34,0.5)] transition-[background-color,transform] duration-150 hover:bg-[#E64A19] active:scale-[0.98]";

  return (
    <div className="flex min-h-dvh w-full flex-col justify-between bg-[#F8F7F3] text-[#111111] font-[family-name:var(--font-body)]">
      {/* Quiet top bar matching mockups with real GoodTurn wordmark */}
      <header className="w-full border-b border-[#ECE9E1] px-5 sm:px-10">
        <div className="mx-auto flex h-[60px] w-full max-w-[1160px] items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="GoodTurn home"
            className="inline-flex shrink-0 items-center transition-opacity hover:opacity-80"
          >
            <img
              src="/assets/brand/goodturn-wordmark.png"
              alt="GoodTurn"
              className="h-[21px] w-auto object-contain sm:h-[23px]"
            />
          </Link>

          <span className="inline-flex shrink-0 items-center rounded-[7px] bg-[#EFECE4] px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-[0.06em] text-[#6B655E]">
            {meta.statusBadge}
          </span>
        </div>
      </header>

      {/* Main centered scene */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 pb-14 pt-6 text-center sm:px-8">
        <div className="flex w-full max-w-[820px] flex-col items-center justify-center">
          {/* Authentic flat-lay artwork blended seamlessly into #F8F7F3 */}
          <div className="w-full max-w-[580px] sm:max-w-[660px]">
            <img
              src={meta.imageSrc}
              alt={meta.imageAlt}
              className="mx-auto block h-auto w-full select-none object-contain mix-blend-multiply"
              draggable={false}
            />
          </div>

          {/* Headline — stays on one crisp line on desktop */}
          <h1 className="mt-4 max-w-[780px] text-balance font-[family-name:var(--font-display)] text-[clamp(1.65rem,4.2vw,2.5rem)] font-bold leading-[1.12] tracking-[-0.03em] text-[#0D0D0D] sm:mt-5">
            {heading}
          </h1>

          {/* Subtitle */}
          <p className="mt-3 max-w-[460px] text-[14.5px] leading-[1.55] text-[#6B655E] sm:text-[15.5px]">
            {subtitle}
          </p>

          {/* Optional digest for 500 reference */}
          {digest && (
            <p className="mt-2 font-mono text-[11px] text-[#9A938C]">
              Ref: {digest}
            </p>
          )}

          {/* Single crisp CTA */}
          <div className="mt-7">
            {onPrimaryAction ? (
              <button
                type="button"
                onClick={onPrimaryAction}
                className={buttonClasses}
              >
                <span>{primaryLabel}</span>
                {primaryIcon === "retry" ? (
                  <RotateCw className="h-4 w-4" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
              </button>
            ) : (
              <Link href={primaryHref || "/feed"} className={buttonClasses}>
                <span>{primaryLabel}</span>
                {primaryIcon === "retry" ? (
                  <RotateCw className="h-4 w-4" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
              </Link>
            )}
          </div>
        </div>
      </main>

      {/* Quiet bottom footer */}
      <footer className="w-full border-t border-[#ECE9E1] px-5 py-5 text-center text-[12.5px] text-[#7D7873]">
        <span>GoodTurn &copy; 2026</span>
        {footerLinkLabel && footerLinkHref && (
          <>
            <span className="mx-1.5" aria-hidden="true">
              &bull;
            </span>
            <span>{footerPrompt} </span>
            <Link
              href={footerLinkHref}
              className="underline decoration-[#CFC9BE] underline-offset-2 transition-colors hover:text-[#111111]"
            >
              {footerLinkLabel}
            </Link>
          </>
        )}
      </footer>
    </div>
  );
}
