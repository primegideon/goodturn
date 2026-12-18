"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardList,
  Home,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { GoodTurnMark } from "@/components/GoodTurnBrand";

interface AppShellProps {
  schoolName: string;
  isSandbox: boolean;
  fullName: string;
  onComposeClick?: () => void;
  onSearchClick?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  schoolName,
  isSandbox,
  fullName,
  onComposeClick,
  onSearchClick,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const backend = getBackendClient();
    await backend.auth.signOut();
    router.replace("/");
  }

  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "GT";

  const isFeed = pathname === "/feed";
  const isActivity = pathname === "/activity";

  return (
    <div className="min-h-screen ambient-canvas pb-20 md:pb-0">
      {/* Desktop Left Navigation Rail (Threads-inspired) */}
      <aside
        aria-label="Primary navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col items-center justify-between py-6 md:flex"
      >
        <Link
          href="/feed"
          aria-label="GoodTurn Campus Feed"
          className="transition-transform duration-150 hover:scale-105 active:scale-95"
        >
          <GoodTurnMark size={32} />
        </Link>

        <nav className="flex flex-col items-center gap-2">
          <Link
            href="/feed"
            aria-label="Campus Feed"
            title="Campus Feed"
            className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors duration-150 ${
              isFeed
                ? "bg-white text-zinc-900 shadow-[0_2px_10px_-3px_rgba(24,24,27,0.12)]"
                : "text-stone-400 hover:bg-stone-200/60 hover:text-zinc-900"
            }`}
          >
            <Home className="h-[22px] w-[22px]" strokeWidth={isFeed ? 2.25 : 1.9} />
          </Link>

          {onSearchClick ? (
            <button
              type="button"
              onClick={onSearchClick}
              aria-label="Search requests"
              title="Search requests"
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-stone-400 transition-colors duration-150 hover:bg-stone-200/60 hover:text-zinc-900 cursor-pointer"
            >
              <Search className="h-[22px] w-[22px]" strokeWidth={1.9} />
            </button>
          ) : (
            <Link
              href="/feed?focus=search"
              aria-label="Search requests"
              title="Search requests"
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-stone-400 transition-colors duration-150 hover:bg-stone-200/60 hover:text-zinc-900"
            >
              <Search className="h-[22px] w-[22px]" strokeWidth={1.9} />
            </Link>
          )}

          {onComposeClick ? (
            <button
              type="button"
              onClick={onComposeClick}
              aria-label="Post Help Request"
              title="Post Help Request"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-200/75 text-zinc-800 transition-[background-color,transform] duration-150 hover:bg-zinc-900 hover:text-white active:scale-95 cursor-pointer"
            >
              <Plus className="h-[22px] w-[22px]" strokeWidth={2.2} />
            </button>
          ) : (
            <Link
              href="/feed?compose=1"
              aria-label="Post Help Request"
              title="Post Help Request"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-200/75 text-zinc-800 transition-[background-color,transform] duration-150 hover:bg-zinc-900 hover:text-white active:scale-95"
            >
              <Plus className="h-[22px] w-[22px]" strokeWidth={2.2} />
            </Link>
          )}

          <Link
            href="/activity"
            aria-label="My Activity"
            title="My Activity"
            className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors duration-150 ${
              isActivity
                ? "bg-white text-zinc-900 shadow-[0_2px_10px_-3px_rgba(24,24,27,0.12)]"
                : "text-stone-400 hover:bg-stone-200/60 hover:text-zinc-900"
            }`}
          >
            <ClipboardList
              className="h-[22px] w-[22px]"
              strokeWidth={isActivity ? 2.25 : 1.9}
            />
          </Link>
        </nav>

        <div className="flex flex-col items-center gap-3">
          <div
            title={fullName}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-700 text-xs font-semibold text-white shadow-xs"
          >
            {initials}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 transition-colors duration-150 hover:bg-stone-200/60 hover:text-zinc-900 cursor-pointer"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-stone-200/80 bg-[#FAF9F7]/90 px-4 backdrop-blur-md md:hidden">
        <Link href="/feed" className="inline-flex items-center gap-2">
          <GoodTurnMark size={24} />
          <span className="text-sm font-semibold tracking-[-0.02em] text-zinc-900">
            GoodTurn
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 max-w-[175px] truncate">
            <ShieldCheck className="h-3 w-3 shrink-0 text-teal-700" />
            <span className="truncate">
              {isSandbox ? "Demo Campus" : schoolName}
            </span>
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Centered Feed Column */}
      <main className="mx-auto w-full max-w-[680px] px-4 pt-5 pb-10 sm:px-6 md:pl-10">
        {/* Single Clean Campus Header (Desktop) */}
        <div className="mb-4 hidden items-center justify-between md:flex">
          <div className="flex items-center gap-2.5">
            <h1 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900">
              {isActivity ? "My Activity" : "Campus Feed"}
            </h1>
            <span className="text-stone-300">/</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200/90 bg-white/90 px-3 py-1 text-xs font-medium text-stone-700 shadow-[0_1px_2px_rgba(24,24,27,0.03)]">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
              <span>{isSandbox ? "Demo Campus (Judge Sandbox)" : schoolName}</span>
            </span>
          </div>
          <span className="text-xs font-medium text-stone-500">
            {fullName}
          </span>
        </div>

        <div className="overflow-hidden rounded-[26px] border border-stone-200/90 bg-white shadow-[0_18px_50px_-28px_rgba(24,24,27,0.16)]">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-stone-200/90 bg-white/95 px-2 backdrop-blur-md md:hidden"
      >
        <Link
          href="/feed"
          aria-label="Campus Feed"
          className={`flex h-11 w-14 items-center justify-center rounded-xl ${
            isFeed ? "text-zinc-900" : "text-stone-400"
          }`}
        >
          <Home className="h-5 w-5" strokeWidth={isFeed ? 2.25 : 1.9} />
        </Link>

        {onSearchClick ? (
          <button
            type="button"
            onClick={onSearchClick}
            aria-label="Search requests"
            className="flex h-11 w-14 items-center justify-center rounded-xl text-stone-400"
          >
            <Search className="h-5 w-5" />
          </button>
        ) : (
          <Link
            href="/feed?focus=search"
            aria-label="Search requests"
            className="flex h-11 w-14 items-center justify-center rounded-xl text-stone-400"
          >
            <Search className="h-5 w-5" />
          </Link>
        )}

        {onComposeClick ? (
          <button
            type="button"
            onClick={onComposeClick}
            aria-label="Post Help Request"
            className="flex h-10 w-12 items-center justify-center rounded-xl bg-zinc-900 text-white"
          >
            <Plus className="h-5 w-5" />
          </button>
        ) : (
          <Link
            href="/feed?compose=1"
            aria-label="Post Help Request"
            className="flex h-10 w-12 items-center justify-center rounded-xl bg-zinc-900 text-white"
          >
            <Plus className="h-5 w-5" />
          </Link>
        )}

        <Link
          href="/activity"
          aria-label="My Activity"
          className={`flex h-11 w-14 items-center justify-center rounded-xl ${
            isActivity ? "text-zinc-900" : "text-stone-400"
          }`}
        >
          <ClipboardList
            className="h-5 w-5"
            strokeWidth={isActivity ? 2.25 : 1.9}
          />
        </Link>
      </nav>
    </div>
  );
}
