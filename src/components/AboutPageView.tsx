"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { getSessionMarker, hasLiveBackend } from "@/lib/preview-store";
import { LegalModal } from "@/components/LegalModal";
import { LegalDocKey } from "@/lib/legal-content";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

interface FloatingIconSpec {
  id: string;
  src: string;
  alt: string;
  positionClass: string;
  sizeClass: string;
  baseRotate: number;
  floatY: number;
  delay: number;
  duration: number;
}

const DESKTOP_FLOATING_ICONS: FloatingIconSpec[] = [
  {
    id: "flash",
    src: "/assets/about-3d/flash.png",
    alt: "3D lightning bolt representing urgent everyday favors",
    positionClass: "left-[6%] top-[10%] lg:left-[13%] lg:top-[11%]",
    sizeClass: "h-[88px] w-[88px] lg:h-[122px] lg:w-[122px]",
    baseRotate: -11,
    floatY: -12,
    delay: 0.08,
    duration: 4.2,
  },
  {
    id: "shield",
    src: "/assets/about-3d/shield.png",
    alt: "3D verified shield representing campus email and 4-digit PIN safety",
    positionClass: "left-[3%] top-[43%] lg:left-[8%] lg:top-[41%]",
    sizeClass: "h-[96px] w-[96px] lg:h-[132px] lg:w-[132px]",
    baseRotate: -7,
    floatY: 12,
    delay: 0.16,
    duration: 5.0,
  },
  {
    id: "heart",
    src: "/assets/about-3d/notify-heart.png",
    alt: "3D heart badge representing peer-to-peer campus kindness",
    positionClass: "left-[8%] bottom-[10%] lg:left-[15%] lg:bottom-[11%]",
    sizeClass: "h-[90px] w-[90px] lg:h-[124px] lg:w-[124px]",
    baseRotate: 9,
    floatY: -10,
    delay: 0.24,
    duration: 4.6,
  },
  {
    id: "chat",
    src: "/assets/about-3d/chat-bubble.png",
    alt: "3D chat bubbles representing direct coordination between classmates",
    positionClass: "right-[6%] top-[9%] lg:right-[13%] lg:top-[10%]",
    sizeClass: "h-[94px] w-[94px] lg:h-[130px] lg:w-[130px]",
    baseRotate: 10,
    floatY: 11,
    delay: 0.12,
    duration: 4.5,
  },
  {
    id: "map-pin",
    src: "/assets/about-3d/map-pin.png",
    alt: "3D location pin representing rough public campus meetup spots",
    positionClass: "right-[3%] top-[42%] lg:right-[8%] lg:top-[40%]",
    sizeClass: "h-[96px] w-[96px] lg:h-[132px] lg:w-[132px]",
    baseRotate: 8,
    floatY: -13,
    delay: 0.2,
    duration: 5.2,
  },
  {
    id: "notebook",
    src: "/assets/about-3d/notebook.png",
    alt: "3D campus notebook representing verified student community",
    positionClass: "right-[8%] bottom-[10%] lg:right-[15%] lg:bottom-[11%]",
    sizeClass: "h-[90px] w-[90px] lg:h-[124px] lg:w-[124px]",
    baseRotate: -9,
    floatY: 10,
    delay: 0.28,
    duration: 4.8,
  },
];

const MOBILE_STRIP_ICONS = [
  {
    id: "m-flash",
    src: "/assets/about-3d/flash.png",
    alt: "3D lightning icon",
    rotate: -8,
  },
  {
    id: "m-shield",
    src: "/assets/about-3d/shield.png",
    alt: "3D safety shield icon",
    rotate: 4,
  },
  {
    id: "m-pin",
    src: "/assets/about-3d/map-pin.png",
    alt: "3D meetup pin icon",
    rotate: -5,
  },
  {
    id: "m-heart",
    src: "/assets/about-3d/notify-heart.png",
    alt: "3D favor heart icon",
    rotate: 7,
  },
  {
    id: "m-chat",
    src: "/assets/about-3d/chat-bubble.png",
    alt: "3D chat bubble icon",
    rotate: -6,
  },
];

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "free",
    question: "Is GoodTurn free?",
    answer:
      "Yes. Posting requests, claiming favors, and coordinating handoffs on GoodTurn are completely free with no fees or paid plans.",
  },
  {
    id: "who-can-join",
    question: "Who can join GoodTurn?",
    answer:
      "GoodTurn is built for university students aged 16 and older with a recognized school email address (including domains such as .edu, .edu.gh, .ac.uk, and student subdomains). Verified students join their school's private campus feed. Visitors and hackathon judges who sign in without a recognized university email are placed in Demo Campus, a separate preview feed.",
  },
  {
    id: "badges-profiles",
    question: "How do verified badges and student profiles work?",
    answer:
      "Students whose email domain matches a recognized university receive a verified badge next to their name. Classmate profiles display only a student's name, school, verified status, completed helps and handoffs, and earned badges. Email addresses, private meetup notes, and full request histories stay private.",
  },
  {
    id: "safety-pin",
    question: "How does the 4-digit Safety PIN work?",
    answer:
      "Each posted request generates a private 4-digit Safety PIN visible only to the requester. When both students meet in person and complete the favor, the requester shares the PIN so the helper can confirm the handoff and close the request.",
  },
  {
    id: "limits-expiry",
    question: "What are the posting limits and expiration rules?",
    answer:
      "You can post up to 5 requests in a 24-hour window. Unclaimed open requests expire automatically after 7 days, and claimed requests automatically return to open status if unconfirmed after 4 hours.",
  },
  {
    id: "privacy-location",
    question: "Who can see my meetup details, messages, and voice notes?",
    answer:
      "Only a general campus area appears on the public feed. Your exact meetup note and private handoff chat unlock exclusively for the classmate who claims your request. Active chats support text messages, replies, short voice notes (up to 60 seconds), editing messages while a claim is active, and deleting messages within 15 minutes of sending. Once the Safety PIN is verified, the chat becomes read-only.",
  },
  {
    id: "safety-reports",
    question: "How do I report a request or manage my account?",
    answer:
      "You can report any classmate's request from the request drawer in the feed or from the handoff chat thread. Requesters can edit or remove open requests before they are claimed, and helpers can release a claim if plans change. To delete your account permanently, open the account menu in the sidebar (or top bar on mobile) and choose Delete account. Sessions also sign out automatically after 2 hours of inactivity.",
  },
];

export function AboutPageView() {
  const prefersReducedMotion = useReducedMotion();
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocKey | null>(null);

  useEffect(() => {
    let active = true;

    async function checkAuth() {
      if (!hasLiveBackend()) {
        if (active) setIsSignedIn(getSessionMarker() === "signed_in");
        return;
      }
      try {
        const { data } = await getBackendClient().auth.getSession();
        const user = data?.session?.user;
        if (active) setIsSignedIn(Boolean(user && user.emailVerified !== false));
      } catch {
        if (active) setIsSignedIn(false);
      }
    }

    const onRecheck = () => {
      void checkAuth();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "goodturn_session_state_v1") {
        void checkAuth();
      }
    };

    void checkAuth();
    window.addEventListener("pageshow", onRecheck);
    window.addEventListener("popstate", onRecheck);
    window.addEventListener("focus", onRecheck);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("pageshow", onRecheck);
      window.removeEventListener("popstate", onRecheck);
      window.removeEventListener("focus", onRecheck);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggleFaq(id: string) {
    setOpenFaqId((current) => (current === id ? null : id));
  }

  return (
    <div className="font-[family-name:var(--font-body)] min-h-screen w-full overflow-x-clip bg-white text-[#0A0A0A]">
      {/* Hero stage — no top bar, centered story + floating 3D icons */}
      <section className="jampolls-canvas relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(17,17,17,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(17,17,17,0.03)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_78%_72%_at_50%_48%,#000_45%,transparent_100%)]"
        />

        <div className="relative mx-auto flex min-h-[78vh] w-full max-w-[1320px] flex-col items-center justify-center px-5 py-20 sm:px-8 sm:py-28 lg:min-h-[84vh] lg:px-12">
          {/* Desktop/tablet perimeter floating 3D icons */}
          <div aria-hidden="true" className="hidden md:block">
            {DESKTOP_FLOATING_ICONS.map((icon) => (
              <motion.div
                key={icon.id}
                className={`pointer-events-none absolute z-10 ${icon.positionClass}`}
                initial={
                  prefersReducedMotion
                    ? { opacity: 1, scale: 1, y: 0, rotate: icon.baseRotate }
                    : {
                        opacity: 0,
                        scale: 0.62,
                        y: 26,
                        rotate: icon.baseRotate - 12,
                      }
                }
                animate={{ opacity: 1, scale: 1, y: 0, rotate: icon.baseRotate }}
                transition={{
                  type: "spring",
                  stiffness: 220,
                  damping: 20,
                  delay: prefersReducedMotion ? 0 : icon.delay,
                }}
              >
                <motion.div
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : {
                          y: [0, icon.floatY, 0],
                          rotate: [
                            icon.baseRotate - 2,
                            icon.baseRotate + 2.5,
                            icon.baseRotate - 2,
                          ],
                        }
                  }
                  transition={
                    prefersReducedMotion
                      ? undefined
                      : {
                          duration: icon.duration,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: icon.delay,
                        }
                  }
                >
                  <img
                    src={icon.src}
                    alt={icon.alt}
                    referrerPolicy="no-referrer"
                    className={`${icon.sizeClass} object-contain drop-shadow-[0_22px_32px_rgba(40,14,26,0.16)] select-none`}
                  />
                </motion.div>
              </motion.div>
            ))}
          </div>

          {/* Centered Hero Copy + CTA */}
          <div className="relative z-20 mx-auto flex max-w-[660px] flex-col items-center text-center">
            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              className="text-[14px] font-semibold tracking-[0.04em] text-[#C94112] sm:text-[15px]"
            >
              About GoodTurn
            </motion.p>

            <motion.h1
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.06, ease: EASE_OUT }}
              className="mt-4 font-[family-name:var(--font-display)] text-[clamp(2.25rem,6.5vw,4.15rem)] leading-[1.06] tracking-[-0.02em] text-[#050505] text-balance"
            >
              Campus help, powered by people nearby.
            </motion.h1>

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT }}
              className="mt-6 max-w-[540px] text-[17px] leading-[1.55] tracking-[-0.01em] text-[#1D181B]/80 sm:text-[19.5px]"
            >
              GoodTurn turns quick everyday favors into real campus trust. Ask
              for a spare charger, a quick lift, or an extra hand—backed by
              verified student emails and a 4-digit handoff PIN.
            </motion.p>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.22, ease: EASE_OUT }}
              className="mt-8 flex flex-col items-center gap-3.5 sm:mt-9"
            >
              <Link
                href={isSignedIn ? "/feed" : "/auth?mode=signup"}
                className="inline-flex h-[52px] items-center justify-center rounded-full bg-[#FF9D2E] px-9 text-[16px] font-medium whitespace-nowrap shrink-0 text-[#111111] shadow-[0_10px_24px_-12px_rgba(245,144,30,0.65)] transition-[background-color,transform] duration-150 hover:bg-[#F5901E] active:scale-[0.97] sm:h-[54px] sm:px-10 sm:text-[16.5px]"
              >
                <span>{isSignedIn ? "Open Campus Feed" : "Get Started"}</span>
              </Link>

              <div className="flex flex-nowrap items-center justify-center gap-2 text-[12px] min-[360px]:text-[13px] sm:gap-3 sm:text-[14px] font-medium text-[#1D181B]/70 whitespace-nowrap">
                {isSignedIn ? (
                  <>
                    <Link
                      href="/create"
                      className="whitespace-nowrap transition-colors hover:text-[#0A0A0A] underline underline-offset-4 decoration-black/20 hover:decoration-black/60"
                    >
                      Post a request
                    </Link>
                    <span aria-hidden="true" className="text-black/25 select-none">
                      ·
                    </span>
                    <Link
                      href="/profile"
                      className="whitespace-nowrap transition-colors hover:text-[#0A0A0A] underline underline-offset-4 decoration-black/20 hover:decoration-black/60"
                    >
                      My profile
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/auth"
                      className="whitespace-nowrap transition-colors hover:text-[#0A0A0A] underline underline-offset-4 decoration-black/20 hover:decoration-black/60"
                    >
                      Already have an account? Log in
                    </Link>
                    <span aria-hidden="true" className="text-black/25 select-none">
                      ·
                    </span>
                    <Link
                      href="/"
                      className="whitespace-nowrap transition-colors hover:text-[#0A0A0A] underline underline-offset-4 decoration-black/20 hover:decoration-black/60"
                    >
                      Back home
                    </Link>
                  </>
                )}
              </div>
            </motion.div>

            {/* Mobile-only clean 3D icon strip so icons never crowd headline copy */}
            <div
              aria-hidden="true"
              className="mt-12 flex items-center justify-center gap-3 md:hidden"
            >
              {MOBILE_STRIP_ICONS.map((item, idx) => (
                <motion.div
                  key={item.id}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1, scale: 1, y: 0, rotate: item.rotate }
                      : { opacity: 0, scale: 0.7, y: 18, rotate: item.rotate }
                  }
                  animate={{ opacity: 1, scale: 1, y: 0, rotate: item.rotate }}
                  transition={{
                    type: "spring",
                    stiffness: 240,
                    damping: 20,
                    delay: prefersReducedMotion ? 0 : 0.14 + idx * 0.06,
                  }}
                >
                  <motion.div
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { y: [0, idx % 2 === 0 ? -6 : 6, 0] }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : {
                            duration: 3.6 + idx * 0.35,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }
                    }
                  >
                    <img
                      src={item.src}
                      alt={item.alt}
                      referrerPolicy="no-referrer"
                      className="h-14 w-14 object-contain drop-shadow-[0_12px_18px_rgba(40,14,26,0.16)] select-none"
                    />
                  </motion.div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* Soft fade into the white FAQ stage */}
        <div
          aria-hidden="true"
          className="h-14 w-full bg-gradient-to-b from-transparent to-white sm:h-20"
        />
      </section>

      {/* FAQ Section matching clean rounded accordion reference */}
      <section
        aria-labelledby="faq-heading"
        className="bg-white px-5 pb-20 pt-8 sm:px-8 sm:pb-24 sm:pt-12"
      >
        <div className="mx-auto w-full max-w-[780px]">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="text-center"
          >
            <h2
              id="faq-heading"
              className="font-[family-name:var(--font-display)] text-[clamp(1.95rem,4.5vw,2.85rem)] leading-[1.12] tracking-[-0.02em] text-[#111111]"
            >
              Frequently asked questions
            </h2>
            <p className="mt-2.5 text-[16px] text-[#4B4743] sm:text-[18px]">
              Clear answers about eligibility, privacy, and safe handoffs.
            </p>
          </motion.div>

          <div className="mt-10 space-y-3.5 sm:mt-12">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqId === item.id;
              const panelId = `faq-panel-${item.id}`;
              const buttonId = `faq-trigger-${item.id}`;

              return (
                <motion.div
                  key={item.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.42,
                    delay: prefersReducedMotion ? 0 : idx * 0.04,
                    ease: EASE_OUT,
                  }}
                  className="overflow-hidden rounded-[18px] bg-[#F4F4F5] transition-colors duration-150 hover:bg-[#ECECEE]"
                >
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleFaq(item.id)}
                    className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left sm:px-7 sm:py-5"
                  >
                    <span className="text-[16px] font-semibold leading-[1.35] text-[#111111] sm:text-[17.5px]">
                      {item.question}
                    </span>
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E4E4E7] text-[#111111] transition-colors"
                    >
                      <Plus
                        className={`h-[18px] w-[18px] transition-transform duration-200 ${
                          isOpen ? "rotate-45" : "rotate-0"
                        }`}
                        strokeWidth={2}
                      />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: -4 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: -4 }
                        }
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className="px-5 pb-5 pt-0 sm:px-7 sm:pb-6"
                      >
                        <p className="max-w-[66ch] text-[15px] leading-[1.6] text-[#44403C] sm:text-[15.5px]">
                          {item.answer}
                        </p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-black/[0.06] bg-white px-5 py-8 sm:px-8">
        <div className="mx-auto flex w-full max-w-[1100px] flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-4">
            <Link
              href="/"
              aria-label="GoodTurn home"
              className="inline-flex shrink-0 items-center transition-opacity hover:opacity-80"
            >
              <img
                src="/assets/brand/goodturn-wordmark.png"
                alt="GoodTurn"
                className="h-[20px] w-auto object-contain"
              />
            </Link>
            <p className="text-[13.5px] text-[#4B4743]">
              © 2026 GoodTurn. All rights reserved.
            </p>
          </div>

          <nav
            aria-label="About footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] font-medium text-[#4B4743]"
          >
            <Link
              href="/"
              className="whitespace-nowrap transition-colors hover:text-[#111111]"
            >
              Home
            </Link>
            {isSignedIn ? (
              <>
                <button
                  type="button"
                  onClick={() => setActiveLegalDoc("terms")}
                  className="whitespace-nowrap transition-colors hover:text-[#111111] cursor-pointer"
                >
                  Terms
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLegalDoc("privacy")}
                  className="whitespace-nowrap transition-colors hover:text-[#111111] cursor-pointer"
                >
                  Privacy
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/terms?from=about"
                  className="whitespace-nowrap transition-colors hover:text-[#111111]"
                >
                  Terms
                </Link>
                <Link
                  href="/privacy?from=about"
                  className="whitespace-nowrap transition-colors hover:text-[#111111]"
                >
                  Privacy
                </Link>
              </>
            )}
          </nav>
        </div>
      </footer>

      <LegalModal
        docKey={activeLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
      />
    </div>
  );
}
