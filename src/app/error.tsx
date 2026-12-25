"use client";

import { ErrorPageScene } from "@/components/ErrorPageScene";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <ErrorPageScene
      variant="500"
      heading="Our servers hit 1%."
      subtitle="We’re hunting down a charger right now. Give it a sec."
      primaryLabel="Try reloading"
      onPrimaryAction={reset}
      primaryIcon="retry"
      footerPrompt="Still stuck?"
      footerLinkLabel="Check back home"
      footerLinkHref="/"
      digest={error.digest}
    />
  );
}
