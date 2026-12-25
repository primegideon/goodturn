import { ErrorPageScene } from "@/components/ErrorPageScene";

export default function NotFound() {
  return (
    <ErrorPageScene
      variant="404"
      heading="This loop doesn’t exist."
      subtitle="Either the link expired or someone typed with their elbows."
      primaryLabel="Back to live feed"
      primaryHref="/feed"
      primaryIcon="arrow"
      footerPrompt="Need help?"
      footerLinkLabel="Report a broken loop"
      footerLinkHref="mailto:support@goodturncampus.me?subject=Broken%20link%20on%20GoodTurn"
    />
  );
}
