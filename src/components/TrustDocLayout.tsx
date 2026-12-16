import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";

interface TrustDocLayoutProps {
  title: string;
  updated: string;
  children: React.ReactNode;
}

export function TrustDocLayout({
  title,
  updated,
  children,
}: TrustDocLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col ambient-canvas">
      <header className="border-b border-stone-200/80 bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <GoodTurnBrand href="/" />
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-stone-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-6 py-12 animate-enter">
        <h1 className="text-3xl font-bold tracking-[-0.025em] text-zinc-900">
          {title}
        </h1>
        <p className="mt-2 text-xs font-medium text-stone-500">
          Last updated: {updated}
        </p>

        <div className="mt-8 space-y-6 rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 text-sm leading-relaxed text-stone-700">
          {children}
        </div>
      </main>

      <footer className="border-t border-stone-200/80">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-6 px-6 py-6 text-xs text-stone-500">
          <span className="font-semibold text-zinc-700">GoodTurn</span>
          <Link href="/terms" className="hover:text-zinc-900">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-zinc-900">
            Privacy Policy
          </Link>
          <Link href="/security" className="hover:text-zinc-900">
            Security
          </Link>
        </div>
      </footer>
    </div>
  );
}
