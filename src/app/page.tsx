import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";
import { HeroPhoneShowcase } from "@/components/HeroPhoneShowcase";
import { LandingSessionRedirect } from "@/components/LandingSessionRedirect";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col overflow-x-clip ambient-canvas">
      <LandingSessionRedirect />

      <header className="w-full">
        <div className="mx-auto flex h-18 w-full max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-10">
          <GoodTurnBrand href="/" />
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
            <Link
              href="/about"
              className="hidden md:inline-block whitespace-nowrap px-1 text-sm font-medium text-stone-600 transition-colors duration-150 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
            >
              About
            </Link>
            <ThemeToggle scope="landing" />
            <Link
              href="/auth"
              className="inline-flex min-h-9 sm:min-h-10 shrink-0 items-center whitespace-nowrap rounded-full border border-stone-200/90 bg-white/90 px-3.5 sm:px-4 py-1.5 text-sm font-medium text-zinc-800 shadow-[0_1px_2px_rgba(24,24,27,0.05)] transition-[background-color,border-color,color,transform] duration-150 hover:bg-white active:scale-[0.97] dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-10 lg:py-6">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-5">
              <h1 className="text-[42px] font-bold tracking-[-0.035em] leading-[1.04] text-zinc-900 dark:text-zinc-50 sm:text-[54px] lg:text-[60px] text-balance">
                Campus help,
                <br />
                trusted
                <br />
                <span className="text-teal-700 dark:text-teal-400">in person.</span>
              </h1>

              <p className="mt-5 max-w-md text-[17px] leading-[1.6] text-stone-600 dark:text-zinc-400">
                Ask verified students in your school for quick everyday help,
                share meetup details only when claimed, and confirm every
                handoff with a 4-digit Safety PIN.
              </p>

              <div className="mt-8">
                <Link
                  href="/auth?mode=signup"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-[15px] font-medium text-white shadow-[0_6px_18px_-6px_rgba(24,24,27,0.45)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-zinc-800 active:scale-[0.97] dark:bg-zinc-50 dark:text-zinc-950 dark:shadow-[0_10px_28px_-12px_rgba(255,255,255,0.28)] dark:hover:bg-zinc-200"
                >
                  <span>Join Your Campus</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <HeroPhoneShowcase />
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-stone-200/80 dark:border-zinc-800/80">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-5 py-5 text-xs text-stone-500 dark:text-zinc-400 sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <GoodTurnBrand href="/" size="sm" />
            <Link
              href="/about"
              className="transition-colors duration-150 hover:text-zinc-900 dark:hover:text-zinc-50"
            >
              About
            </Link>
            <Link
              href="/terms"
              className="transition-colors duration-150 hover:text-zinc-900 dark:hover:text-zinc-50"
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              className="transition-colors duration-150 hover:text-zinc-900 dark:hover:text-zinc-50"
            >
              Privacy Policy
            </Link>
            <Link
              href="/security"
              className="transition-colors duration-150 hover:text-zinc-900 dark:hover:text-zinc-50"
            >
              Security
            </Link>
          </div>
          <p className="text-stone-500 dark:text-zinc-500">
            &copy; 2026 GoodTurn. Peer help for campus communities.
          </p>
        </div>
      </footer>
    </div>
  );
}
