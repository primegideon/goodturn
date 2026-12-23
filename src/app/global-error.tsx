"use client";

import "./globals.css";
import { GhostErrorScene } from "@/components/GhostErrorScene";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-[#f8f7f3] text-[#0d0d0d] antialiased dark:bg-[#0f0d0c] dark:text-[#f8f7f3]">
        <GhostErrorScene
          leftGlyph="O"
          rightGlyph="PS"
          heading="Boo! Something broke!"
          subtitle="GoodTurn couldn’t finish loading right now. Give it a quick retry to jump back in."
          primaryLabel="Try again"
          onPrimaryAction={reset}
          primaryIcon="retry"
          secondaryHref="/"
          secondaryLabel="Go home"
          infoLinkLabel="What happened?"
          showHeader={false}
          showFooter={false}
          modal={{
            headerTitle: "What happened?",
            eyebrow: "Temporary snag",
            title: "What happened?",
            intro:
              "GoodTurn hit an unexpected snag while loading the app shell. Your account, requests, and campus karma are untouched.",
            digest: error.digest,
            sections: [
              {
                heading: "How to recover",
                bullets: [
                  "Tap Try again to reload GoodTurn cleanly.",
                  "Check your internet connection if the snag repeats.",
                  "Share the Reference ID above with support if you keep getting stuck.",
                ],
              },
            ],
          }}
        />
      </body>
    </html>
  );
}
