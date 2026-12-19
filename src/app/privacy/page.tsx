import { TrustDocLayout } from "@/components/TrustDocLayout";

const SECTIONS = [
  { id: "overview", label: "1. Overview" },
  { id: "collect", label: "2. Information We Collect" },
  { id: "use", label: "3. How We Use Information" },
  { id: "sharing", label: "4. Visibility & Sharing" },
  { id: "cookies", label: "5. Cookies & Sessions" },
  { id: "retention", label: "6. Data Retention" },
  { id: "rights", label: "7. Your Privacy Rights" },
  { id: "children", label: "8. Children's Privacy" },
  { id: "updates", label: "9. Policy Updates & Contact" },
];

const HIGHLIGHTS = [
  {
    label: "Minimal personal data",
    detail: "No government IDs, ID card photos, or background GPS tracking.",
  },
  {
    label: "Private meetup details",
    detail: "Meetup notes stay hidden until a classmate actively claims your request.",
  },
];

export default function PrivacyPage() {
  return (
    <TrustDocLayout
      title="Privacy Policy"
      summary="This Privacy Policy explains how GoodTurn collects, uses, shares, and protects your information when you use our campus peer-help platform."
      updated="December 17, 2026"
      sections={SECTIONS}
      highlights={HIGHLIGHTS}
    >
      <section id="overview" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          1. Overview
        </h2>
        <p>
          GoodTurn is designed around data minimization. We collect only the
          information needed to verify your campus membership, display your
          requests to peers in your school, and let you confirm in-person
          handoffs safely. We never sell your personal information to third
          parties or advertisers.
        </p>
      </section>

      <section id="collect" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          2. Information We Collect
        </h2>
        <p>We collect information in two ways:</p>
        <ul className="list-disc pl-5 space-y-1.5 text-stone-600 dark:text-zinc-400">
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Information you provide:
            </strong>{" "}
            Your email address, password (stored securely via cryptographic
            hashing), display name, help requests (including the rough campus
            location you type), private meetup instructions, and any safety
            reports you submit.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Technical and operational data:
            </strong>{" "}
            Basic request logs, timestamps, browser session metadata, and
            security telemetry needed to keep accounts authenticated and prevent
            abuse.
          </li>
        </ul>
        <p>
          GoodTurn does not collect continuous GPS location, contacts lists,
          payment card numbers, or physical student ID card photos.
        </p>
      </section>

      <section id="use" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          3. How We Use Information
        </h2>
        <p>We use your information strictly to:</p>
        <ul className="list-disc pl-5 space-y-1.5 text-stone-600 dark:text-zinc-400">
          <li>
            Authenticate your account and send email verification or password
            reset messages.
          </li>
          <li>
            Match your verified email domain to the appropriate campus
            community.
          </li>
          <li>
            Display open requests, claim status updates, and handoff activity
            within your campus.
          </li>
          <li>
            Verify 4-digit Safety PIN handoffs, enforce request limits, and
            review reported safety concerns.
          </li>
        </ul>
      </section>

      <section id="sharing" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          4. Visibility &amp; Sharing of Information
        </h2>
        <p>
          We carefully limit who can see each piece of information inside
          GoodTurn:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-stone-600 dark:text-zinc-400">
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Same-campus members:
            </strong>{" "}
            Your display name and open requests (including their rough campus
            location) are visible only to verified members of your same school.
            People outside your campus and signed-out visitors cannot browse
            your feed.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Private meetup instructions:
            </strong>{" "}
            Any meetup spot or contact note you attach to a request is hidden
            from the campus feed and shown only to you and the classmate who
            actively claims your request. Access ends once the handoff is
            completed, released, or cancelled.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Service providers &amp; legal compliance:
            </strong>{" "}
            We rely on trusted cloud infrastructure providers to host the
            platform and deliver authentication emails. We may also disclose
            information if required by applicable law or to protect user
            safety.
          </li>
        </ul>
      </section>

      <section id="cookies" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          5. Cookies &amp; Session Storage
        </h2>
        <p>
          GoodTurn uses strictly necessary session cookies and browser storage
          to keep you signed in and protect requests against unauthorized
          access. We do not use third-party advertising trackers or cross-site
          marketing cookies.
        </p>
      </section>

      <section id="retention" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          6. Data Retention
        </h2>
        <p>
          We retain your profile and activity records for as long as your
          account remains active. Open requests expire automatically after 7
          days. If your account is deleted, associated profile, request,
          meetup note, and PIN records are removed in accordance with our
          retention schedule.
        </p>
      </section>

      <section id="rights" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          7. Your Privacy Rights &amp; Choices
        </h2>
        <p>
          Depending on your location, you have the right to access, correct, or
          delete your personal information. You can update your display name
          directly within the app, cancel active requests at any time, or
          request full account deletion by contacting us.
        </p>
      </section>

      <section id="children" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          8. Children&apos;s Privacy
        </h2>
        <p>
          GoodTurn is intended for university and adult learners and is not
          directed to children under 13 (or the applicable minimum age in your
          jurisdiction). We do not knowingly collect personal information from
          children.
        </p>
      </section>

      <section id="updates" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          9. Policy Updates &amp; Contact
        </h2>
        <p>
          We may update this Privacy Policy periodically and will post the
          updated effective date on this page. If you have questions or privacy
          requests, contact{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            privacy@goodturn.app
          </span>
          .
        </p>
      </section>
    </TrustDocLayout>
  );
}
