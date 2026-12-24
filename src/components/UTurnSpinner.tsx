"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

type SpinnerSize = "xs" | "sm" | "md" | "lg";

interface UTurnSpinnerProps {
  size?: SpinnerSize;
  className?: string;
  label?: string;
}

const SIZE_CONFIG: Record<
  SpinnerSize,
  {
    wrapper: string;
    inner: string;
    stroke: number;
  }
> = {
  xs: {
    wrapper: "h-[20px] w-[20px]",
    inner: "h-[13px] w-[13px]",
    stroke: 3.4,
  },
  sm: {
    wrapper: "h-[24px] w-[24px]",
    inner: "h-[15px] w-[15px]",
    stroke: 3.2,
  },
  md: {
    wrapper: "h-10 w-10",
    inner: "h-6 w-6",
    stroke: 2.8,
  },
  lg: {
    wrapper: "h-16 w-16",
    inner: "h-10 w-10",
    stroke: 2.6,
  },
};

export function UTurnSpinner({
  size = "sm",
  className,
  label = "Loading",
}: UTurnSpinnerProps) {
  const gradId = useId().replace(/:/g, "");
  const cfg = SIZE_CONFIG[size];

  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.14)]",
        cfg.wrapper,
        className
      )}
    >
      {/* Crisp circular spinning orbit ring around the centered upright U-turn sticker */}
      <svg
        viewBox="0 0 40 40"
        aria-hidden="true"
        className="animate-uturn-spin absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={`uturn-ring-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D6360D" />
            <stop offset="55%" stopColor="#FF7A2F" />
            <stop offset="100%" stopColor="#C8F02C" />
          </linearGradient>
        </defs>
        <circle
          cx="20"
          cy="20"
          r="17"
          fill="none"
          stroke="rgba(17,17,17,0.10)"
          strokeWidth={cfg.stroke}
        />
        <circle
          cx="20"
          cy="20"
          r="17"
          fill="none"
          stroke={`url(#uturn-ring-${gradId})`}
          strokeWidth={cfg.stroke}
          strokeLinecap="round"
          strokeDasharray="68 107"
        />
      </svg>

      {/* Upright centered U-turn mark so motion reads purely circular */}
      <img
        src="/assets/brand/uturn-mark.png"
        alt=""
        aria-hidden="true"
        className={cn(
          "relative z-10 object-contain select-none animate-uturn-breathe",
          cfg.inner
        )}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
