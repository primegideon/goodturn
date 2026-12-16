"use client";

import { useState } from "react";
import { CheckCircle2, Lock, MapPin, ShieldCheck } from "lucide-react";

const SAMPLE_PIN = ["4", "8", "2", "9"];

export function HeroHandoffPreview() {
  const [step, setStep] = useState<"claimed" | "completed">("claimed");

  return (
    <div className="w-full max-w-[380px] mx-auto">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-stone-100">
          <div className="flex items-center gap-2 text-xs font-medium text-stone-600">
            <MapPin className="h-3.5 w-3.5 text-teal-700" />
            <span>Main Hall</span>
            <span className="text-stone-300">/</span>
            <span className="text-amber-700 font-medium">Urgent</span>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
              step === "completed"
                ? "bg-teal-50 text-teal-800"
                : "bg-zinc-100 text-zinc-800"
            }`}
          >
            {step === "completed" ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                Completed
              </>
            ) : (
              "Claimed by Alex M."
            )}
          </span>
        </div>

        <div className="pt-4 space-y-2">
          <h2 className="text-base font-semibold tracking-[-0.015em] text-zinc-900">
            Borrow a USB-C laptop charger for 2 hours
          </h2>
          <p className="text-sm leading-relaxed text-stone-600">
            Need a 65W charger before my afternoon lab. Returning right after class.
          </p>
        </div>

        <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <Lock className="h-3.5 w-3.5 text-teal-700" />
            <span>Private meetup note (unlocked on claim)</span>
          </div>
          <p className="mt-1.5 text-sm text-zinc-800">
            Waiting by the Main Hall entrance desk. Wearing a grey hoodie.
          </p>
        </div>

        <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              4-digit Safety PIN
            </span>
            <span className="text-xs text-stone-500">
              {step === "claimed" ? "Enter at meetup" : "Verified in person"}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-2.5">
            {SAMPLE_PIN.map((digit, index) => (
              <div
                key={index}
                className={`flex h-12 items-center justify-center rounded-lg border text-lg font-semibold tabular-nums transition-colors duration-150 ${
                  step === "completed"
                    ? "border-teal-600 bg-teal-50/60 text-teal-900"
                    : "border-stone-200 bg-stone-50 text-zinc-900"
                }`}
              >
                {digit}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setStep((prev) => (prev === "claimed" ? "completed" : "claimed"))
            }
            className="mt-3.5 w-full min-h-11 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-[0.97] cursor-pointer"
          >
            {step === "claimed" ? "Confirm PIN Handoff" : "Reset Sample Handoff"}
          </button>
        </div>
      </div>

      <p className="mt-2.5 text-center text-xs text-stone-500">
        Interactive handoff preview using sample campus data
      </p>
    </div>
  );
}
