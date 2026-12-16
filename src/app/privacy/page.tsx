import { TrustDocLayout } from "@/components/TrustDocLayout";

export default function PrivacyPage() {
  return (
    <TrustDocLayout title="Privacy Policy" updated="December 16, 2026">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          1. Information We Collect
        </h2>
        <p>
          GoodTurn collects only the minimum details needed for campus peer
          coordination: your verified email address, display name, assigned
          campus and primary Area (hall, hostel, or off-campus zone), and the
          help requests or safety reports you submit. We do not collect or store
          student ID card photos or government identity documents.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          2. Who Can See Your Information
        </h2>
        <p>
          Your profile name, primary Area, and open requests are visible only to
          authenticated users inside your same school. Students from other
          schools and signed-out visitors cannot query your campus feed.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          3. Private Meetup Notes
        </h2>
        <p>
          Any meetup location or contact note attached to a request is stored in
          a separate protected table. It is hidden from the public campus feed
          and becomes readable only to you and the single student who claims
          your request while the claim remains active.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          4. 4-Digit Safety PIN Confidentiality
        </h2>
        <p>
          Each request&apos;s 4-digit Safety PIN is stored separately and can
          only be read by the requester. Helpers cannot read or query the PIN
          through the API; they submit their guess to a server-side verification
          function.
        </p>
      </section>
    </TrustDocLayout>
  );
}
