import { TrustDocLayout } from "@/components/TrustDocLayout";

const SECTIONS = [
  { id: "acceptance", label: "1. Acceptance of Terms" },
  { id: "eligibility", label: "2. Eligibility & Accounts" },
  { id: "acceptable-use", label: "3. Acceptable Use" },
  { id: "requests", label: "4. Requests & Handoffs" },
  { id: "safety", label: "5. In-Person Interactions" },
  { id: "termination", label: "6. Suspension & Termination" },
  { id: "ip", label: "7. Intellectual Property" },
  { id: "disclaimers", label: "8. Disclaimers & Liability" },
  { id: "changes", label: "9. Changes & Contact" },
];

const HIGHLIGHTS = [
  {
    label: "Verified campus access",
    detail: "Accounts must belong to eligible individuals using accurate registration details.",
  },
  {
    label: "Voluntary peer help",
    detail: "GoodTurn is a coordination tool and does not guarantee fulfillment.",
  },
];

export default function TermsPage() {
  return (
    <TrustDocLayout
      title="Terms of Use"
      summary="These Terms of Use govern your access to and use of GoodTurn. Please read them carefully before creating an account."
      updated="December 16, 2026"
      sections={SECTIONS}
      highlights={HIGHLIGHTS}
    >
      <section id="acceptance" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          1. Acceptance of Terms
        </h2>
        <p>
          By creating an account, browsing, or otherwise using GoodTurn, you
          agree to be bound by these Terms of Use and our Privacy Policy. If you
          do not agree to these terms, you may not access or use the service.
          You must be at least 18 years old, or the age of majority in your
          jurisdiction, to use GoodTurn.
        </p>
      </section>

      <section id="eligibility" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          2. Eligibility &amp; Accounts
        </h2>
        <p>
          Access to a university or school community on GoodTurn requires
          verifying an authorized institutional email address. Email addresses
          that are not associated with a registered school may be routed to a
          shared preview campus for evaluation.
        </p>
        <p>
          You agree to provide accurate account information, keep your login
          credentials confidential, and notify us promptly if you suspect any
          unauthorized activity on your account. You may not share, sell, or
          transfer your account to another person.
        </p>
      </section>

      <section id="acceptable-use" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          3. Acceptable Use &amp; Community Conduct
        </h2>
        <p>
          GoodTurn is built for respectful, lawful peer assistance within campus
          communities. You agree not to:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-stone-600 dark:text-zinc-400">
          <li>
            Post false, misleading, harassing, threatening, or discriminatory
            content.
          </li>
          <li>
            Use GoodTurn for commercial advertising, paid brokering, spam, or
            requesting illegal or dangerous goods and activities.
          </li>
          <li>
            Attempt to bypass campus verification, scrape user data, probe for
            vulnerabilities, or disrupt the availability of the platform.
          </li>
          <li>
            Impersonate another student, staff member, or campus organization.
          </li>
        </ul>
      </section>

      <section id="requests" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          4. Requests, Limits &amp; Handoffs
        </h2>
        <p>
          To keep campus feeds reliable and prevent abuse, GoodTurn limits each
          account to three active open requests at a time. Open requests expire
          automatically after 7 days if unclaimed. Claimed requests that are
          not confirmed with the requester&apos;s 4-digit Safety PIN within 4
          hours automatically return to the open feed so another classmate can
          assist.
        </p>
      </section>

      <section id="safety" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          5. In-Person Interactions
        </h2>
        <p>
          GoodTurn provides tools to help classmates coordinate favors, but
          GoodTurn does not supervise, screen in person, or guarantee any user
          or meetup. You are solely responsible for your interactions and
          personal safety. We strongly encourage meeting in busy, well-lit
          public areas on campus (such as residence hall desks, libraries, or
          student centers) and keeping your 4-digit Safety PIN private until you
          meet face-to-face.
        </p>
      </section>

      <section id="termination" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          6. Content Moderation &amp; Termination
        </h2>
        <p>
          Members can report requests that violate these terms. We reserve the
          right to remove content, restrict features, or suspend and terminate
          accounts that violate these Terms of Use or pose a safety risk to a
          campus community, with or without prior notice.
        </p>
      </section>

      <section id="ip" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          7. Intellectual Property
        </h2>
        <p>
          GoodTurn and its design, branding, software, and visual assets are the
          property of GoodTurn and are protected by applicable intellectual
          property laws. You retain ownership of the text and requests you post,
          and grant GoodTurn a limited license to display and process that
          content solely to operate the service for your campus.
        </p>
      </section>

      <section id="disclaimers" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          8. Disclaimers &amp; Limitation of Liability
        </h2>
        <p>
          GoodTurn is provided on an &ldquo;as is&rdquo; and &ldquo;as
          available&rdquo; basis without warranties of any kind, whether express
          or implied, including merchantability, fitness for a particular
          purpose, or uninterrupted availability. To the fullest extent permitted
          by law, GoodTurn will not be liable for any indirect, incidental,
          special, or consequential damages, or any loss arising out of user
          conduct or in-person meetups.
        </p>
      </section>

      <section id="changes" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          9. Changes to Terms &amp; Contact
        </h2>
        <p>
          We may update these Terms of Use from time to time. When we make
          material updates, we will revise the effective date at the top of this
          page. Continued use of GoodTurn after updates constitutes acceptance
          of the revised terms. Questions regarding these terms may be sent to{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">legal@goodturn.app</span>.
        </p>
      </section>
    </TrustDocLayout>
  );
}
