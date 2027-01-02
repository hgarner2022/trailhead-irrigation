# Checks, crons, error reporting, practice mode, end to end

Moved out of `CLAUDE.md` on Jan 1 2027, word for word, in the order they were written. Each note carries its date: when two disagree, the newer one is the rule, and the code is the truth over both.

In this file:

- Two crons, both once a day
- Checks run on every pull request
- Error reporting (Sentry), off without a DSN
- Practice mode
- End to end
- Scripts: `npm run storybook` (the catalog and approval surface), `npm test` (unit), `npm

---

- **Two crons, both once a day (Dec 14 2026, `docs/CRONS.md`; Vercel Hobby: daily only, precision plus or minus 59 minutes).** `vercel.json` runs `/api/cron/daily` at 11:00 UTC (5 am Mountain in summer, 4 am in winter: the feeds, the scheduling pass, Late, the crew note, expiring unpaid checkouts, card-expiring emails, drain) and `/api/cron/customer-hour` at 15:00 UTC (**9 am in summer, 8 am in winter**: a cron is fixed in UTC and cannot follow the clock change; the hour named runs any time in it) which queues ONLY the timed customer messages, the day-before and two-weeks-out texts (`customerMessages` in `src/lib/scheduling/server/daily.ts`; `daily(db, now, "office")` leaves them out), then drains. Both end with `upkeepAfterDrain` (`src/app/api/cron/scheduled-steps.ts`: the texts-paused row, property lookups, Twilio delivery reports; step names `texts-paused-row`, `queue-geocodes`, `delivery-check`), so those run twice a day; `/api/cron/drain` stays for hand runs. Message keys are unchanged, so each message goes once per visit and day whatever the order or number of runs.

- **Checks run on every pull request** (`.github/workflows/ci.yml`: types, lint and design gate, unit tests, story tests; no secrets, never a build). What each is, how to run it locally and what to do when one fails: `docs/CHECKS.md`. Tests run on `America/Denver` whatever the machine (`vitest.config.mts`).

- **Error reporting (Sentry), off without a DSN** (`src/lib/sentry/`, `src/instrumentation*.ts`, `src/sentry.*.config.ts`, `src/app/global-error.tsx`): scrubbed, no PII, no tracing, no replay; 5xx only from `callApi`, the webhooks and the crons (with the failing step). What is sent, what never is, how to verify (`POST /api/admin/sentry-check`) and how to turn it off: `docs/ERROR_REPORTING.md`.

- **Practice mode (Dec 7 2026, `docs/PRACTICE_MODE.md`).** `CONTACT_NOBODY=on` blocks every text, email and live-key Stripe money call except to `CONTACT_ALLOW`; the guard is in the three senders (`src/lib/contact-nobody.ts`, `twilio.ts`, `resend.ts`, `stripe/client.ts`), a blocked message row is `skipped` with the error `contact nobody`, and the admin shows the banner. Default off. `contact-nobody-sweep.test.ts` fails if a provider is reached any other way.

- **End to end (Dec 2026, `docs/CHECKS.md` "End to end").** `npm run test:e2e` builds the app and walks ten paths in Chromium (`e2e/`, Playwright Test) against a throwaway PGlite database served as a Neon HTTP endpoint (`e2e/harness/neon-proxy.ts`, `stack.ts`) and a pretend Stripe, with practice mode on and every address on this machine (`e2e/harness/env.mjs`, `src/lib/e2e-endpoints.ts`, the only code in `src/` that knows the e2e names). A change to a screen a walk-through uses is not done until `npm run test:e2e` passes; CI runs it as the job End to end.

- Scripts: `npm run storybook` (the catalog and approval surface), `npm test` (unit), `npm run test:stories` (every story in headless Chromium with axe), `npm run test:gate` (the gate's own tests), `npm run check:design` (the design gate; also runs inside `npm run lint`).
