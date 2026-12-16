"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";

interface AppShellProps {
  schoolName: string;
  isSandbox: boolean;
  areaName: string;
  fullName: string;
  children: React.ReactNode;
}

export function AppShell({
  schoolName,
  isSandbox,
  areaName,
  fullName,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const backend = getBackendClient();
    await backend.auth.signOut();
    router.replace("/");
  }

  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen flex flex-col ambient-canvas">
      <header className="border-b border-stone-200/80 bg-white/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <GoodTurnBrand href="/feed" />
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700 truncate max-w-[230px]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" />
              <span className="truncate">
                {isSandbox ? "Demo Campus" : schoolName}
              </span>
            </span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Campus">
            <Link
              href="/feed"
              className={`min-h-10 inline-flex items-center rounded-lg px-3 text-sm font-medium transition-colors duration-150 ${
                pathname === "/feed"
                  ? "bg-zinc-900 text-white"
                  : "text-stone-600 hover:bg-stone-100 hover:text-zinc-900"
              }`}
            >
              Campus Feed
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <div
              title={`${fullName} — ${areaName}`}
              className="hidden md:flex items-center gap-2 rounded-full border border-stone-200 bg-white pl-1.5 pr-3 py-1"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-[11px] font-semibold text-white">
                {initials || "ST"}
              </span>
              <span className="text-xs font-medium text-stone-700 max-w-[140px] truncate">
                {areaName}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition-transform duration-150 hover:bg-stone-50 active:scale-[0.97] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  );
}
