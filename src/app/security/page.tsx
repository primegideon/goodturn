import { TrustDocLayout } from "@/components/TrustDocLayout";

export default function SecurityPage() {
  return (
    <TrustDocLayout
      title="Security & Safety Architecture"
      updated="December 16, 2026"
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          1. Database-Enforced Campus Isolation
        </h2>
        <p>
          GoodTurn enforces school boundaries using PostgreSQL Row-Level
          Security (RLS) on AWS Amplify Gen 3, not merely frontend filters. Every
          read and write query is checked against the signed-in user&apos;s
          verified campus at the database layer.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          2. Secret Separation for Meetup Notes &amp; Safety PINs
        </h2>
        <p>
          Sensitive fields never travel inside open feed payloads. Meetup notes
          reside in{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-zinc-800">
            request_handoff_details
          </code>{" "}
          (accessible only while a request is actively claimed by that helper),
          and 4-digit Safety PINs reside in{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-zinc-800">
            request_pins
          </code>{" "}
          with requester-only read policies.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          3. PIN Verification Lockouts &amp; Rotation
        </h2>
        <p>
          Helper PIN guesses are checked atomically by a server-side database
          function (
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-zinc-800">
            verify_handoff_pin
          </code>
          ). Repeated incorrect guesses trigger escalating lockouts (5 minutes
          after 5 misses, 30 minutes after 10, and full claim lock after 15).
          Whenever a request is released or times out after 4 hours, GoodTurn
          generates a fresh 4-digit PIN and clears prior attempt counters.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-zinc-900">
          4. Reporting Unsafe Behavior
        </h2>
        <p>
          Any campus member can report a request from its detail view. Reports
          are persisted in the database for operator review and moderation.
        </p>
      </section>
    </TrustDocLayout>
  );
}
