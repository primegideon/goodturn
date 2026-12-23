import { GhostErrorScene } from "@/components/GhostErrorScene";

export default function NotFound() {
  return (
    <GhostErrorScene
      leftGlyph="4"
      rightGlyph="4"
      heading="Boo! Page missing!"
      subtitle="Whoops! This page must be a ghost — it’s not here on the campus loop."
      primaryLabel="Find shelter"
      primaryHref="/feed"
      infoLinkLabel="What does 404 mean?"
      modal={{
        headerTitle: "What does 404 mean?",
        eyebrow: "Status 404 · Not Found",
        title: "What does 404 mean?",
        intro:
          "A 404 error simply means GoodTurn heard your request loud and clear, checked the campus loop, and couldn’t find anything living at that exact web address.",
        sections: [
          {
            heading: "Why does it happen?",
            bullets: [
              "There’s a small typo in the link or address bar.",
              "A campus request expired after 7 days, was cancelled, or was removed.",
              "A shared link points to an older page that has moved.",
            ],
          },
          {
            heading: "How do I get back on track?",
            paragraphs: [
              "Hit Find shelter to head straight back to your campus feed, or double-check the URL you followed. If you were looking for a classmate’s request, it may already be completed or closed.",
            ],
          },
          {
            heading: "Is my account okay?",
            paragraphs: [
              "Yes — a 404 never changes your account, karma streak, badges, or active handoffs. You just wandered down a quiet hallway.",
            ],
          },
        ],
      }}
    />
  );
}
