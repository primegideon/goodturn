"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Flag, X } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { getFriendlyErrorMessage } from "@/lib/errors";
import { hasLiveBackend, previewDelay } from "@/lib/preview-store";

interface ReportRequestModalProps {
  open: boolean;
  requestId: number | null;
  requestTitle?: string;
  onClose: () => void;
  onReported?: (requestId: number) => void;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function ReportRequestModal({
  open,
  requestId,
  requestTitle,
  onClose,
  onReported,
}: ReportRequestModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const handleClose = useCallback(() => {
    setReason("");
    setError(null);
    setSubmitting(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const focusTimer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !dialogRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialogRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, submitting, handleClose]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!requestId || submitting) return;

    const trimmed = reason.trim();
    if (trimmed.length < 3 || trimmed.length > 500) {
      setError("Describe the issue in 3 to 500 characters.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (!hasLiveBackend()) {
        await previewDelay(450);
        toast.success("Report submitted and hidden from your feed.");
        onReported?.(requestId);
        handleClose();
        return;
      }

      const backend = getBackendClient();
      const { error: insertError } = await backend.from("reports").insert({
        request_id: requestId,
        reason: trimmed,
      });

      if (insertError) {
        const msg = `${insertError.message ?? ""} ${insertError.code ?? ""}`.toLowerCase();
        if (msg.includes("duplicate") || msg.includes("23505") || msg.includes("unique")) {
          setError("You have already reported this request.");
        } else {
          setError(
            getFriendlyErrorMessage(insertError, "Could not submit your report.")
          );
        }
        return;
      }

      void fetch("/api/email/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      }).catch(() => undefined);

      toast.success("Report submitted and hidden from your feed.");
      onReported?.(requestId);
      handleClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, "Could not submit your report."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && requestId !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-request-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => {
            if (!submitting) handleClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-[28px] border border-[#E3DFD6] bg-white p-6 shadow-[0_28px_80px_-20px_rgba(17,17,17,0.35)] dark:border-[#2A2420] dark:bg-[#171412]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#DC2626] dark:bg-[#3A1C1C] dark:text-[#F87171]">
                  <Flag className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2
                    id="report-request-modal-title"
                    className="text-[18px] font-extrabold tracking-[-0.025em] text-[#0D0D0D] dark:text-[#FCFBF9]"
                  >
                    Report request
                  </h2>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#635E59] dark:text-[#A8A29C]">
                    Flag unsafe, misleading, or inappropriate content for review.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleClose}
                aria-label="Close report modal"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7D7873] transition-colors hover:bg-[#F3F0E9] hover:text-[#111111] disabled:opacity-50 dark:hover:bg-[#26211D] dark:hover:text-[#FCFBF9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {requestTitle && (
              <div className="mt-4 rounded-2xl border border-[#EFECE4] bg-[#FCFBF9] px-3.5 py-2.5 text-[12.5px] dark:border-[#241F1C] dark:bg-[#110F0E]">
                <span className="text-[#7D7873] dark:text-[#9A938C]">Request: </span>
                <span className="font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]">
                  {requestTitle}
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="gt-report-reason"
                  className="block text-[12.5px] font-semibold text-[#0D0D0D] dark:text-[#FCFBF9]"
                >
                  Reason
                </label>
                <textarea
                  ref={textareaRef}
                  id="gt-report-reason"
                  rows={4}
                  required
                  minLength={3}
                  maxLength={500}
                  disabled={submitting}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Describe what happened or why this request should be reviewed"
                  className="mt-1.5 w-full resize-none rounded-2xl border border-[#E3DFD6] bg-[#FCFBF9] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#0D0D0D] placeholder:text-[#8B857F] transition-colors focus:border-[#111111] focus:bg-white focus:outline-none dark:border-[#2A2420] dark:bg-[#0F0D0C] dark:text-[#FCFBF9] dark:placeholder:text-[#6E6761] dark:focus:border-[#D8FF3E] dark:focus:bg-[#171412]"
                />
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11.5px]">
                  <span
                    className={
                      error
                        ? "font-semibold text-[#DC2626] dark:text-[#F87171]"
                        : "text-[#7D7873] dark:text-[#9A938C]"
                    }
                  >
                    {error || "Your report stays private."}
                  </span>
                  <span className="shrink-0 tabular-nums text-[#7D7873] dark:text-[#9A938C]">
                    {reason.trim().length}/500
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleClose}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full border border-[#E3DFD6] bg-white px-4 text-[13px] font-semibold text-[#0D0D0D] transition-colors hover:bg-[#F3F0E9] disabled:opacity-50 dark:border-[#3A322D] dark:bg-[#211D1A] dark:text-[#FCFBF9] dark:hover:bg-[#2B2521]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || reason.trim().length < 3}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#DC2626] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {submitting ? "Submitting" : "Submit report"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
