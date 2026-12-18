"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Lock, MapPin, ShieldCheck, X } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { RequestUrgency } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface RequestComposerModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (result: { requestId: number; pinCode: string; title: string }) => void;
}

const URGENCY_OPTIONS: { value: RequestUrgency; label: string; hint: string }[] = [
  { value: "urgent", label: "Urgent", hint: "Needed right away" },
  { value: "today", label: "Today", hint: "Within a few hours" },
  { value: "flexible", label: "Flexible", hint: "Anytime before expiry" },
];

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function RequestComposerModal({
  open,
  onClose,
  onCreated,
}: RequestComposerModalProps) {
  const [title, setTitle] = useState("");
  const [roughLocation, setRoughLocation] = useState("");
  const [urgency, setUrgency] = useState<RequestUrgency>("today");
  const [description, setDescription] = useState("");
  const [meetupNote, setMeetupNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function resetForm() {
    setTitle("");
    setRoughLocation("");
    setUrgency("today");
    setDescription("");
    setMeetupNote("");
  }

  function handleClose() {
    if (submitting) return;
    onClose();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const cleanTitle = title.trim();
    const cleanLocation = roughLocation.trim();
    const cleanDesc = description.trim();
    const cleanNote = meetupNote.trim();

    if (cleanTitle.length < 3 || cleanTitle.length > 120) {
      toast.error("Title must be between 3 and 120 characters.");
      return;
    }
    if (cleanLocation.length < 3 || cleanLocation.length > 80) {
      toast.error("Rough location must be between 3 and 80 characters.");
      return;
    }
    if (cleanDesc.length < 3 || cleanDesc.length > 1000) {
      toast.error("Details must be between 3 and 1000 characters.");
      return;
    }
    if (cleanNote.length < 3 || cleanNote.length > 300) {
      toast.error("Private meetup note must be between 3 and 300 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const backend = getBackendClient();
      const { data, error } = await backend.rpc("create_request", {
        p_title: cleanTitle,
        p_description: cleanDesc,
        p_rough_location: cleanLocation,
        p_urgency: urgency,
        p_meetup_note: cleanNote,
      });

      if (error) {
        toast.error(error.message || "Could not post your request.");
        return;
      }

      const result = data as {
        ok?: boolean;
        error?: string;
        request_id?: number;
        pin_code?: string;
      } | null;

      if (!result?.ok || !result.request_id || !result.pin_code) {
        toast.error(result?.error || "Could not post your request.");
        return;
      }

      resetForm();
      onCreated({
        requestId: result.request_id,
        pinCode: result.pin_code,
        title: cleanTitle,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="composer-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={handleClose}
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="relative z-10 w-full max-w-[520px] rounded-t-3xl sm:rounded-3xl border border-stone-200 bg-white p-6 shadow-[0_30px_70px_-20px_rgba(24,24,27,0.3)] max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-stone-100">
              <div>
                <h2
                  id="composer-title"
                  className="text-lg font-semibold tracking-[-0.02em] text-zinc-900"
                >
                  Ask Campus for Help
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Open requests expire after 24 hours. Up to 3 active at once.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleClose}
                aria-label="Close composer"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-stone-600 transition-colors hover:bg-stone-200 hover:text-zinc-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="req-title"
                  className="block text-sm font-medium text-zinc-800"
                >
                  What do you need?
                </label>
                <Input
                  id="req-title"
                  type="text"
                  disabled={submitting}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Borrow a USB-C laptop charger for 1 hour"
                  className="mt-1.5"
                />
              </div>

              <div>
                <label
                  htmlFor="req-location"
                  className="block text-sm font-medium text-zinc-800"
                >
                  Rough Campus Location
                </label>
                <div className="relative mt-1.5">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <Input
                    id="req-location"
                    type="text"
                    disabled={submitting}
                    maxLength={80}
                    value={roughLocation}
                    onChange={(e) => setRoughLocation(e.target.value)}
                    placeholder="Near Main Library"
                    className="pl-10"
                  />
                </div>
                <p className="mt-1 text-[11px] text-stone-500">
                  Shown on your campus feed so nearby classmates know if they can help.
                </p>
              </div>

              <div>
                <span className="block text-sm font-medium text-zinc-800">
                  Urgency
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {URGENCY_OPTIONS.map((option) => {
                    const selected = urgency === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={submitting}
                        onClick={() => setUrgency(option.value)}
                        className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                          selected
                            ? "border-teal-700 bg-teal-50/70 text-teal-950"
                            : "border-stone-200 bg-white text-zinc-700 hover:border-stone-300"
                        }`}
                      >
                        <div className="text-xs font-semibold">{option.label}</div>
                        <div className="text-[10px] text-stone-500 mt-0.5">
                          {option.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="req-desc"
                  className="block text-sm font-medium text-zinc-800"
                >
                  Details
                </label>
                <textarea
                  id="req-desc"
                  rows={3}
                  disabled={submitting}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add any helpful context (timing, item specs, etc.)."
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-stone-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-3 focus:ring-teal-700/12 disabled:opacity-60"
                />
              </div>

              <div className="rounded-2xl border border-teal-200/80 bg-teal-50/45 p-3.5">
                <label
                  htmlFor="req-meetup"
                  className="flex items-center gap-1.5 text-xs font-semibold text-teal-950"
                >
                  <Lock className="h-3.5 w-3.5 text-teal-700" />
                  <span>Private Meetup Note (Hidden Until Claimed)</span>
                </label>
                <textarea
                  id="req-meetup"
                  rows={2}
                  disabled={submitting}
                  maxLength={300}
                  value={meetupNote}
                  onChange={(e) => setMeetupNote(e.target.value)}
                  placeholder="Exact spot or contact info (e.g., Ground floor study desk, call/text...)"
                  className="mt-2 w-full rounded-xl border border-teal-200/90 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-stone-400 transition-colors focus:border-teal-700 focus:outline-none focus:ring-3 focus:ring-teal-700/12 disabled:opacity-60"
                />
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-teal-900/80">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                  Only visible to the classmate who claims your request.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={handleClose}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Posting..." : "Post Request"}
                </Button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
