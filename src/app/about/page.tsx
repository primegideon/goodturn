import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TrustDocLayout } from "@/components/TrustDocLayout";

const SECTIONS = [
  { id: "mission", label: "1. Why GoodTurn Exists" },
  { id: "how-it-works", label: "2. How It Works" },
  { id: "one-account", label: "3. Built for Both Sides" },
  { id: "safety", label: "4. Trust by Design" },
  { id: "contact", label: "5. Get in Touch" },
];

const HIGHLIGHTS = [
  {
    label: "One campus account",
    detail: "Ask for help when you need a hand, and claim requests when you can help out.",
  },
  {
    label: "Confirmed in person",
    detail: "Every completed favor is verified face-to-face with a 4-digit Safety PIN.",
  },
];

export default function AboutPage() {
  return (
    <TrustDocLayout
      title="About GoodTurn"
      summary="Turning noisy campus group chats into reliable, neighborly peer help—confirmed in person."
      updated="December 17, 2026"
      sections={SECTIONS}
      highlights={HIGHLIGHTS}
    >
      <section id="mission" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          1. Why GoodTurn Exists
        </h2>
        <p>
          Every day on a university campus, students need small, practical favors:
          borrowing a charger before an exam, getting a package carried from the
          mailroom, picking up groceries on a rainy afternoon, or finding someone
          to walk back from the library with at night.
        </p>
        <p>
          Most of those requests end up buried in crowded hall or department
          group chats within minutes. Nobody knows whether someone already
          stepped in, meetup details are posted publicly to hundreds of strangers,
          and there is no clear closure when the favor is done. GoodTurn gives
          every campus a dedicated, calm place for peers to help one another.
        </p>
      </section>

      <section id="how-it-works" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          2. How It Works
        </h2>
        <ol className="list-decimal pl-5 space-y-2 text-stone-600 dark:text-zinc-400">
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Join your school:
            </strong>{" "}
            Sign up with your university email address. Once verified, you are
            matched automatically to your campus community.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Post or claim a request:
            </strong>{" "}
            Describe what you need, add a short rough location (such as
            &ldquo;Near Main Library&rdquo;), and include a private meetup note.
            Only the classmate who claims your request can view your meetup
            instructions.
          </li>
          <li>
            <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
              Confirm with a 4-digit Safety PIN:
            </strong>{" "}
            When you meet in person, share your unique 4-digit PIN with your
            helper to mark the handoff complete.
          </li>
        </ol>
      </section>

      <section id="one-account" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          3. Built for Both Sides of Campus Life
        </h2>
        <p>
          Campus mutual aid works best when everyone participates on equal
          footing. With GoodTurn, a single verified student account lets you post
          a request in seconds and browse open requests across your campus
          whenever you have spare time to help a peer.
        </p>
      </section>

      <section id="safety" className="scroll-mt-24 space-y-2.5">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          4. Trust by Design
        </h2>
        <p>
          GoodTurn keeps each campus community separate, holds private meetup
          notes back until a request is actively claimed, automatically releases
          uncompleted claims after 4 hours, and gives every member a way to
          report inappropriate behavior.
        </p>
      </section>

      <section id="contact" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-zinc-900 dark:text-zinc-50">
          5. Get in Touch
        </h2>
        <p>
          Questions about bringing GoodTurn to your school, or feedback on the
          experience? Reach our team at{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            support@goodturn.app
          </span>
          .
        </p>
        <div className="pt-2">
          <Link
            href="/auth?mode=signup"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-[0.97] dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <span>Join Your Campus</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </TrustDocLayout>
  );
}
