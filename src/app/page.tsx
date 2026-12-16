import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";
import { HeroHandoffPreview } from "@/components/HeroHandoffPreview";
import { LandingSessionRedirect } from "@/components/LandingSessionRedirect";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col ambient-canvas">
      <LandingSessionRedirect />

      <header className="w-full">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
          <GoodTurnBrand href="/" />
          <div className="flex items-center gap-4">
            <Link
              href="/security"
              className="hidden sm:inline-block text-sm font-medium text-stone-600 transition-colors duration-150 hover:text-zinc-900"
            >
              Safety &amp; PINs
            </Link>
            <Link
              href="/auth"
              className="inline-flex min-h-10 items-center rounded-full border border-stone-200 bg-white px-4 py-1.5 text-sm font-medium text-zinc-800 transition-transform duration-150 hover:bg-stone-50 active:scale-[0.97]"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-10 lg:py-12">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-6 animate-enter">
              <h1 className="text-4xl font-bold tracking-[-0.03em] leading-[1.06] text-zinc-900 sm:text-5xl lg:text-[54px] text-balance">
                Campus help,
                <br />
                verified
                <br />
                <span className="text-teal-700">in person.</span>
              </h1>

              <p className="mt-5 max-w-md text-base leading-relaxed text-stone-600 sm:text-lg">
                Post quick requests to students in your school, unlock meetup notes
                only when claimed, and confirm every handoff with a 4-digit Safety PIN.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/auth?mode=signup"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-[0.97]"
                >
                  <span>Join Your Campus</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/auth"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-3 text-sm font-medium text-stone-700 transition-colors duration-150 hover:bg-stone-200/50 hover:text-zinc-900"
                >
                  Sign In
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 animate-enter">
              <HeroHandoffPreview />
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-stone-200/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span className="font-semibold text-zinc-700">GoodTurn</span>
            <Link
              href="/terms"
              className="transition-colors duration-150 hover:text-zinc-900"
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              className="transition-colors duration-150 hover:text-zinc-900"
            >
              Privacy Policy
            </Link>
            <Link
              href="/security"
              className="transition-colors duration-150 hover:text-zinc-900"
            >
              Security
            </Link>
          </div>
          <p className="text-stone-500">
            School-scoped peer help built on AWS Amplify Gen 3.
          </p>
        </div>
      </footer>
    </div>
  );
}
