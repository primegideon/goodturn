"use client";

import "./globals.css";
import { ErrorPageScene } from "@/components/ErrorPageScene";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-[#F8F7F3] text-[#111111] antialiased">
        <ErrorPageScene
          variant="500"
          heading="Our servers hit 1%."
          subtitle="We’re hunting down a charger right now. Give it a sec."
          primaryLabel="Try reloading"
          onPrimaryAction={reset}
          primaryIcon="retry"
          footerPrompt="Still stuck?"
          footerLinkLabel="Go home"
          footerLinkHref="/"
          digest={error.digest}
        />
      </body>
    </html>
  );
}
