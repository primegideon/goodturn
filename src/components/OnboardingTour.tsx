"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import {
  computeTourPopoverLayout,
  RectBox,
  TOUR_STEPS,
} from "@/lib/onboarding-tour";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

function measureVisibleTarget(target: string): RectBox | null {
  if (typeof document === "undefined") return null;
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      };
    }
  }
  return null;
}

export function OnboardingTour({
  open,
  onComplete,
}: {
  open: boolean;
  onComplete: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState({ width: 1440, height: 900 });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardHeight, setCardHeight] = useState(248);

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const updateGeometry = useCallback(() => {
    if (typeof window === "undefined") return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    setTargetRect(measureVisibleTarget(step.target));
    if (cardRef.current) {
      const h = cardRef.current.getBoundingClientRect().height;
      if (h > 0) setCardHeight(h);
    }
  }, [step.target]);

  const finishTour = useCallback(() => {
    setStepIndex(0);
    onComplete();
  }, [onComplete]);

  useLayoutEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => {
      updateGeometry();
    });
    window.addEventListener("resize", updateGeometry);
    window.addEventListener("scroll", updateGeometry, true);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("resize", updateGeometry);
      window.removeEventListener("scroll", updateGeometry, true);
    };
  }, [open, stepIndex, updateGeometry]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finishTour();
      } else if (e.key === "ArrowRight") {
        if (stepIndex >= TOUR_STEPS.length - 1) {
          finishTour();
        } else {
          setStepIndex((i) => i + 1);
        }
      } else if (e.key === "ArrowLeft" && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, stepIndex, finishTour]);

  if (!open) return null;

  const layout = computeTourPopoverLayout(targetRect, viewport, cardHeight);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`GoodTurn welcome tour: ${step.title}`}
      className="fixed inset-0 z-[70]"
    >
      {layout.centered ? (
        <div
          onClick={finishTour}
          className="absolute inset-0 bg-black/55 backdrop-blur-[1.5px]"
        />
      ) : (
        <div
          onClick={finishTour}
          className="absolute inset-0 bg-transparent"
        />
      )}

      {targetRect && (
        <motion.div
          aria-hidden="true"
          animate={{
            top: targetRect.top - 5,
            left: targetRect.left - 5,
            width: targetRect.width + 10,
            height: targetRect.height + 10,
          }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
          className="pointer-events-none fixed rounded-[18px] ring-2 ring-[#D8F944] shadow-[0_0_0_9999px_rgba(13,13,13,0.56)]"
        />
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={step.id}
          ref={cardRef}
          initial={{ opacity: 0, y: 6, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.985 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          style={{
            top: layout.top,
            left: layout.left,
            width: layout.width,
          }}
          className="fixed z-[75] rounded-[24px] border border-[#E6E2D9] bg-white p-5 shadow-[0_28px_72px_-18px_rgba(17,17,17,0.42)] dark:border-[#2A2420] dark:bg-[#171412]"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#D6360D]">
              {step.kicker}
            </span>
            <button
              type="button"
              onClick={finishTour}
              aria-label="Close tour"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] dark:hover:bg-[#26211D] dark:hover:text-[#F8F7F3]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <h2 className="mt-2 text-[19px] font-extrabold leading-snug tracking-[-0.025em] text-[#0D0D0D] dark:text-[#F8F7F3]">
            {step.title}
          </h2>
          <p className="mt-1.5 text-[13.5px] leading-[1.52] text-[#59534E] dark:text-[#B8B1A9]">
            {step.description}
          </p>

          <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
            {TOUR_STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  idx === stepIndex
                    ? "bg-[#D8F944]"
                    : idx < stepIndex
                      ? "bg-[#111111] dark:bg-[#F8F7F3]"
                      : "bg-[#E6E2D9] dark:bg-[#2A2420]"
                }`}
              />
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={finishTour}
              className="cursor-pointer text-[12.5px] font-semibold text-[#7A736B] transition-colors hover:text-[#0D0D0D] dark:text-[#9A938C] dark:hover:text-[#F8F7F3]"
            >
              Skip tour
            </button>

            <div className="flex items-center gap-2">
              {!isFirst && (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-[#E6E2D9] bg-[#F8F7F3] px-3.5 text-[12.5px] font-bold text-[#0D0D0D] transition-colors hover:bg-[#EFECE4] dark:border-[#2A2420] dark:bg-[#211D1A] dark:text-[#F8F7F3] dark:hover:bg-[#2A2420]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isLast) {
                    finishTour();
                  } else {
                    setStepIndex((i) => i + 1);
                  }
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#D6360D] px-4 text-[12.5px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#BD2E0A] active:scale-[0.97]"
              >
                <span>{isLast ? "Done" : "Next"}</span>
                {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
