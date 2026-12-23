"use client";

import { GhostErrorScene } from "@/components/GhostErrorScene";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <GhostErrorScene
      leftGlyph="O"
      rightGlyph="PS"
      heading="Boo! Something broke!"
      subtitle="Whoops! This view hit a little snag — your account and saved requests are safe."
      primaryLabel="Try again"
      onPrimaryAction={reset}
      primaryIcon="retry"
      secondaryHref="/feed"
      secondaryLabel="Find shelter"
      infoLinkLabel="What happened?"
      showFooter={false}
      modal={{
        headerTitle: "What happened?",
        eyebrow: "Temporary snag",
        title: "What happened?",
        intro:
          "Something unexpected interrupted this page while it was loading or updating. No private details were exposed, and your data wasn’t lost.",
        digest: error.digest,
        sections: [
          {
            heading: "What usually causes this?",
            bullets: [
              "A quick network hiccup or lost connection while talking to the server.",
              "A stale browser tab after a fresh update to GoodTurn.",
              "A temporary glitch on our end that clears up on retry.",
            ],
          },
          {
            heading: "What should I try next?",
            paragraphs: [
              "Tap Try again to reload just this view. If it keeps popping up, head back to the feed or refresh the page in a few seconds.",
            ],
          },
        ],
      }}
    />
  );
}
