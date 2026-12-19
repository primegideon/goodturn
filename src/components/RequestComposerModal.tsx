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
  { value: "urgent", label: "Urgent", hint: "Right away" },
  { value: "today", label: "Today", hint: "Within hours" },
  { value: "flexible", label: "Flexible", hint: "Before expiry" },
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
            transition={{ duration: 0.16 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="relative z-10 w-full max-w-[520px] rounded-t-3xl sm:rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-[0_24px_64px_-20px_rgba(9,9,11,0.35)]"
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-zinc-100">
              <div>
                <h2
                  id="composer-title"
                  className="text-base font-semibold tracking-[-0.02em] text-[#09090B]"
                >
                  Ask Campus for Help
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Open for 7 days · Up to 3 active requests at once.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleClose}
                aria-label="Close composer"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 transition-colors hover:bg-zinc-200 hover:text-[#09090B] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="req-title"
                  className="block text-xs font-medium text-zinc-800"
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
                  className="mt-1 h-10"
                />
              </div>

              <div>
                <label
                  htmlFor="req-location"
                  className="block text-xs font-medium text-zinc-800"
                >
                  Rough Campus Location
                </label>
                <div className="relative mt-1">
                  <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <Input
                    id="req-location"
                    type="text"
                    disabled={submitting}
                    maxLength={80}
                    value={roughLocation}
                    onChange={(e) => setRoughLocation(e.target.value)}
                    placeholder="Near Main Library"
                    className="h-10 pl-10"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-zinc-800">
                  Urgency
                </span>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {URGENCY_OPTIONS.map((option) => {
                    const selected = urgency === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={submitting}
                        onClick={() => setUrgency(option.value)}
                        className={`rounded-xl border px-3 py-1.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? "border-[#09090B] bg-zinc-900 text-white"
                            : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                        }`}
                      >
                        <div className="text-xs font-semibold">{option.label}</div>
                        <div
                          className={`text-[10px] ${
                            selected ? "text-zinc-300" : "text-zinc-500"
                          }`}
                        >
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
                  className="block text-xs font-medium text-zinc-800"
                >
                  Details
                </label>
                <textarea
                  id="req-desc"
                  rows={2}
                  disabled={submitting}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Timing, item specs, or anything useful."
                  className="mt-1 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 transition-colors focus:border-[#09090B] focus:outline-none focus:ring-3 focus:ring-zinc-900/10 disabled:opacity-60"
                />
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3">
                <label
                  htmlFor="req-meetup"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#09090B]"
                >
                  <Lock className="h-3.5 w-3.5 text-zinc-600" />
                  <span>Private Meetup Note</span>
                  <span className="ml-auto text-[10px] font-medium text-zinc-500">
                    Hidden until claimed
                  </span>
                </label>
                <textarea
                  id="req-meetup"
                  rows={2}
                  disabled={submitting}
                  maxLength={300}
                  value={meetupNote}
                  onChange={(e) => setMeetupNote(e.target.value)}
                  placeholder="Exact spot or contact info (only revealed after a claim)"
                  className="mt-1.5 w-full resize-none rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-[#09090B] placeholder:text-zinc-400 transition-colors focus:border-[#09090B] focus:outline-none focus:ring-3 focus:ring-zinc-900/10 disabled:opacity-60"
                />
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-zinc-500">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                  Closed automatically once the 4-digit Safety PIN is confirmed.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={submitting}
                  onClick={handleClose}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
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
