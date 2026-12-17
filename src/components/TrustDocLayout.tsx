"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Compass, FileText, Lock, ShieldCheck } from "lucide-react";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";
import { Card } from "@/components/ui/card";

export interface TrustSectionLink {
  id: string;
  label: string;
}

export interface TrustHighlight {
  label: string;
  detail: string;
}

interface TrustDocLayoutProps {
  title: string;
  summary: string;
  updated: string;
  sections: TrustSectionLink[];
  highlights: TrustHighlight[];
  children: React.ReactNode;
}

const TRUST_NAV = [
  { href: "/about", label: "About", icon: Compass },
  { href: "/terms", label: "Terms of Use", icon: FileText },
  { href: "/privacy", label: "Privacy Policy", icon: Lock },
  { href: "/security", label: "Security", icon: ShieldCheck },
] as const;

export function TrustDocLayout({
  title,
  summary,
  updated,
  sections,
  highlights,
  children,
}: TrustDocLayoutProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col ambient-canvas">
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-6 sm:px-10">
          <GoodTurnBrand href="/" />

          <nav
            aria-label="Company and Trust"
            className="hidden md:flex items-center gap-1 rounded-full border border-stone-200/80 bg-stone-100/70 p-1"
          >
            {TRUST_NAV.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "bg-white text-zinc-900 shadow-[0_1px_2px_rgba(24,24,27,0.08)]"
                      : "text-stone-600 hover:text-zinc-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-stone-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        <div className="flex md:hidden items-center gap-2 overflow-x-auto border-t border-stone-200/70 px-6 py-2">
          {TRUST_NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "border border-stone-200 bg-white text-stone-600"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1200px] px-6 py-10 sm:px-10 sm:py-12">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-900 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-stone-600">
            {summary}
          </p>
          <p className="mt-2 text-xs font-medium text-stone-500">
            Effective date: {updated}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-4 space-y-5">
            <Card className="p-5 lg:sticky lg:top-24 space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  On this page
                </p>
                <nav className="mt-3 space-y-1">
                  {sections.map((sec) => (
                    <a
                      key={sec.id}
                      href={`#${sec.id}`}
                      className="block rounded-lg px-2.5 py-1.5 text-sm text-stone-600 transition-colors hover:bg-stone-100 hover:text-zinc-900"
                    >
                      {sec.label}
                    </a>
                  ))}
                </nav>
              </div>

              <div className="border-t border-stone-100 pt-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  At a Glance
                </p>
                {highlights.map((item) => (
                  <div key={item.label} className="rounded-xl bg-stone-50 p-3">
                    <p className="text-xs font-semibold text-zinc-900">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-stone-600">
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </aside>

          <article className="lg:col-span-8">
            <Card className="p-6 sm:p-8 space-y-8 text-[15px] leading-[1.7] text-stone-700">
              {children}
            </Card>
          </article>
        </div>
      </main>

      <footer className="border-t border-stone-200/80">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-stone-500 sm:px-10">
          <div className="flex flex-wrap items-center gap-6">
            <GoodTurnBrand href="/" size="sm" />
            <Link href="/about" className="hover:text-zinc-900">
              About
            </Link>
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
          <span>&copy; 2026 GoodTurn. Peer help for campus communities.</span>
        </div>
      </footer>
    </div>
  );
}
