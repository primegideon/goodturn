import { TrustDocLayout } from "@/components/TrustDocLayout";

export default function TermsPage() {
  return (
    <TrustDocLayout title="Terms of Use" updated="December 16, 2026">
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          1. Purpose of GoodTurn
        </h2>
        <p>
          GoodTurn is a campus peer-help platform designed for everyday, lawful
          student assistance—such as borrowing study items, picking up parcels,
          carrying groceries, or walking across campus together.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          2. Account &amp; Campus Eligibility
        </h2>
        <p>
          Access to a registered university community requires confirming a valid
          institutional email address. Non-institutional email addresses are
          routed to the Demo Campus sandbox for evaluation and testing. You are
          responsible for activity under your verified account.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          3. Honest Requests &amp; Handoffs
        </h2>
        <p>
          Do not post spam, commercial solicitations, prohibited items, or
          misleading requests. Each student may have at most three active open
          requests at a time. Claimed requests expire back to the open feed
          after 4 hours if no Safety PIN handoff is completed.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          4. In-Person Safety
        </h2>
        <p>
          GoodTurn facilitates introductions between verified classmates, but all
          in-person meetups remain your responsibility. Always choose well-lit,
          public campus spots (such as hall porter&apos;s lodges or library
          entrances), and never share your 4-digit Safety PIN until the handoff
          takes place in person.
        </p>
      </section>
    </TrustDocLayout>
  );
}
