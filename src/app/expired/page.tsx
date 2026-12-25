import { ErrorPageScene } from "@/components/ErrorPageScene";

export default function ExpiredLinkPage() {
  return (
    <ErrorPageScene
      variant="410"
      heading="That verification link timed out."
      subtitle="Good turns move fast—grab a fresh link to get in."
      primaryLabel="Resend email link"
      primaryHref="/auth?verify=pending"
      primaryIcon="arrow"
      footerPrompt="Need help?"
      footerLinkLabel="Back to sign in"
      footerLinkHref="/auth"
    />
  );
}
