"use client";

import Link from "next/link";
import { ArrowRight, Clock, RotateCw } from "lucide-react";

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

function Ticket410Artwork() {
  return (
    <div className="relative mx-auto flex h-[190px] w-full max-w-[340px] items-center justify-center sm:h-[225px] sm:max-w-[400px]">
      {/* Thermal paper ticket */}
      <div
        className="relative -ml-10 -rotate-[6deg] rounded-[4px] border border-[#E5E0D5] bg-[#FDFCFA] px-5 py-5 text-left shadow-[0_18px_38px_-14px_rgba(17,17,17,0.22),0_4px_10px_-4px_rgba(17,17,17,0.1)] sm:-ml-14 sm:px-6 sm:py-6"
        style={{
          backgroundImage:
            "linear-gradient(155deg, #FFFFFF 0%, #F5F2EB 42%, #ECE8DF 72%, #FAF8F4 100%)",
        }}
      >
        <div className="w-[128px] border-t border-dashed border-[#A8A29C]/70 pb-2.5 sm:w-[148px]" />
        <p className="font-mono text-[13px] font-bold tracking-[0.06em] text-[#171412] sm:text-[14.5px]">
          LOOP PASS
        </p>
        <p className="my-0.5 text-center font-mono text-[11px] font-bold text-[#7D7873]">
          &bull;
        </p>
        <p className="font-mono text-[13px] font-bold tracking-[0.05em] text-[#171412] sm:text-[14.5px]">
          TIMED OUT
        </p>
        <div className="mt-2.5 border-t border-dashed border-[#A8A29C]/70 pt-2.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[#8E8881]">
          <div className="flex justify-between">
            <span>STATUS</span>
            <span>EXPIRED</span>
          </div>
          <div className="mt-0.5 flex justify-between">
            <span>TOKEN</span>
            <span>USED / OLD</span>
          </div>
          <div className="mt-2 h-px w-full bg-[#E2DDD2]" />
          <p className="mt-1.5 text-center text-[8px] tracking-[0.14em] text-[#A8A29C]">
            GOODTURN CAMPUS
          </p>
        </div>
      </div>

      {/* Tilted electric-lime sticker */}
      <div className="absolute right-4 top-6 z-10 inline-flex rotate-[10deg] items-center gap-1.5 rounded-[5px] bg-[#D8F944] px-3 py-1.5 text-[11px] font-extrabold tracking-[0.04em] text-[#111111] shadow-[0_10px_22px_-10px_rgba(17,17,17,0.35)] sm:right-6 sm:top-7 sm:px-3.5 sm:text-[12px]">
        <Clock className="h-3.5 w-3.5 stroke-[2.6]" />
        <span>PASS EXPIRED</span>
      </div>

      {/* Subtle burnt-orange carabiner pill ring accent */}
      <div
        aria-hidden="true"
        className="absolute bottom-3 right-8 h-[88px] w-[54px] rotate-[22deg] rounded-[26px] border-[11px] border-[#D6360D] shadow-[inset_0_2px_4px_rgba(255,255,255,0.35),0_14px_26px_-10px_rgba(214,54,13,0.45)] sm:bottom-4 sm:right-12 sm:h-[104px] sm:w-[62px] sm:border-[12px]"
      >
        <span className="absolute -left-[2px] top-1/2 h-6 w-[4px] -translate-y-1/2 rounded-full bg-[#FF9D2E]/80" />
      </div>
    </div>
  );
}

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
  const imageSrc =
    variant === "404"
      ? "/assets/errors/error-404.jpg"
      : variant === "500"
        ? "/assets/errors/error-500.jpg"
        : null;

  const buttonClasses = is500
    ? "inline-flex h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#141414] px-6 text-[14px] font-semibold text-white shadow-[0_12px_24px_-12px_rgba(17,17,17,0.5)] transition-[background-color,transform] duration-150 hover:bg-[#262626] active:scale-[0.98]"
    : "inline-flex h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#FF5722] px-6 text-[14px] font-semibold text-white shadow-[0_12px_24px_-12px_rgba(255,87,34,0.55)] transition-[background-color,transform] duration-150 hover:bg-[#E64A19] active:scale-[0.98]";

  return (
    <div className="flex min-h-dvh w-full flex-col justify-between bg-[#F8F7F3] text-[#111111] font-[family-name:var(--font-body)]">
      {/* Main centered scene */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12 text-center sm:px-8">
        <div className="relative flex w-full max-w-[680px] flex-col items-center justify-center">
          {/* Giant watermark numeral + flat-lay visual */}
          <div className="relative flex w-full items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none select-none font-[family-name:var(--font-display)] text-[clamp(7.5rem,28vw,15.5rem)] font-bold leading-[0.82] tracking-[-0.05em] text-[#E6E3DA]"
            >
              {variant}
            </span>

            {imageSrc ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <img
                  src={imageSrc}
                  alt={
                    variant === "404"
                      ? "Dead end 404 campus essentials"
                      : "0% battery 500 power bank"
                  }
                  className="h-auto w-[78%] max-w-[440px] select-none object-contain mix-blend-multiply sm:w-[70%] sm:max-w-[490px]"
                  draggable={false}
                />
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <Ticket410Artwork />
              </div>
            )}
          </div>

          {/* Headline */}
          <h1 className="mt-6 font-[family-name:var(--font-display)] text-[clamp(1.75rem,5vw,2.65rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#0D0D0D] sm:mt-8">
            {heading}
          </h1>

          {/* Subtitle */}
          <p className="mt-3 max-w-[430px] text-[14.5px] leading-[1.55] text-[#6B655E] sm:text-[15.5px]">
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
