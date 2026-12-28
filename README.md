# GoodTurn

A campus favor-sharing web app built with Next.js 16, React 19, Tailwind CSS 4, and AWS Amplify Gen 3. Students post quick favors with a rough public landmark, classmates claim them to unlock the private meetup note, and a 4-digit Safety PIN confirms the handoff in person.

## Features

- **Campus-scoped feeds** with verified university domain resolution (including disambiguation for shared acronyms like UCC, UG, TTU, UCL, CMU, and UU) plus a **Demo Campus** sandbox for personal email addresses.
- **Safety PIN handoffs**: claiming unlocks the private meetup note for 4 hours; requesters keep a 4-digit PIN until meeting in person; 5 wrong guesses trigger a cooldown.
- **Fair-use request limits**: up to 5 requests per rolling 24 hours per user, with automatic 7-day expiry for unclaimed open requests.
- **Temporary handoff chat**: server-backed text chat (replies & edits while active, read-only once completed) when connected to the Amplify backend, plus local preview mode with voice notes when running without backend env vars.
- **Safety & privacy**: row-level database security policies, same-school isolation, request reporting with duplicate prevention, account deletion that reopens claimed requests with rotated PINs, and optional Cloudflare Turnstile verification.

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling**: Tailwind CSS 4, Motion, Radix UI primitives, Lucide icons, Sonner toasts
- **Backend**: AWS Amplify Gen 3 (`@aws-amplifygen3/backend-client-js`) + PostgreSQL migrations in `/migrations`

## Local Setup

1. Install dependencies:

   ```bash
   bun install
   ```

2. Copy `.env.example` to `.env.local` and fill in your environment variables if connecting to a live Amplify backend:

   ```bash
   cp .env.example .env.local
   ```

   Variables:
   - `AMPLIFY_BACKEND_URL` — Amplify backend base URL
   - `AMPLIFY_BACKEND_PUBLISHABLE_KEY` — Amplify publishable client key
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — Google Sign-In OAuth credentials
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` — Optional Cloudflare Turnstile CAPTCHA keys

   Without `AMPLIFY_BACKEND_URL` / `AMPLIFY_BACKEND_PUBLISHABLE_KEY`, GoodTurn runs cleanly in local preview mode using `localStorage`.

3. Start the dev server:

   ```bash
   bun run dev
   ```

## Database Migrations

SQL migrations live in `/migrations` and should be applied in timestamp order to your Amplify Postgres database:

1. `20261215193000_init_goodturn_schema.sql`
2. `20261216142000_enforce_verified_domain_school.sql`
3. `20261217220000_global_schools_drop_areas.sql`
4. `20261219173000_seven_day_open_expiry.sql`
5. `20261221180000_five_daily_requests_limit.sql`
6. `20261221200000_account_deletion_and_public_profiles.sql`
7. `20261222120000_batch_a_security_and_rpcs.sql`
8. `20261222150000_live_chat_messages.sql`

## Verification

```bash
bun test src/lib/   # Unit tests
bun run lint        # ESLint
bun run build       # Production Next.js build & TypeScript check
```

## License

MIT — see [LICENSE](./LICENSE).
