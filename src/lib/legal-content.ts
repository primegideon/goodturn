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
      "GoodTurn is a campus coordination service for verified university students to request and complete everyday favors. By creating an account or using GoodTurn, you agree to these terms.",
    sections: [
      {
        id: "eligibility",
        heading: "1. Eligibility and accounts",
        paragraphs: [
          "GoodTurn is intended for university students aged 16 or older, including dual-enrollment and early-entry students. If you are 16 or 17, you must have permission from a parent or legal guardian where required by law.",
          "Students who verify a recognized university email address join their school's private campus feed and receive a verified student badge. Visitors and evaluators who do not use a recognized university email are placed in Demo Campus, a separate preview environment that cannot access private school feeds.",
          "You may maintain one account using accurate information. You are responsible for keeping your password secure and for activity that occurs under your account.",
        ],
      },
      {
        id: "service",
        heading: "2. How requests and handoffs work",
        paragraphs: [
          "GoodTurn provides a platform for students to coordinate favors with one another. GoodTurn does not employ helpers, deliver items, process payments, or supervise in-person meetups. Any agreement to lend, return, or assist with an item is solely between the participating students.",
        ],
        bullets: [
          "You may post up to 5 requests within a 24-hour period. Unclaimed open requests expire automatically after 7 days.",
          "The campus feed displays only a general landmark or area. Exact meetup notes and the handoff chat unlock only for the student who claims the request.",
          "A claim remains reserved for 4 hours. If the handoff is not confirmed within that time, the request returns to open status.",
          "The requester receives a 4-digit Safety PIN and should share it only in person once the handoff is complete. Entering the PIN marks the request completed and sets the chat to read-only.",
        ],
      },
      {
        id: "conduct",
        heading: "3. Safety and prohibited conduct",
        paragraphs: [
          "Whenever possible, arrange handoffs in public, well-lit campus locations during busy hours. GoodTurn does not conduct background checks or verify the condition of borrowed items, and it is not an emergency service. If you ever feel unsafe, leave the area and contact campus security or local emergency services.",
        ],
        bullets: [
          "Do not request or offer illegal items, weapons, alcohol for minors, prescription medication, or controlled substances.",
          "Do not use GoodTurn for academic dishonesty, including exams or graded coursework.",
          "Do not harass, threaten, spam, impersonate others, or post misleading meetup details.",
          "Do not attempt to bypass Safety PIN limits, account restrictions, or school feed separation.",
        ],
      },
      {
        id: "content",
        heading: "4. Content, reporting, and enforcement",
        paragraphs: [
          "You retain ownership of the requests, messages, and voice notes you submit. You grant GoodTurn permission to store and display that content only as needed to operate your campus feed and active handoffs. Do not share passwords, financial details, or sensitive personal records in posts or messages.",
          "Students can report a request from the request drawer in the feed or from its handoff chat thread. We may remove content, release claims, or suspend accounts that violate these terms or pose a safety risk. The GoodTurn name, design, and software remain the property of GoodTurn.",
        ],
      },
      {
        id: "liability",
        heading: "5. Disclaimers and limitation of liability",
        paragraphs: [
          'GoodTurn is provided "as is" and "as available." We cannot guarantee that a request will be claimed, that a borrowed item will be returned undamaged, or that the service will operate without interruption.',
          "To the fullest extent permitted by law, GoodTurn is not liable for lost, stolen, or damaged property, indirect damages, or incidents occurring during in-person meetups.",
        ],
      },
      {
        id: "changes",
        heading: "6. Account deletion and changes",
        paragraphs: [
          "You may permanently delete your account at any time from the account menu in the app. We may update these terms as the service evolves; continuing to use GoodTurn after an update means you accept the revised terms. For questions, contact support@goodturncampus.me.",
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
      "GoodTurn collects only the information required to verify student eligibility, keep campus feeds separate, protect meetup details, and support safe handoffs. We do not sell personal data, display advertisements, or use cross-site tracking.",
    sections: [
      {
        id: "collect",
        heading: "1. Information we collect",
        bullets: [
          "Account information: your display name, email address, sign-in method (email and password or Google Sign-In), email verification status, and the school matched to your email domain.",
          "Request and handoff data: request titles, descriptions, urgency levels, general campus areas, private meetup notes, claim and completion timestamps, Safety PIN verification records, and temporary lockout counts after repeated incorrect PIN attempts.",
          "Messages and voice notes: text messages, quoted replies, edit and deletion timestamps, and short voice notes (up to 60 seconds) sent inside an active handoff chat.",
          "Safety reports: the request referenced and the reason submitted when you flag a request for review.",
        ],
      },
      {
        id: "use",
        heading: "2. How we use information",
        bullets: [
          "To create and secure your account, verify your university email address, and restrict each campus feed to members of that school.",
          "To keep private meetup notes and handoff chats hidden from the feed and visible only to the requester and claiming student.",
          "To apply safety and rate limits, including 5 requests per 24 hours, 4-hour claim holds, message edit and delete windows, and Safety PIN lockouts.",
          "To review safety reports and prevent abuse.",
          "To send essential account and handoff emails, such as email verification links, password reset links (valid for 1 hour), welcome notices, and claim or completion confirmations.",
        ],
      },
      {
        id: "visibility",
        heading: "3. Who can see your information",
        bullets: [
          "Campus feed: verified students at your school can see your display name, request details, urgency level, and general campus area.",
          "Student profile pages: classmates can see your display name, school, verified status, completed request and assist counts, and earned campus badges. Your email address, private meetup notes, Safety PINs, and full request history are not shown.",
          "Active handoff partner: only the student who claims your request can view your private meetup note and exchange messages or voice notes with you.",
          "Safety PIN: visible only to the requester until shared in person at handoff.",
          "Sign-in providers: if you choose Google Sign-In, we receive only your basic identity information (name, email address, and verification status). We never access your Drive, Gmail, Calendar, or Contacts.",
        ],
      },
      {
        id: "storage",
        heading: "4. Browser storage",
        paragraphs: [
          "GoodTurn uses essential session storage to keep you signed in and automatically sign you out after 2 hours of inactivity. We also store lightweight local preferences on your device, including light or dark mode, onboarding tour progress, read states for notifications and chats, and per-account visit streaks. We do not use advertising cookies or third-party tracking scripts.",
        ],
      },
      {
        id: "security",
        heading: "5. Security and retention",
        paragraphs: [
          "All connections use HTTPS encryption, passwords are protected by our authentication service, and server-side access controls isolate school feeds and limit private meetup notes and handoff chats to the participating accounts. Handoff text messages and voice notes are protected in transit and by account access rules, not end-to-end encryption.",
          "Unclaimed open requests expire after 7 days, unconfirmed claims release after 4 hours, messages can be edited while a claim is active and deleted within 15 minutes of sending, and completed chats lock to read-only.",
        ],
      },
      {
        id: "control",
        heading: "6. Your choices and age requirement",
        paragraphs: [
          "GoodTurn is strictly for users aged 16 and older. If we learn that an account belongs to someone under 16, we will remove it.",
          "You can permanently delete your account at any time from the account menu, which removes your profile, sign-in record, and associated personal data. For privacy requests or questions, contact support@goodturncampus.me.",
        ],
      },
    ],
  },
};
