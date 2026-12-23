"use client";

import { motion } from "motion/react";
import { Lock } from "lucide-react";
import { CampusBadge } from "@/lib/badges";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function CampusBadgeGrid({
  badges,
  heading = "Campus badges",
  subtitle,
}: {
  badges: CampusBadge[];
  heading?: string;
  subtitle?: string;
}) {
  const earnedCount = badges.filter((b) => b.earned).length;

  return (
    <section aria-label={heading} className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6E2D9] pb-3 dark:border-[#2A2420]">
        <div>
          <h2 className="text-[19px] font-extrabold tracking-[-0.025em] text-[#0D0D0D] dark:text-[#F8F7F3]">
            {heading}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-[13px] text-[#635E59] dark:text-[#A8A29C]">
              {subtitle}
            </p>
          )}
        </div>
        <span className="text-[12.5px] font-bold text-[#59534E] tabular-nums dark:text-[#B8B1A9]">
          {earnedCount} / {badges.length} earned
        </span>
      </div>

      <div className="mt-2 divide-y divide-[#EFECE4] dark:divide-[#24201C]">
        {badges.map((badge, idx) => (
          <motion.div
            key={badge.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: idx * 0.03, ease: EASE_OUT }}
            className={`flex items-start gap-4 py-4 transition-opacity ${
              badge.earned ? "opacity-100" : "opacity-65"
            }`}
          >
            <div
              className={`relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full ${
                badge.earned
                  ? "ring-2 ring-[#D8F944] shadow-sm"
                  : "grayscale opacity-75 ring-1 ring-[#E6E2D9] dark:ring-[#2A2420]"
              }`}
            >
              <img
                src={badge.imageSrc}
                alt={badge.name}
                className="h-full w-full object-cover select-none"
              />
              {!badge.earned && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center bg-black/35 text-white"
                >
                  <Lock className="h-4 w-4" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[15px] font-bold text-[#0D0D0D] dark:text-[#F8F7F3]">
                  {badge.name}
                </p>
                <span
                  className={`text-[12px] font-semibold ${
                    badge.earned
                      ? "text-[#15803D] dark:text-[#4ADE80]"
                      : "text-[#8E8881] dark:text-[#8E8881]"
                  }`}
                >
                  {badge.progressLabel}
                </span>
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                {badge.description}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
