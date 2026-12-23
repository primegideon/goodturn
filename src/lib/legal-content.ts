export type LegalDocKey = "terms" | "privacy";

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDocument {
  key: LegalDocKey;
  title: string;
  headerTitle: string;
  href: string;
  intro: string;
  sections: LegalSection[];
}

export const LEGAL_DOCUMENTS: Record<LegalDocKey, LegalDocument> = {
  terms: {
    key: "terms",
    title: "Terms and Conditions",
    headerTitle: "Terms and Conditions",
    href: "/terms",
    intro:
      "GoodTurn connects students on the same campus for quick, everyday favors. By creating an account or using GoodTurn, you agree to play by these straightforward rules.",
    sections: [
      {
        id: "eligibility",
        heading: "1. Who can use GoodTurn",
        paragraphs: [
          "You need to be at least 16 years old to use GoodTurn (including dual-enrollment and early-entry college students). If you are 16 or 17, make sure you have a parent or guardian's permission where required by local law.",
          "Sign up with a recognized university email to join your school's private Campus Feed and show a verified badge. Personal email addresses (like Gmail) go into Demo Campus instead and cannot see private school feeds.",
          "Keep one account for yourself, use accurate details, and keep your password safe.",
        ],
      },
      {
        id: "favors",
        heading: "2. How favors & Safety PINs work",
        paragraphs: [
          "GoodTurn is strictly a coordination tool between classmates—we don't run deliveries, handle money, or supervise meetups. If you lend an item or agree to spot a friend for coffee or supplies, that arrangement is strictly between the two of you.",
        ],
        bullets: [
          "You can post up to 5 requests in a 24-hour window, and unclaimed open requests expire after 7 days.",
          "Public feeds show only a general campus area. Your private meetup note and temporary chat unlock only for the single classmate who claims your favor.",
          "Claims hold for 4 hours before automatically releasing back to open if unconfirmed.",
          "Share your 4-digit Safety PIN only in person when the handoff actually happens. Entering the PIN completes the favor and locks the chat to read-only.",
        ],
      },
      {
        id: "conduct",
        heading: "3. Be safe & don't abuse it",
        paragraphs: [
          "Meet in busy, well-lit campus spots whenever possible. GoodTurn doesn't run background checks or verify items, and it is not an emergency service—if you ever feel unsafe, leave right away and contact campus security or local emergency services.",
        ],
        bullets: [
          "No illegal items, weapons, alcohol for minors, prescription sharing, or controlled substances.",
          "No academic dishonesty, like taking exams or completing graded work for someone else.",
          "No harassment, spam, impersonation, misleading meetup info, or trying to bypass Safety PIN limits or school isolation.",
        ],
      },
      {
        id: "content",
        heading: "4. Your content, reports & ours",
        paragraphs: [
          "You own the requests and messages you write; you just give GoodTurn permission to display them to your campus feed and active handoff partner so the app works. Don't put sensitive information like passwords, bank details, or home addresses in posts or chat.",
          "Anyone can report a request from its detail page. We may remove posts, release claims, or suspend accounts that break these rules or put classmates at risk. GoodTurn's name, design, and software belong to us.",
        ],
      },
      {
        id: "liability",
        heading: "5. Service reality & liability",
        paragraphs: [
          'GoodTurn is an early-stage product provided "as is." We do our best to keep it safe and reliable, but we can\'t guarantee a favor will be claimed, a borrowed item returned unharmed, or that the app will stay online without interruption.',
          "To the fullest extent allowed by law, GoodTurn isn't liable for lost or damaged items, indirect losses, or anything that happens during an in-person meetup.",
        ],
      },
      {
        id: "leaving",
        heading: "6. Leaving & questions",
        paragraphs: [
          "You can permanently delete your account anytime from Profile settings. If we change these Terms down the road, continuing to use GoodTurn means you accept the update. Reach us anytime at support@goodturn.app.",
        ],
      },
    ],
  },
  privacy: {
    key: "privacy",
    title: "Privacy Policy",
    headerTitle: "Privacy Policy",
    href: "/privacy",
    intro:
      "We keep GoodTurn minimal: we collect only what we need to verify your campus, keep meetup details private, and run safe handoffs. We never sell your data, and we don't run ads or third-party trackers.",
    sections: [
      {
        id: "collect",
        heading: "1. What we collect",
        bullets: [
          "Account details: your display name, email address, login method (email/password or Google Sign-In), verification status, and the school matched to your email domain.",
          "Favors & handoffs: request titles, descriptions, urgency tags, general public area, private meetup notes, claim/completion timestamps, and Safety PIN verification records (plus temporary wrong-PIN lockout counters).",
          "Handoff chat: text messages, quoted replies, and pre-completion edits sent during an active claimed favor.",
          "Safety reports: reasons submitted if you flag a request for review.",
        ],
      },
      {
        id: "use",
        heading: "2. How we use it",
        bullets: [
          "To sign you in, verify your university domain, and keep each school's Campus Feed separate.",
          "To hide your exact meetup note from the public feed and unlock it—along with temporary chat—only for the classmate who claims your request.",
          "To enforce fair-use limits (5 requests/day, 4-hour claim holds, PIN cooldowns) and review safety reports.",
          "To send essential account emails like verification links.",
        ],
      },
      {
        id: "visibility",
        heading: "3. Who can see what",
        bullets: [
          "Campus feed: classmates at your school see your display name, request text, urgency, and general campus spot.",
          "Classmate profile cards: show only your display name, school, verified badge, total completed favors/helps, and earned campus badges—never your email address, full request history, private meetup notes, or Safety PINs.",
          "Active handoff partner: only the student who claims your request can read your private meetup note and message you in handoff chat.",
          "Safety PIN: visible only to you as the requester until you share it in person.",
          "Infrastructure & Google Sign-In: we run GoodTurn on cloud hosting, auth, and database infrastructure (AWS Amplify and PostgreSQL) and Google Sign-In if you pick it—never ad networks or data brokers. Google Sign-In shares only your basic identity info (name, email, verified status), never your Drive, Gmail, Calendar, or Contacts.",
        ],
      },
      {
        id: "browser",
        heading: "4. Browser storage",
        paragraphs: [
          "We use essential session tokens to keep you logged in, plus lightweight browser storage for preferences like light/dark theme, onboarding progress, daily visit streaks, and your optional on-device profile handle and bio. We do not use advertising or cross-site tracking cookies.",
        ],
      },
      {
        id: "security",
        heading: "5. How we protect & keep data",
        paragraphs: [
          "Traffic runs over HTTPS, passwords are protected by our authentication backend, and database access rules separate schools and restrict private meetup notes and handoff chats strictly to the active participants. Handoff text chats are protected by server access rules rather than end-to-end encryption.",
          "Open unclaimed requests expire after 7 days, unconfirmed claims release after 4 hours, and completed chats lock to read-only.",
        ],
      },
      {
        id: "control",
        heading: "6. Deleting your account & age rule",
        paragraphs: [
          "GoodTurn is strictly for users 16 and older; if we learn someone under 16 signed up, we delete the account.",
          "You can permanently delete your account anytime straight from Profile settings—removing your profile, login record, and associated personal data—or email support@goodturn.app with any privacy or deletion question.",
        ],
      },
    ],
  },
};
