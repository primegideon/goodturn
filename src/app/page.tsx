import Link from "next/link";
import { LandingSessionRedirect } from "@/components/LandingSessionRedirect";

export default function HomePage() {
  return (
    <div className="jampolls-canvas font-[family-name:var(--font-body)] min-h-screen w-full overflow-x-clip text-[#0A0A0A] flex flex-col">
      <LandingSessionRedirect />

      {/* Floating pill navigation bar */}
      <header className="w-full px-4 pt-4 sm:px-8 sm:pt-5 lg:px-12">
        <div className="mx-auto flex h-[64px] w-full max-w-[1320px] items-center justify-between rounded-full border border-black/[0.06] bg-white/80 px-5 shadow-[0_6px_28px_-14px_rgba(32,12,26,0.12)] backdrop-blur-md sm:h-[72px] sm:px-7">
          <Link
            href="/"
            aria-label="GoodTurn home"
            className="inline-flex shrink-0 items-center transition-opacity hover:opacity-80"
          >
            <img
              src="/assets/brand/goodturn-wordmark.png"
              alt="GoodTurn"
              className="h-[22px] w-auto object-contain sm:h-[26px]"
            />
          </Link>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <Link
              href="/about"
              className="inline-flex h-[36px] items-center justify-center rounded-full border border-black/[0.1] bg-white px-4 text-[13.5px] font-medium text-[#111111] transition-[background-color,transform] duration-150 hover:bg-neutral-50 active:scale-[0.97] sm:h-[44px] sm:px-6 sm:text-[15px]"
            >
              About
            </Link>
            <Link
              href="/auth"
              className="inline-flex h-[36px] items-center justify-center rounded-full bg-[#FF9D2E] px-4 text-[13.5px] font-medium text-[#111111] transition-[background-color,transform] duration-150 hover:bg-[#F5901E] active:scale-[0.97] sm:h-[44px] sm:px-6 sm:text-[15px]"
            >
              Login
            </Link>
          </div>
        </div>
      </header>

      {/* Main Hero */}
      <main className="flex flex-1 items-center px-5 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-12 lg:px-12 lg:py-8">
        <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 items-center gap-14 lg:grid-cols-12 lg:gap-6">
          {/* Left: Chunky display headline with inline sticker cutouts */}
          <div className="lg:col-span-7">
            <h1 className="font-[family-name:var(--font-display)] text-[clamp(1.9rem,8vw,3.5rem)] leading-[1.08] tracking-[-0.02em] text-[#050505] sm:text-[clamp(2.85rem,6vw,4.35rem)] lg:text-[clamp(2.85rem,4.7vw,4.6rem)]">
              <span className="flex items-center gap-x-[0.22em] whitespace-nowrap">
                <span>People</span>
                <span className="relative inline-flex h-[0.98em] w-[2.02em] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FF4B1F] ring-[3px] ring-white shadow-[0_8px_20px_-10px_rgba(0,0,0,0.28)] sm:ring-[4px]">
                  <img
                    src="/assets/brand/fistbump-sticker.jpg"
                    alt="Two fists bumping with a spark"
                    className="h-full w-full scale-[1.18] object-cover"
                  />
                </span>
                <span>on</span>
              </span>

              <span className="mt-[0.06em] flex items-center gap-x-[0.16em] whitespace-nowrap">
                <span>campus</span>
                <span className="relative inline-flex h-[1.24em] w-[1.24em] shrink-0 -my-[0.14em] items-center justify-center">
                  <img
                    src="/assets/brand/good-karma-sun-sticker.jpg"
                    alt="Good Karma smiling sun sticker"
                    className="h-full w-full -rotate-6 object-contain mix-blend-multiply brightness-[1.03] contrast-[1.06] select-none"
                  />
                </span>
                <span>actually</span>
              </span>

              <span className="mt-[0.06em] block whitespace-nowrap">
                got your back.
              </span>
            </h1>

            <p className="mt-7 max-w-[500px] text-[18px] leading-[1.45] tracking-[-0.01em] text-[#1D181B]/85 sm:mt-8 sm:text-[21px]">
              Need a charger, a lift, or an extra hand? Just ask the folks
              around you.
            </p>

            <div className="mt-8 sm:mt-10">
              <Link
                href="/auth?mode=signup"
                className="inline-flex h-[52px] items-center justify-center rounded-full bg-[#FF9D2E] px-9 text-[16px] font-medium text-[#111111] shadow-[0_10px_24px_-12px_rgba(245,144,30,0.65)] transition-[background-color,transform] duration-150 hover:bg-[#F5901E] active:scale-[0.97] sm:h-[54px] sm:px-10 sm:text-[16.5px]"
              >
                Get Started
              </Link>
            </div>
          </div>

          {/* Right: Squircle framed campus photo + overlapping sticker & favor card */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto w-full max-w-[440px] sm:max-w-[470px] lg:ml-auto lg:mr-2 lg:max-w-[495px]">
              {/* Top-left floating fiery U-turn badge */}
              <div className="pointer-events-none absolute -left-3 -top-6 z-20 flex h-[96px] w-[96px] items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_18px_40px_-14px_rgba(40,12,24,0.22)] sm:-left-11 sm:top-0 sm:h-[132px] sm:w-[132px]">
                <img
                  src="/assets/brand/uturn-spark-sticker.jpg"
                  alt="GoodTurn spark"
                  className="animate-uturn-fire h-[86%] w-[86%] rounded-full object-contain mix-blend-multiply brightness-[1.04] contrast-[1.03] select-none"
                />
              </div>

              {/* Thick white-framed squircle hero photo */}
              <div className="relative aspect-[1/1.06] w-full overflow-hidden rounded-[64px] border-[12px] border-white bg-[#1D1B1A] shadow-[0_26px_64px_-28px_rgba(52,18,36,0.26)] sm:rounded-[84px] sm:border-[16px]">
                <img
                  src="/assets/campus/friends-campus-outdoors.jpg"
                  alt="Friends laughing and sharing food outdoors"
                  className="h-full w-full object-cover object-[56%_36%] brightness-[1.09] contrast-[1.03] saturate-[1.08]"
                />
              </div>

              {/* Bottom-right overlapping favor ticket card */}
              <div className="absolute -bottom-6 right-1 z-20 w-[72%] max-w-[305px] overflow-hidden rounded-[22px] border-[3px] border-white bg-white shadow-[0_22px_50px_-18px_rgba(40,12,24,0.28)] sm:-bottom-8 sm:-right-4 sm:rounded-[26px]">
                <img
                  src="/assets/brand/goodturn-favor-card.webp"
                  alt="Pass a favor — +1 GoodTurn"
                  className="block h-auto w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet copyright footer */}
      <footer className="w-full px-5 pb-6 pt-2 sm:px-8 lg:px-12">
        <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center justify-between gap-3 border-t border-black/[0.08] pt-5 text-[13.5px] text-[#1D181B]/70 sm:flex-row">
          <p>© 2026 GoodTurn. All rights reserved.</p>
          <nav
            aria-label="Landing footer navigation"
            className="flex items-center gap-6 font-medium"
          >
            <Link
              href="/about"
              className="whitespace-nowrap transition-colors hover:text-[#0A0A0A]"
            >
              About
            </Link>
            <Link
              href="/terms?from=home"
              className="whitespace-nowrap transition-colors hover:text-[#0A0A0A]"
            >
              Terms
            </Link>
            <Link
              href="/privacy?from=home"
              className="whitespace-nowrap transition-colors hover:text-[#0A0A0A]"
            >
              Privacy
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
