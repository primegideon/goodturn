"use client";

import { motion, useReducedMotion } from "motion/react";

interface LoopMarkProps {
  size?: number;
  thinking?: boolean;
  className?: string;
}

/**
 * Custom animated brand mark for Loop (GoodTurn's campus agent).
 * Two interlocking rounded relay arcs — distinct from generic sparkles or Meta's ring.
 */
export function LoopMark({
  size = 20,
  thinking = false,
  className = "",
}: LoopMarkProps) {
  const prefersReducedMotion = useReducedMotion();
  const shouldAnimate = thinking && !prefersReducedMotion;

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      animate={shouldAnimate ? { rotate: 360 } : { rotate: 0 }}
      transition={
        shouldAnimate
          ? { duration: 2.2, repeat: Infinity, ease: "linear" }
          : { duration: 0.2 }
      }
    >
      <path
        d="M5.5 13.2A6.5 6.5 0 0 1 16.8 7.4"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M18.5 10.8A6.5 6.5 0 0 1 7.2 16.6"
        stroke="#E5390D"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <motion.circle
        cx="12"
        cy="12"
        r="2.2"
        fill="#D8FF3E"
        animate={
          shouldAnimate
            ? { scale: [1, 1.35, 1], opacity: [0.85, 1, 0.85] }
            : { scale: 1, opacity: 1 }
        }
        transition={
          shouldAnimate
            ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
            : { duration: 0.2 }
        }
        style={{ transformOrigin: "12px 12px" }}
      />
    </motion.svg>
  );
}
