"use client";

import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <Toaster
        position="bottom-center"
        richColors
        closeButton
        toastOptions={{
          style: {
            borderRadius: "14px",
            fontSize: "14px",
          },
        }}
      />
    </MotionConfig>
  );
}
