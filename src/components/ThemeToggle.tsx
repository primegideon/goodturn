"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Monitor, Moon, Sun } from "lucide-react";
import { ThemeMode, useTheme } from "@/components/ThemeProvider";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

const CYCLE_ORDER: ThemeMode[] = ["light", "dark", "system"];

interface ThemeToggleProps {
  /** Unique scope for Framer Motion layoutId so multiple toggles never collide */
  scope?: string;
  /** Compact header pill (shows 3-way switcher on sm+, single cycle button on narrow mobile) */
  variant?: "header" | "full";
}

export function ThemeToggle({
  scope = "global",
  variant = "header",
}: ThemeToggleProps) {
  const { mode, resolved, setMode } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const nextMode =
    CYCLE_ORDER[(CYCLE_ORDER.indexOf(mode) + 1) % CYCLE_ORDER.length];
  const ActiveIcon =
    !mounted ? Sun : mode === "system" ? Monitor : resolved === "dark" ? Moon : Sun;

  if (variant === "full") {
    return (
      <div
        role="radiogroup"
        aria-label="Appearance theme"
        className="inline-flex w-full items-center justify-between rounded-full border border-zinc-200/90 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-900"
      >
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = mounted && mode === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${opt.label} theme`}
              title={opt.label}
              onClick={() => setMode(opt.value)}
              className={`relative flex h-8 flex-1 items-center justify-center rounded-full transition-colors duration-150 cursor-pointer ${
                active
                  ? "text-[#09090B] dark:text-zinc-50"
                  : "text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300"
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`theme-thumb-${scope}`}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="absolute inset-0 rounded-full border border-zinc-200/90 bg-white shadow-[0_1px_3px_rgba(9,9,11,0.08)] dark:border-zinc-700 dark:bg-zinc-800"
                />
              )}
              <Icon
                className="relative z-10 h-4 w-4"
                strokeWidth={active ? 2.1 : 1.75}
              />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <>
      {/* Narrow mobile: single clean cycle button so headers never crowd */}
      <button
        type="button"
        onClick={() => setMode(nextMode)}
        aria-label={`Switch theme (current: ${mode})`}
        title={`Theme: ${mode}`}
        className="inline-flex sm:hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200/90 bg-white/90 text-zinc-700 shadow-[0_1px_2px_rgba(24,24,27,0.05)] transition-[background-color,border-color,color,transform] duration-150 hover:bg-white active:scale-[0.95] dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
      >
        <ActiveIcon className="h-4 w-4" strokeWidth={1.85} />
      </button>

      {/* Tablet & desktop: refined 3-way segmented pill matching AppShell */}
      <div
        role="radiogroup"
        aria-label="Appearance theme"
        className="hidden sm:inline-flex shrink-0 items-center gap-0.5 rounded-full border border-stone-200/90 bg-white/85 p-0.5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/90"
      >
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = mounted && mode === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${opt.label} theme`}
              title={opt.label}
              onClick={() => setMode(opt.value)}
              className={`relative flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-150 cursor-pointer ${
                active
                  ? "text-zinc-900 dark:text-zinc-50"
                  : "text-stone-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300"
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`theme-thumb-${scope}`}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="absolute inset-0 rounded-full border border-stone-200/80 bg-stone-100/90 shadow-[0_1px_2px_rgba(24,24,27,0.06)] dark:border-zinc-700 dark:bg-zinc-800"
                />
              )}
              <Icon
                className="relative z-10 h-3.5 w-3.5"
                strokeWidth={active ? 2.1 : 1.8}
              />
            </button>
          );
        })}
      </div>
    </>
  );
}
