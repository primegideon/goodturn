# GoodTurn Security Checklist

Captured from the user's notes on a Facebook reel. This is a checklist for a
future GoodTurn security-readiness audit, not a claim that these controls have
been verified.

**Audit status:** Not assessed.

## Collection Workflow

Add checklist items shared by the user here as they arrive. Defer evaluating
GoodTurn's implementation until the user says the checklist collection is
complete.

## Areas to Review

### Authentication, Authorization, and Sessions

- [ ] Confirm protected routes and actions enforce authentication and authorization beyond UI checks.
- [ ] Verify record ownership and campus scope for reads and mutations addressed by record ID.
- [ ] Confirm profile and other update operations accept only explicitly allowed fields (no mass assignment).
- [ ] Review session-token storage, cookie flags, expiration, and refresh/revocation behavior.
- [ ] Confirm sessions are invalidated appropriately after password changes and password-reset links are single-use and expire promptly.
- [ ] Review login failure handling for account lockout or throttling without enabling denial-of-service against users.
- [ ] Check authentication and recovery flows for user/account enumeration.
- [ ] Confirm password handling is delegated to the auth provider and app code never stores or logs passwords.
- [ ] Enable multi-factor authentication on owner accounts for hosting, source control, database, domain, and email services where available.

### Secrets, Keys, and Encryption

- [ ] Check client bundles and browser requests for secret API keys, tokens, or privileged database credentials.
- [ ] Confirm browser clients use only publishable/public credentials; privileged keys stay server-side.
- [ ] Check current files and Git history for committed secrets or environment files; rotate exposed credentials.
- [ ] Review encryption in transit and at rest for sensitive data and backups.
- [ ] Confirm errors and logs never expose secrets, credentials, or session tokens.

### Database and Data Access

- [ ] Verify row-level security is enabled on every exposed table and policies enforce least privilege.
- [ ] Review database roles and grants for least privilege; remove default or unused administrative accounts and credentials.
- [ ] Test cross-user and cross-campus isolation, including private fields and RPC authorization.
- [ ] Check queries and database calls for injection risks; use parameterized operations or safe SDK/RPC interfaces.
- [ ] Ensure API responses return only fields needed by the client and do not overexpose personal or internal data.
- [ ] Review sensitive data collection and retention; encrypt or avoid storing data that does not need to be retained.

### Abuse Prevention and Input/Output Safety

- [ ] Review server-enforced rate limits, especially authentication, account recovery, and costly operations.
- [ ] Set request/body size limits and rate-limit password reset and other account-recovery operations.
- [ ] Review CORS allowlists and CSRF protections for state-changing requests and cookie-authenticated flows.
- [ ] Check per-user and global usage caps plus billing alerts for any paid services.
- [ ] Assess bot protection for public signup and submission forms; enforce challenges server-side if needed.
- [ ] Validate input type, format, and length on the server, even when the UI also validates.
- [ ] Check user-generated content for XSS: escape output and sanitize any intentionally supported rich text.
- [ ] If uploads are added, enforce server-side type/size restrictions and store files where they cannot execute.

### Errors and Security Testing

- [ ] Confirm production users receive safe error messages while diagnostic details remain private.
- [ ] Check error boundaries and failure paths for graceful recovery without leaking stack traces or internals.
- [ ] Test authentication, authorization, ownership, campus isolation, validation, and abuse controls directly at API/data boundaries.
- [ ] Assess SAST, DAST, and security-test tooling; run relevant scans and review findings.

### HTTPS and Production Configuration

- [ ] Confirm hosting forces HTTPS and redirects HTTP traffic to HTTPS.
- [ ] Review security headers, including Content-Security-Policy, frame protection, X-Content-Type-Options, and Strict-Transport-Security.
- [ ] Check production configuration for debug mode, publicly served source maps, and exposed `.git` or development files.
- [ ] Review production environment variables, permissions, and deployment settings for least privilege.

### Dependencies and Vulnerabilities

- [ ] Scan direct and transitive dependencies for known vulnerabilities and update safely.
- [ ] Review dependency scanning / SCA coverage and document findings that require manual or breaking-change work.

### Logging, Monitoring, and Recovery

- [ ] Confirm security-relevant errors and suspicious activity are logged without passwords, tokens, or secrets.
- [ ] Identify where logs go, who can access them, and how long they are retained.
- [ ] Configure monitoring and actionable alerts for errors, suspicious activity, and service/resource usage.
- [ ] Confirm automatic database backups are configured and test that a backup can be restored.

### Conditional Scope Checks

- [ ] File uploads: if added, whitelist required file types and validate type and size on the server.
- [ ] Payments: if payment webhooks or client-supplied prices are introduced, verify webhook signatures and calculate prices server-side.
- [ ] AI: if LLM features are introduced, defend against prompt injection, treat outputs as untrusted, and enforce server-side per-user usage caps.
- [ ] Mobile: if native clients are introduced, review bundled keys, secure token storage, deep links, and server-side authorization for sensitive actions.

For each applicable item, record implementation, evidence or test, gaps, and
follow-up action before marking it complete. Mark conditional items N/A only
after confirming the feature is not used.

## Product and Release Testing Notes

These are broader quality and readiness checks, not all security controls.
Record test scope, environment, results, and follow-up work when the project is
audited.

- [ ] Smoke testing: verify the app starts and its critical user journeys work after a build or deployment.
- [ ] Functional testing: verify features and expected behavior, including validation and lifecycle edge cases.
- [ ] Integration testing: verify connected components and services work together, including Amplify Auth and Data API flows.
- [ ] UI/API interaction validation: verify user actions produce the expected API calls and that responses, errors, and displayed state agree.
- [ ] Load testing: evaluate behavior under the expected normal or peak usage level.
- [ ] Stress testing: evaluate behavior beyond expected capacity and observe failure handling and recovery.
- [ ] Security testing: use the security-testing checks above; avoid duplicating results between sections.

## Performance and Reliability Notes

Assess these against measured needs and the hosting platform; they are not
automatic requirements to add infrastructure or caching everywhere.

- [ ] Review database indexes and query plans for important and frequently used queries.
- [ ] Check for N+1 queries, unnecessarily expensive repeated queries, and opportunities to debounce frequent input-driven requests.
- [ ] Assess pagination for potentially large lists and appropriate caching for safe, reusable API responses or expensive queries.
- [ ] Review API payload size and image compression/optimization.
- [ ] Check code splitting, lazy loading, deferred non-critical scripts, minification, and unused dependencies for build and runtime impact.
- [ ] Review avoidable rerenders and whether loading skeletons improve perceived responsiveness on slow operations.
- [ ] Assess CDN, server-side caching, load balancing, and database connection pooling only where the platform supports or requires them.
- [ ] Use load and stress test results to identify bottlenecks and verify graceful behavior under resource pressure.

## User-Facing Web Quality Notes

- [ ] Check for horizontal overflow and usability at supported mobile widths; verify mobile navigation works.
- [ ] Check internal and external links, buttons, logo navigation, and contact links for correct destinations and actions.
- [ ] Verify success and error feedback is present for important user actions; remove misleading placeholders and unused navigation.
- [ ] Review page titles, meta descriptions, favicon, footer links, custom not-found page, and displayed copyright year.
- [ ] Check image loading and optimization on mobile and slower connections.
