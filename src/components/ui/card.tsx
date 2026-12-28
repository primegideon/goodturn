import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-zinc-200/90 bg-white shadow-[0_1px_2px_rgba(9,9,11,0.03),0_12px_32px_-20px_rgba(9,9,11,0.12)] dark:border-zinc-800 dark:bg-[#111113] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_20px_48px_-24px_rgba(0,0,0,0.65)]",
        className
      )}
      {...props}
    />
  );
}

type BadgeVariant = "neutral" | "teal" | "amber" | "zinc" | "emerald";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    "bg-zinc-100 text-zinc-700 ring-1 ring-inset ring-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700/80",
  teal:
    "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70",
  emerald:
    "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/70",
  amber:
    "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800/70",
  zinc: "bg-[#09090B] text-white dark:bg-zinc-100 dark:text-[#09090B]",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-[-0.005em]",
        BADGE_CLASSES[variant],
        className
      )}
      {...props}
    />
  );
}
