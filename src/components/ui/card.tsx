import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-stone-200/80 bg-white/95 shadow-[0_20px_50px_-28px_rgba(24,24,27,0.14)] backdrop-blur-sm",
        className
      )}
      {...props}
    />
  );
}

type BadgeVariant = "neutral" | "teal" | "amber" | "zinc";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-stone-100 text-stone-700",
  teal: "bg-teal-50 text-teal-800",
  amber: "bg-amber-50 text-amber-800",
  zinc: "bg-zinc-900 text-white",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        BADGE_CLASSES[variant],
        className
      )}
      {...props}
    />
  );
}
