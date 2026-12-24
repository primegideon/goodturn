"use client";

import React from "react";

export function VerifiedCheckmark({
  size = 20,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 select-none drop-shadow-sm ${className}`}
      aria-label="Verified student"
    >
      {/* 12-point scalloped verified badge background */}
      <path
        d="M9.6 2.4a2.5 2.5 0 0 1 4.8 0 2.5 2.5 0 0 0 2.5 1.4 2.5 2.5 0 0 1 3.4 3.4 2.5 2.5 0 0 0 1.4 2.5 2.5 2.5 0 0 1 0 4.8 2.5 2.5 0 0 0-1.4 2.5 2.5 2.5 0 0 1-3.4 3.4 2.5 2.5 0 0 0-2.5 1.4 2.5 2.5 0 0 1-4.8 0 2.5 2.5 0 0 0-2.5-1.4 2.5 2.5 0 0 1-3.4-3.4 2.5 2.5 0 0 0-1.4-2.5 2.5 2.5 0 0 1 0-4.8 2.5 2.5 0 0 0 1.4-2.5 2.5 2.5 0 0 1 3.4-3.4 2.5 2.5 0 0 0 2.5-1.4z"
        fill="#0284C7"
      />
      {/* Crisp checkmark */}
      <path
        d="M7.75 12.25l2.75 2.75 5.75-6"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VerifiedStudentPill({
  schoolName,
  className = "",
}: {
  schoolName?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#0284C7]/10 px-2.5 py-1 text-[12px] font-semibold text-[#0284C7] dark:bg-[#0284C7]/20 dark:text-[#38BDF8] ${className}`}
    >
      <VerifiedCheckmark size={15} />
      <span>Verified {schoolName || "Student"}</span>
    </span>
  );
}
