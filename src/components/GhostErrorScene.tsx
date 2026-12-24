"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { RotateCw, X } from "lucide-react";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

interface GhostModalContent {
  headerTitle: string;
  title: string;
  eyebrow: string;
  intro: string;
  sections: {
    heading: string;
    paragraphs?: string[];
    bullets?: string[];
  }[];
  digest?: string;
}

export interface GhostErrorSceneProps {
  leftGlyph: string;
  rightGlyph: string;
  heading: string;
  subtitle: string;
  primaryLabel: string;
  primaryHref?: string;
  onPrimaryAction?: () => void;
  primaryIcon?: "retry" | "none";
  infoLinkLabel: string;
  modal: GhostModalContent;
  showHeader?: boolean;
  showFooter?: boolean;
  secondaryHref?: string;
  secondaryLabel?: string;
}

function InteractiveGhost({ paused = false }: { paused?: boolean }) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const animateIdle = !prefersReducedMotion && !paused;

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawTilt = useMotionValue(0);
  const rawEyeX = useMotionValue(0);
  const rawEyeY = useMotionValue(0);

  const bodyX = useSpring(rawX, { stiffness: 190, damping: 18, mass: 0.7 });
  const bodyY = useSpring(rawY, { stiffness: 190, damping: 18, mass: 0.7 });
  const tilt = useSpring(rawTilt, { stiffness: 180, damping: 16, mass: 0.8 });
  const eyeX = useSpring(rawEyeX, { stiffness: 280, damping: 22 });
  const eyeY = useSpring(rawEyeY, { stiffness: 280, damping: 22 });

  // Track pointer across the viewport so the ghost glances at the cursor
  useEffect(() => {
    if (prefersReducedMotion || paused) return;

    function handlePointerMove(event: PointerEvent) {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const maxRange = 420;
      const norm = Math.min(dist / maxRange, 1);
      const angle = Math.atan2(dy, dx);

      rawEyeX.set(Math.cos(angle) * norm * 5.2);
      rawEyeY.set(Math.sin(angle) * norm * 4.2);

      rawX.set(Math.cos(angle) * norm * 10);
      rawY.set(Math.sin(angle) * norm * 7);
      rawTilt.set(Math.max(-10, Math.min(10, (dx / 190) * 8)));
    }

    function handlePointerLeave() {
      rawX.set(0);
      rawY.set(0);
      rawTilt.set(0);
      rawEyeX.set(0);
      rawEyeY.set(0);
      setHovered(false);
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
    };
  }, [prefersReducedMotion, paused, rawEyeX, rawEyeY, rawTilt, rawX, rawY]);

  // Occasional soft eye blink when idle
  useEffect(() => {
    if (!animateIdle) return;
    let timer: ReturnType<typeof setTimeout>;
    let openTimer: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      const delay = 2800 + Math.random() * 2800;
      timer = setTimeout(() => {
        setBlinking(true);
        openTimer = setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 145);
      }, delay);
    };

    scheduleBlink();
    return () => {
      clearTimeout(timer);
      clearTimeout(openTimer);
    };
  }, [animateIdle]);

  return (
    <div
      ref={stageRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={() => setHovered(true)}
      onTouchEnd={() => setTimeout(() => setHovered(false), 900)}
      className="group relative flex h-[138px] w-[124px] cursor-pointer select-none items-center justify-center sm:h-[196px] sm:w-[178px]"
      aria-hidden="true"
    >
      {/* Subtle acid-lime ambient glow behind ghost on hover */}
      <motion.div
        animate={
          hovered
            ? { opacity: 0.58, scale: 1.06 }
            : { opacity: 0.22, scale: 0.92 }
        }
        transition={{ duration: 0.3, ease: EASE_OUT }}
        className="pointer-events-none absolute inset-4 rounded-full bg-[#d8f944] blur-[22px]"
      />

      {/* Soft grounded shadow that breathes opposite the float */}
      <motion.div
        animate={
          !animateIdle
            ? undefined
            : {
                scaleX: hovered ? [0.76, 0.84, 0.76] : [0.92, 0.72, 0.92],
                opacity: hovered ? [0.22, 0.16, 0.22] : [0.2, 0.12, 0.2],
              }
        }
        transition={{
          duration: hovered ? 1.5 : 3.2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="pointer-events-none absolute bottom-1 h-3 w-20 rounded-full bg-[#2a1c16] blur-[6px] dark:bg-black sm:w-24"
      />

      {/* Pointer-following spring wrapper */}
      <motion.div
        style={
          prefersReducedMotion
            ? undefined
            : { x: bodyX, y: bodyY, rotate: tilt }
        }
        className="relative z-10 h-full w-full"
      >
        {/* Ambient float loop wrapper */}
        <motion.div
          animate={
            !animateIdle
              ? undefined
              : hovered
                ? { y: [-8, -16, -8], scale: 1.06 }
                : { y: [0, -10, 0], scale: 1 }
          }
          transition={{
            y: {
              duration: hovered ? 1.35 : 3.2,
              repeat: Infinity,
              ease: "easeInOut",
            },
            scale: { duration: 0.26, ease: EASE_OUT },
          }}
          className="h-full w-full"
        >
          <svg
            viewBox="0 0 180 200"
            fill="none"
            className="h-full w-full overflow-visible drop-shadow-[0_14px_22px_rgba(214,54,13,0.14)] dark:drop-shadow-[0_18px_28px_rgba(0,0,0,0.45)]"
          >
            {/* Hover sparkles matching GoodTurn lime & vermilion vibe */}
            <motion.g
              animate={
                hovered
                  ? { opacity: 1, scale: 1 }
                  : { opacity: 0, scale: 0.5 }
              }
              transition={{ duration: 0.22, ease: EASE_OUT }}
              style={{ transformOrigin: "90px 90px" }}
            >
              <path
                d="M28 48 L31 56 L39 59 L31 62 L28 70 L25 62 L17 59 L25 56 Z"
                fill="#d8f944"
                stroke="#2c2420"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="152" cy="48" r="5" fill="#d6360d" />
              <circle cx="160" cy="64" r="3" fill="#d8f944" />
            </motion.g>

            {/* Inner shadowed underside of the flowing sheet */}
            <path
              d="M52 108 C46 130, 51 150, 62 158 C72 164, 78 152, 85 170 C90 182, 95 176, 102 164 C112 166, 120 156, 126 146 C133 134, 134 118, 128 106 Z"
              fill="#e9dcc8"
            />

            {/* Left draped sleeve arm — exact SVG translate pivot so rotation is symmetric */}
            <g transform="translate(56 84)">
              <motion.g
                animate={{
                  rotate: hovered ? 26 : animateIdle ? [0, -6, 0] : 0,
                  y: hovered ? -7 : 0,
                }}
                transition={
                  hovered
                    ? { type: "spring", stiffness: 260, damping: 16 }
                    : { duration: 2.8, repeat: Infinity, ease: "easeInOut" }
                }
              >
                <g transform="translate(-56 -84)">
                  <path
                    d="M56 76 C45 64, 30 68, 25 84 C21 96, 12 102, 20 110 C27 116, 36 106, 40 118 C44 128, 52 126, 56 116 Z"
                    fill="#fffdf7"
                    stroke="#2c2420"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M35 80 C31 90, 31 98, 28 105"
                    stroke="#d6c5ae"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M44 86 C42 97, 43 108, 45 117"
                    stroke="#c9b69c"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>
              </motion.g>
            </g>

            {/* Right draped sleeve arm — exact SVG translate pivot matching left arm */}
            <g transform="translate(124 84)">
              <motion.g
                animate={{
                  rotate: hovered ? -26 : animateIdle ? [0, 6, 0] : 0,
                  y: hovered ? -7 : 0,
                }}
                transition={
                  hovered
                    ? { type: "spring", stiffness: 260, damping: 16 }
                    : { duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.2 }
                }
              >
                <g transform="translate(-124 -84)">
                  <path
                    d="M124 76 C135 64, 150 68, 155 84 C159 96, 168 102, 160 110 C153 116, 144 106, 140 118 C136 128, 128 126, 124 116 Z"
                    fill="#fffdf7"
                    stroke="#2c2420"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M145 80 C149 90, 149 98, 152 105"
                    stroke="#d6c5ae"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M136 86 C138 97, 137 108, 135 117"
                    stroke="#c9b69c"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>
              </motion.g>
            </g>

            {/* Main flowing ghost sheet body */}
            <motion.path
              animate={
                !animateIdle
                  ? undefined
                  : hovered
                    ? {
                        d: [
                          "M56 76 C56 38, 69 20, 90 20 C111 20, 124 38, 124 76 C124 98, 134 118, 130 134 C126 150, 118 142, 112 156 C106 170, 98 158, 92 178 C88 188, 84 182, 82 168 C78 148, 70 162, 62 146 C54 130, 50 138, 48 120 C46 102, 56 96, 56 76 Z",
                          "M56 76 C56 38, 69 20, 90 20 C111 20, 124 38, 124 76 C124 98, 132 118, 126 134 C120 150, 114 140, 108 154 C102 168, 96 160, 88 180 C83 189, 80 180, 78 166 C74 148, 68 162, 60 146 C52 130, 50 138, 50 120 C48 102, 56 96, 56 76 Z",
                          "M56 76 C56 38, 69 20, 90 20 C111 20, 124 38, 124 76 C124 98, 134 118, 130 134 C126 150, 118 142, 112 156 C106 170, 98 158, 92 178 C88 188, 84 182, 82 168 C78 148, 70 162, 62 146 C54 130, 50 138, 48 120 C46 102, 56 96, 56 76 Z",
                        ],
                      }
                    : {
                        d: [
                          "M56 76 C56 38, 69 20, 90 20 C111 20, 124 38, 124 76 C124 100, 130 122, 124 138 C119 152, 112 146, 107 158 C102 169, 96 160, 90 176 C86 186, 82 174, 78 160 C74 148, 68 158, 62 144 C56 130, 50 136, 50 116 C50 98, 56 94, 56 76 Z",
                          "M56 76 C56 38, 69 20, 90 20 C111 20, 124 38, 124 76 C124 100, 132 122, 126 136 C121 150, 114 142, 108 156 C103 168, 95 162, 92 179 C88 188, 83 176, 79 162 C74 148, 66 160, 60 144 C54 128, 50 134, 49 116 C48 98, 56 94, 56 76 Z",
                          "M56 76 C56 38, 69 20, 90 20 C111 20, 124 38, 124 76 C124 100, 130 122, 124 138 C119 152, 112 146, 107 158 C102 169, 96 160, 90 176 C86 186, 82 174, 78 160 C74 148, 68 158, 62 144 C56 130, 50 136, 50 116 C50 98, 56 94, 56 76 Z",
                        ],
                      }
              }
              transition={{
                duration: hovered ? 1.5 : 3.4,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              d="M56 76 C56 38, 69 20, 90 20 C111 20, 124 38, 124 76 C124 100, 130 122, 124 138 C119 152, 112 146, 107 158 C102 169, 96 160, 90 176 C86 186, 82 174, 78 160 C74 148, 68 158, 62 144 C56 130, 50 136, 50 116 C50 98, 56 94, 56 76 Z"
              fill="#fffdf7"
              stroke="#2c2420"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Soft warm-cream highlight along the top-left crown */}
            <path
              d="M64 62 C64 40, 74 28, 90 28 C96 28, 101 30, 104 33"
              stroke="#f5ecd9"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Subtle cloth drapery lines on lower body */}
            <path
              d="M72 114 C70 128, 68 139, 67 148"
              stroke="#d6c5ae"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M84 118 C83 134, 83 150, 84 162"
              stroke="#cab69c"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M99 116 C100 132, 100 144, 98 154"
              stroke="#d6c5ae"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M111 112 C113 125, 114 134, 113 142"
              stroke="#e0d2be"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Little vermilion blush cheeks (subtle GoodTurn warmth) */}
            <motion.ellipse
              cx="69"
              cy="84"
              rx="6.5"
              ry="3.6"
              fill="#d6360d"
              animate={{ opacity: hovered ? 0.34 : 0.16 }}
              transition={{ duration: 0.2 }}
            />
            <motion.ellipse
              cx="111"
              cy="84"
              rx="6.5"
              ry="3.6"
              fill="#d6360d"
              animate={{ opacity: hovered ? 0.34 : 0.16 }}
              transition={{ duration: 0.2 }}
            />

            {/* Cursor-tracking face group */}
            <motion.g
              style={
                prefersReducedMotion
                  ? undefined
                  : { x: eyeX, y: eyeY }
              }
            >
              {/* Left eye */}
              <motion.ellipse
                cx="81"
                cy="70"
                rx={hovered ? 5.6 : 4.8}
                ry={blinking ? 1.1 : hovered ? 9.2 : 8}
                fill="#2c2420"
                animate={{
                  ry: blinking ? 1.1 : hovered ? 9.2 : 8,
                  rx: hovered ? 5.6 : 4.8,
                }}
                transition={{ duration: 0.14 }}
              />
              {/* Right eye */}
              <motion.ellipse
                cx="99"
                cy="70"
                rx={hovered ? 5.6 : 4.8}
                ry={blinking ? 1.1 : hovered ? 9.2 : 8}
                fill="#2c2420"
                animate={{
                  ry: blinking ? 1.1 : hovered ? 9.2 : 8,
                  rx: hovered ? 5.6 : 4.8,
                }}
                transition={{ duration: 0.14 }}
              />

              {/* Tiny lime-white glints inside eyes when wide/surprised */}
              {!blinking && (
                <>
                  <circle cx="79.5" cy="66.5" r="1.5" fill="#fffdf7" opacity={hovered ? 0.9 : 0.55} />
                  <circle cx="97.5" cy="66.5" r="1.5" fill="#fffdf7" opacity={hovered ? 0.9 : 0.55} />
                </>
              )}

              {/* Surprised little "o" mouth — pops in on hover like Image 2! */}
              <motion.ellipse
                cx="90"
                cy="89"
                rx="3.4"
                ry="4.8"
                fill="#2c2420"
                initial={false}
                animate={{
                  opacity: hovered ? 1 : 0,
                  scale: hovered ? 1 : 0.2,
                }}
                style={{ transformOrigin: "90px 89px" }}
                transition={{ duration: 0.18, ease: EASE_OUT }}
              />
            </motion.g>
          </svg>
        </motion.div>
      </motion.div>
    </div>
  );
}

export function GhostErrorScene({
  leftGlyph,
  rightGlyph,
  heading,
  subtitle,
  primaryLabel,
  primaryHref,
  onPrimaryAction,
  primaryIcon = "none",
  infoLinkLabel,
  modal,
  showHeader = true,
  showFooter = true,
  secondaryHref,
  secondaryLabel,
}: GhostErrorSceneProps) {
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [modalOpen]);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]">
      {showHeader && (
        <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between px-5 py-5 sm:px-8">
          <GoodTurnBrand href="/" />
          <Link
            href="/about"
            className="text-[14px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
          >
            About
          </Link>
        </header>
      )}

      <main className="mx-auto flex w-full max-w-[680px] flex-1 flex-col items-center justify-center px-5 pb-16 pt-4 text-center sm:px-8">
        {/* Iconic 4 [Ghost] 4 centerpiece adapted to GoodTurn palette */}
        <div
          className="mb-3 flex items-center justify-center gap-3.5 sm:gap-5"
          aria-label={`${leftGlyph}0${rightGlyph}`}
        >
          <span className="select-none font-[family-name:var(--font-display)] text-[clamp(4.2rem,14vw,8.6rem)] leading-none tracking-[-0.04em] text-[#d6360d] dark:text-[#e64b22]">
            {leftGlyph}
          </span>

          <InteractiveGhost paused={modalOpen} />

          <span className="select-none font-[family-name:var(--font-display)] text-[clamp(4.2rem,14vw,8.6rem)] leading-none tracking-[-0.04em] text-[#d6360d] dark:text-[#e64b22]">
            {rightGlyph}
          </span>
        </div>

        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[clamp(2rem,5vw,3rem)] leading-[1.06] tracking-[-0.03em] text-[var(--foreground)]">
          {heading}
        </h1>

        <p className="mt-3 max-w-[460px] text-[15.5px] leading-[1.6] text-[var(--muted)] sm:text-[17px]">
          {subtitle}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {onPrimaryAction ? (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex h-[50px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#d6360d] px-9 text-[15.5px] font-semibold text-white shadow-[0_12px_28px_-12px_rgba(214,54,13,0.65)] transition-[background-color,transform] duration-150 hover:bg-[#bd2e0a] active:scale-[0.97]"
            >
              {primaryIcon === "retry" && (
                <RotateCw className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{primaryLabel}</span>
            </button>
          ) : (
            <Link
              href={primaryHref ?? "/feed"}
              className="inline-flex h-[50px] items-center justify-center gap-2 rounded-full bg-[#d6360d] px-9 text-[15.5px] font-semibold text-white shadow-[0_12px_28px_-12px_rgba(214,54,13,0.65)] transition-[background-color,transform] duration-150 hover:bg-[#bd2e0a] active:scale-[0.97]"
            >
              <span>{primaryLabel}</span>
            </Link>
          )}

          {secondaryHref && secondaryLabel && (
            <Link
              href={secondaryHref}
              className="inline-flex h-[50px] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 text-[15px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent-soft)]"
            >
              {secondaryLabel}
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="mt-6 cursor-pointer text-[14px] font-medium text-[var(--muted)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:text-[var(--foreground)] hover:decoration-[#d6360d]"
        >
          {infoLinkLabel}
        </button>
      </main>

      {showFooter && (
        <footer className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] px-5 py-5 text-[13px] text-[var(--muted)] sm:px-8">
          <span>© 2026 GoodTurn. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <Link
              href="/about"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              About
            </Link>
            <Link
              href="/terms?from=home"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              Terms
            </Link>
            <Link
              href="/privacy?from=home"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              Privacy
            </Link>
          </div>
        </footer>
      )}

      {/* Modal styled identically to LegalModal (Terms & Privacy preview sheet) */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ghost-info-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px] sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[min(84vh,720px)] w-full max-w-[760px] flex-col overflow-hidden rounded-[20px] border border-[#2C2825] bg-[#161412] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.75)]"
            >
              {/* Dark header matching LegalModal */}
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#2C2825] px-5 py-3.5 sm:px-6">
                <h2
                  id="ghost-info-modal-title"
                  className="truncate font-[family-name:var(--font-display)] text-[16px] font-bold tracking-[-0.02em] text-[#F8F7F3]"
                >
                  {modal.headerTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#D4CEC7] transition-colors hover:bg-white/12 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8F944]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Warm cream scrollable sheet matching LegalModal */}
              <div className="flex-1 overflow-y-auto bg-[#FFF4E4] text-[#111111]">
                <article className="mx-auto max-w-[60ch] px-6 py-10 sm:px-12 sm:py-12">
                  <span className="inline-flex items-center rounded-full bg-[#d8f944] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#111111]">
                    {modal.eyebrow}
                  </span>

                  <h1 className="mt-4 font-[family-name:var(--font-display)] text-[32px] leading-[1.06] tracking-[-0.03em] text-[#0D0D0D] sm:text-[42px]">
                    {modal.title}
                  </h1>

                  <p className="mt-4 text-[15.5px] leading-[1.7] text-[#1F1B18]">
                    {modal.intro}
                  </p>

                  {modal.digest && (
                    <p className="mt-4 inline-flex rounded-lg border border-[#E6D5BD] bg-white/70 px-3 py-1.5 font-mono text-[12px] text-[#4A443E]">
                      Reference ID: {modal.digest}
                    </p>
                  )}

                  <div className="mt-8 space-y-7 text-[15.5px] leading-[1.7] text-[#1F1B18]">
                    {modal.sections.map((section, idx) => (
                      <section key={idx}>
                        <h2 className="text-[18.5px] font-extrabold tracking-[-0.02em] text-[#0D0D0D]">
                          {section.heading}
                        </h2>
                        {section.paragraphs?.map((para, pIdx) => (
                          <p key={pIdx} className="mt-2">
                            {para}
                          </p>
                        ))}
                        {section.bullets && (
                          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
                            {section.bullets.map((bullet, bIdx) => (
                              <li key={bIdx}>{bullet}</li>
                            ))}
                          </ul>
                        )}
                      </section>
                    ))}
                  </div>

                  <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6D5BD] pt-6 text-[13.5px] text-[#59534E]">
                    <span>
                      Still stuck? Reach us at{" "}
                      <a
                        href="mailto:support@goodturn.app"
                        className="font-semibold text-[#D6360D] underline underline-offset-2 hover:text-[#BD2E0A]"
                      >
                        support@goodturn.app
                      </a>
                      .
                    </span>
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="cursor-pointer rounded-full bg-[#161412] px-5 py-2 text-[13.5px] font-semibold text-[#F8F7F3] transition-opacity hover:opacity-90"
                    >
                      Got it
                    </button>
                  </div>
                </article>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
