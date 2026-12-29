"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, X } from "lucide-react";
import { LEGAL_DOCUMENTS, LegalDocKey } from "@/lib/legal-content";

interface LegalModalProps {
  docKey: LegalDocKey | null;
  onClose: () => void;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function LegalModal({ docKey, onClose }: LegalModalProps) {
  const doc = docKey ? LEGAL_DOCUMENTS[docKey] : null;

  useEffect(() => {
    if (!docKey) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [docKey, onClose]);

  return (
    <AnimatePresence>
      {doc && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[3px] sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[min(84vh,760px)] w-full max-w-[920px] flex-col overflow-hidden rounded-[20px] border border-[#2C2825] bg-[#161412] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.75)]"
          >
            {/* Dark header matching embedded document preview pattern */}
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#2C2825] px-5 py-3.5 sm:px-6">
              <div className="flex min-w-0 items-center gap-2">
                <h2
                  id="legal-modal-title"
                  className="truncate text-[16px] font-bold tracking-[-0.02em] text-[#FCFBF9] font-[family-name:var(--font-display)]"
                >
                  {doc.headerTitle}
                </h2>
                <a
                  href={doc.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${doc.headerTitle} in new tab`}
                  title={`Open ${doc.headerTitle} in new tab`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#B8B1A9] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF3E]"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close document preview"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#D4CEC7] transition-colors hover:bg-white/12 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D8FF3E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Warm cream scrollable document sheet */}
            <div className="flex-1 overflow-y-auto bg-[#FFF4E4] text-[#111111] dark:bg-[#FFF4E4] dark:text-[#111111]">
              <article className="mx-auto max-w-[65ch] px-6 py-10 sm:px-12 sm:py-14">
                <h1 className="font-[family-name:var(--font-display)] text-[36px] leading-[1.06] tracking-[-0.03em] text-[#0D0D0D] sm:text-[48px]">
                  {doc.title}
                </h1>

                <div className="mt-8 space-y-8 text-[15.5px] leading-[1.7] text-[#1F1B18]">
                  <section>
                    <h2 className="text-[19px] font-extrabold tracking-[-0.02em] text-[#0D0D0D]">
                      Introduction
                    </h2>
                    <p className="mt-2.5">{doc.intro}</p>
                  </section>

                  {doc.sections.map((section) => (
                    <section key={section.id} id={section.id}>
                      <h2 className="text-[19px] font-extrabold tracking-[-0.02em] text-[#0D0D0D]">
                        {section.heading}
                      </h2>
                      {section.paragraphs?.map((para, idx) => (
                        <p key={idx} className="mt-2.5">
                          {para}
                        </p>
                      ))}
                      {section.bullets && (
                        <ul className="mt-3 list-disc space-y-2 pl-5">
                          {section.bullets.map((bullet, idx) => (
                            <li key={idx}>{bullet}</li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}
                </div>

                <div className="mt-12 border-t border-[#E6D5BD] pt-6 text-[13.5px] text-[#4B4743]">
                  Questions? Contact{" "}
                  <a
                    href="mailto:support@goodturncampus.me"
                    className="font-semibold text-[#E5390D] underline underline-offset-2 hover:text-[#C9300A]"
                  >
                    support@goodturncampus.me
                  </a>
                  .
                </div>
              </article>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
