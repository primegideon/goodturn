import { TrustDocLayout } from "@/components/TrustDocLayout";

const SECTIONS = [
  { id: "commitment", label: "1. Our Security Commitment" },
  { id: "campus-access", label: "2. Campus Access & Verification" },
  { id: "data-protection", label: "3. Encryption & Infrastructure" },
  { id: "handoff-safety", label: "4. Meetup & PIN Safeguards" },
  { id: "reporting", label: "5. Safety Controls & Disclosure" },
];

const HIGHLIGHTS = [
  {
    label: "Encrypted end-to-end in transit",
    detail: "All traffic and authentication flows are served over modern HTTPS.",
  },
  {
    label: "Protected meetup & PIN flows",
    detail: "Meetup notes stay private until claimed, and PIN guessing is rate-limited.",
  },
];

export default function SecurityPage() {
  return (
    <TrustDocLayout
      title="Security"
      summary="How GoodTurn protects your account, keeps campus communities isolated, and secures every in-person handoff."
      updated="December 16, 2026"
      sections={SECTIONS}
      highlights={HIGHLIGHTS}
    >
      <section id="commitment" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          1. Our Security Commitment
        </h2>
        <p>
          Coordinating favors with peers on campus requires confidence that your
          personal details stay inside your school and are only shared when
          necessary. GoodTurn applies strict access boundaries at every layer
          of the platform—never relying solely on hidden buttons or client-side
          checks.
        </p>
      </section>

      <section id="campus-access" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          2. Campus Verification &amp; Isolation
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 text-stone-600 dark:text-zinc-400">
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Verified email confirmation:
            </strong>{" "}
            Every account must confirm ownership of its email address before
            joining a campus or viewing any requests.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Strict school separation:
            </strong>{" "}
            Campus assignment is determined automatically from your verified
            institutional domain. Members of one school cannot view, search, or
            claim requests from another school.
          </li>
        </ul>
      </section>

      <section id="data-protection" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          3. Encryption &amp; Cloud Infrastructure
        </h2>
        <p>
          GoodTurn runs on managed cloud infrastructure with industry-standard
          data protection:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-stone-600 dark:text-zinc-400">
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Encryption in transit:
            </strong>{" "}
            All connections between your device and GoodTurn servers use TLS
            encryption (HTTPS).
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Encryption at rest:
            </strong>{" "}
            Stored account data, requests, and backups are encrypted at rest
            using managed cloud encryption keys.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Password protection:
            </strong>{" "}
            Account passwords are never stored in plain text and are protected
            with modern cryptographic hashing.
          </li>
        </ul>
      </section>

      <section id="handoff-safety" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          4. Meetup &amp; Safety PIN Safeguards
        </h2>
        <p>
          GoodTurn separates sensitive handoff information from public campus
          listings so your privacy is protected throughout every step:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-stone-600 dark:text-zinc-400">
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Claim-gated meetup notes:
            </strong>{" "}
            Meetup instructions are never included in open campus feeds. Only
            the student who actively claims your request can view them while the
            handoff is underway.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Server-verified Safety PINs:
            </strong>{" "}
            Your 4-digit Safety PIN is visible only to you and is never exposed
            to the helper&apos;s device. Verification attempts are rate-limited
            with escalating cooldowns to block guessing.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Automatic timeout &amp; PIN rotation:
            </strong>{" "}
            If a claimed request is released or goes unconfirmed for 4 hours, it
            automatically returns to the open feed with a brand-new Safety PIN.
          </li>
        </ul>
      </section>

      <section id="reporting" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          5. Safety Controls &amp; Vulnerability Reporting
        </h2>
        <p>
          Every request includes an immediate reporting action so community
          members can flag suspicious or inappropriate behavior. You can also
          release a claim or cancel a request at any time before completion.
        </p>
        <p>
          If you discover a security vulnerability or bug, please report it
          responsibly to{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            security@goodturn.app
          </span>{" "}
          with steps to reproduce so we can investigate promptly.
        </p>
      </section>
    </TrustDocLayout>
  );
}
