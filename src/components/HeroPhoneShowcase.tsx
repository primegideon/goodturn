"use client";

import { motion } from "motion/react";
import { Lock, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import { GoodTurnMark } from "@/components/GoodTurnBrand";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function HeroPhoneShowcase() {
  return (
    <div className="relative mx-auto flex w-full max-w-[540px] items-center justify-center py-4 lg:py-2">
      {/* Studio circular backdrop echoing soft depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[300px] w-[300px] rounded-full bg-gradient-to-br from-[#D9ECE8] via-[#EBE8E1] to-[#F3E9DB] dark:from-teal-950/70 dark:via-zinc-900/80 dark:to-zinc-800/40 sm:h-[360px] sm:w-[360px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-6 bottom-4 h-32 w-32 rounded-full bg-[#E5DDD0]/80 blur-[1px] dark:bg-teal-900/25 sm:h-40 sm:w-40"
      />

      {/* Tilted studio phone frame (showcase only) */}
      <motion.div
        initial={{ opacity: 0, y: 16, rotate: -2 }}
        animate={{ opacity: 1, y: 0, rotate: -2 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
        whileHover={{ rotate: -0.75, y: -3 }}
        className="relative z-10 w-[262px] sm:w-[278px] rounded-[38px] border-[6px] border-zinc-900 bg-zinc-900 p-1.5 shadow-[0_30px_64px_-20px_rgba(24,24,27,0.34)] dark:border-zinc-700/90 dark:bg-zinc-950 dark:ring-1 dark:ring-white/10 dark:shadow-[0_34px_72px_-22px_rgba(0,0,0,0.85)]"
      >
        <div className="overflow-hidden rounded-[31px] bg-[#FAF9F7] dark:bg-[#0E0E10]">
          <div className="flex items-center justify-between px-5 pt-2.5 pb-2">
            <span className="text-[11px] font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              9:41
            </span>
            <div className="h-4 w-18 rounded-full bg-zinc-900 dark:bg-zinc-800" />
            <div className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-teal-700 dark:bg-teal-400" />
              <span className="text-[10px] font-medium text-stone-500 dark:text-zinc-400">
                5G
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between border-b border-stone-200/80 bg-white px-4 py-2 dark:border-zinc-800 dark:bg-zinc-900/90">
            <div className="flex items-center gap-2">
              <GoodTurnMark size={18} />
              <span className="text-xs font-semibold tracking-[-0.02em] text-zinc-900 dark:text-zinc-50">
                GoodTurn
              </span>
            </div>
            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-800 dark:bg-teal-950/70 dark:text-teal-300 dark:ring-1 dark:ring-inset dark:ring-teal-800/60">
              Campus Feed
            </span>
          </div>

          <div className="space-y-2.5 p-3">
            <div className="rounded-2xl border border-stone-200/90 bg-white p-3 shadow-[0_4px_14px_-8px_rgba(24,24,27,0.12)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                  <MapPin className="h-2.5 w-2.5" />
                  North Hall
                </span>
                <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400">
                  Urgent
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
                Borrow a USB-C charger before afternoon lab
              </p>
              <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-2 dark:border-zinc-800">
                <div className="flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[9px] font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
                    AM
                  </span>
                  <span className="text-[10px] text-stone-500 dark:text-zinc-400">
                    Alex M.
                  </span>
                </div>
                <span className="rounded-md bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
                  Claimed
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200/90 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/90">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                  <MapPin className="h-2.5 w-2.5" />
                  West Residence
                </span>
                <span className="text-[10px] font-medium text-stone-500 dark:text-zinc-400">
                  Today
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold leading-snug text-zinc-900 dark:text-zinc-100">
                Carry two grocery bags from campus stop
              </p>
              <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-2 dark:border-zinc-800">
                <div className="flex items-center gap-1.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-700 text-[9px] font-semibold text-white dark:bg-teal-600">
                    JR
                  </span>
                  <span className="text-[10px] text-stone-500 dark:text-zinc-400">
                    Jordan R.
                  </span>
                </div>
                <span className="rounded-md border border-stone-200 px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300">
                  Open
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200/80 bg-white/80 p-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600 dark:bg-zinc-800 dark:text-zinc-400">
                  <MapPin className="h-2.5 w-2.5" />
                  Off-Campus
                </span>
                <span className="text-[10px] text-stone-400 dark:text-zinc-500">
                  6d left
                </span>
              </div>
              <p className="mt-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                Walk-home buddy from main library at 9 PM
              </p>
            </div>
          </div>

          <div className="flex justify-center pb-2 pt-0.5">
            <div className="h-1 w-20 rounded-full bg-zinc-900/20 dark:bg-zinc-100/20" />
          </div>
        </div>
      </motion.div>

      {/* Floating depth callouts positioned outside the phone screen */}
      <motion.div
        initial={{ opacity: 0, x: -12, y: 6 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.45, delay: 0.14, ease: EASE_OUT }}
        className="absolute left-0 top-10 z-20 hidden sm:flex items-center gap-2.5 rounded-2xl border border-stone-200/90 bg-white/95 px-3.5 py-2.5 shadow-[0_14px_30px_-14px_rgba(24,24,27,0.18)] backdrop-blur-sm dark:border-zinc-700/80 dark:bg-zinc-900/90 dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.75)]"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
            School-Verified
          </p>
          <p className="text-[10px] text-stone-500 dark:text-zinc-400">
            Campus-only feed
          </p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: 12, y: -6 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.45, delay: 0.22, ease: EASE_OUT }}
        className="absolute right-0 top-36 z-20 hidden sm:flex items-center gap-2.5 rounded-2xl border border-stone-200/90 bg-white/95 px-3.5 py-2.5 shadow-[0_14px_30px_-14px_rgba(24,24,27,0.18)] backdrop-blur-sm dark:border-zinc-700/80 dark:bg-zinc-900/90 dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.75)]"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <p className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
            4-Digit Safety PIN
          </p>
          <p className="text-[10px] font-mono tabular-nums text-stone-500 dark:text-zinc-400">
            4 • 8 • 2 • 9
          </p>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.3, ease: EASE_OUT }}
        className="absolute bottom-8 left-2 z-20 hidden sm:flex items-center gap-2 rounded-full border border-stone-200/90 bg-white/95 px-3.5 py-2 shadow-[0_12px_28px_-14px_rgba(24,24,27,0.18)] backdrop-blur-sm dark:border-zinc-700/80 dark:bg-zinc-900/90 dark:shadow-[0_18px_36px_-16px_rgba(0,0,0,0.75)]"
      >
        <Lock className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
        <span className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
          Meetup note hidden until claimed
        </span>
      </motion.div>
    </div>
  );
}
