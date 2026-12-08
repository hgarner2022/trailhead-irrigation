# How checks run

Every pull request, and every push to `main`, runs `.github/workflows/ci.yml`. The workflow has no secrets and no `DATABASE_URL`, and it never runs `npm run build` (whose `prebuild` step migrates a real database when one is configured). The unit tests migrate a fresh in-memory Postgres.

| Job | What it runs | Locally |
|---|---|---|
| Types | `npx tsc --noEmit` | the same |
| Lint and design gate | `eslint` and the design gate, then the gate's own tests | `npm run lint`, `npm run test:gate` |
| Unit tests (4 shards) | every `*.test.ts(x)` in jsdom | `npm test` (all) or `npx vitest run --project unit path/to/file.test.ts` |
| End to end | the real app, built, against a throwaway database and a pretend Stripe, driven in Chromium (below), in the same Playwright image | `npm run test:e2e` |
| Story tests (3 shards) | every story in headless Chromium with axe, inside Playwright's own image (`container:` in the workflow; its tag equals the lockfile's playwright version, `src/test/ci-playwright-image.test.ts` checks it) | `npm run test:stories` (needs `npx playwright install chromium` once) |

Tests run on Mountain time (`America/Denver`, the business's clock): `vitest.config.mts` sets `TZ` before any worker starts, so a laptop and CI agree. A test that needs another zone sets it itself.

## When one fails

1. Run the failing file alone with the command above. If it passes alone and fails in the full run, suspect shared state, a fixed date in the test, or a timeout on a loaded machine.
2. A test that builds data with a fixed "now" and then calls code that reads the real clock will drift red as the calendar moves; give both the same clock.
3. A red result must mean something. Fix the cause; do not rerun until green, and do not loosen an assertion without saying why in the commit.
4. Storybook failures: open the story (`npm run storybook`) and read the axe panel and the play function's error.

Making the checks required for merging is a repository setting (Settings, Branches, branch protection on `main`: require the five check names above), not a file in the repo.

## If a shard is slow

Read the step timings of the job before suspecting a test. On Dec 7 2026 a Story shard took 10 minutes while its `vitest` step took 35 seconds: the time was `playwright install-deps` running apt-get on the runner. The jobs now run in Playwright's image, which has no such step. A test that waits out `asyncUtilTimeout` (10 s in `vitest.setup.ts` and `.storybook/preview.tsx`) shows in `npx vitest run --project storybook --shard=N/3 --reporter=verbose` as a story over 10 000 ms; none does today (the slowest is about 4 s).

## End to end

`npm run test:e2e` builds the app (`next build`, about 45 seconds), starts it with `next start` next to a throwaway database, and walks nine paths through the real screens in a real browser (`e2e/*.spec.ts`, Playwright Test). It takes about two minutes on a laptop (about 45 seconds of build, 55 seconds of testing); `npm run test:e2e -- --no-build` reuses the last build, and anything after `--` goes to Playwright (`-- -g "Season Pass"` runs one test, `--headed` shows the browser). The first run needs `npx playwright install chromium`. CI runs it as the job **End to end** in Playwright's own image. Making that job required for merging is a repository setting (branch protection), like the others.

**The database.** The app's production driver is Neon's HTTP one, which cannot talk to a plain Postgres, so the suite gives it a Neon-shaped endpoint backed by PGlite (the same in-memory Postgres the unit tests migrate): `e2e/harness/neon-proxy.ts`. `e2e/harness/stack.ts` (started by `playwright.config.ts`) migrates a fresh PGlite with the repo's own migrations, seeds it (`e2e/harness/seed.ts`: the repo's seed plus eight fake customers with visits, one unpaid invoice, an owner and a tech; every email ends `.test`, every phone is a 555-01xx number) and serves it on port 4011. Nothing is installed and no account is needed, so a Mac and the CI runner do the same thing. The app finds it through `E2E_NEON_PROXY_URL` (`src/lib/e2e-endpoints.ts`, read in `src/db/index.ts`); the same module carries `E2E_STRIPE_API_URL` for `getStripe()`. Both are inert unless set, refuse any address that is not on this machine, and are ignored on Vercel; `src/lib/e2e-endpoints.test.ts` proves it and fails if any other file reads them. Every run starts from a fresh database and each walk-through uses its own seeded customer, so tests do not depend on each other.

**No real person or provider.** The app runs with `CONTACT_NOBODY=on` and an empty allow list (practice mode, `docs/PRACTICE_MODE.md`), fake Twilio and Resend keys and a test Stripe key. `e2e/harness/env.mjs` is the whole environment: it blanks every name a developer's shell or `.env*` file defines (Next never overrides a name that is set), so a real key can never leak in, and `playwright.config.ts` refuses to start unless practice mode is on and every address is on this machine. `e2e/guard.spec.ts` runs first and stops the rest if the practice banner is not showing in the running app. Stripe is a pretend API on the same port (`e2e/harness/fake-stripe.ts`, which records what the app asked for); the browser is cut off from everything but the app (`e2e/fixtures.ts`), and Stripe's hosted checkout address is answered with a plain page. Webhooks from Twilio and Stripe are signed in the specs with the fake secrets, the way the providers sign them. Geocoding is off (no contact address is set, so the app never calls Nominatim), which shows as one "geocode task is retrying" row on Home.

**Signing in.** The app signs in by emailed link, and practice mode stops the email. `signIn()` in `e2e/fixtures.ts` writes the one-time token Auth.js would have stored (hashed with the fake `AUTH_SECRET`) and opens the callback with it; the app is not changed to allow this and production auth is untouched.

**What each walk-through covers** (the file and the test names say the rest):

| # | Spec | Covers |
|---|---|---|
| 1 | `customer.spec.ts` | asks for a link (the page says sent, nothing is sent), signs in, Home, Visits, opens a visit |
| 2 | `customer.spec.ts` | picks another day for a spring turn-on; cancels a repair; the office sees the Home alert |
| 3 | `customer.spec.ts` | pay link, Pay hands off to Stripe with the right amount and invoice, a signed `checkout.session.completed` marks it paid, the link says paid, the receipt opens |
| 4 | `office.spec.ts` | New job with a new customer, scheduled today, on the Schedule's Day view and on Home |
| 5 | `office.spec.ts` | Mark done, record a check, the job reads paid, the receipt is kept as skipped ("contact nobody") and the panel says Not sent |
| 6 | `office.spec.ts` | Season Pass sold with no card: the pass job, its two visits, $260 |
| 7 | `office.spec.ts` | a signed inbound text: unread badge, Home row, thread; the reply is recorded as skipped with the practice-mode reason |
| 8 | `tech.spec.ts` | a tech's Messages hold only their own customer, another's conversation is "not found", a visit has no Mark done, Move or Cancel, another person's customer shows no phone or street, and a tech's reply is blocked like any other |
| 9 | `marketing.spec.ts` | home, a service page, pricing and `/book` render, one Book Online in the header, Sign in in the footer, the Jobber embed's slot and script tag |

**Not covered, and why.** A tech pressing On my way: on `main` the tech's visit panel is read-only (`readOnly: principal.role === "tech"`); the field app that gives a tech those buttons is not on `main`. The customer day picker for a plain repair: the live account offers Reschedule only for turn-on, inspection and blowout visits, so walk-through 2 uses a turn-on. Booking as a new customer: `/book` is Jobber's embed, which is outside the app. Sending an invoice and the pay page's card form itself: Stripe's page is not ours.

**When one fails.** The report and a trace are written to `playwright-report/` and `test-results/` (CI uploads them as the artifact `e2e-failure`). Open a trace with `npx playwright show-trace test-results/<test folder>/trace.zip`: it replays every step with the page, the network and the console. To look at the app by hand, start the same stack: `npx tsx e2e/harness/stack.ts` in one terminal and `node -e` or a script with `e2eEnv()` from `e2e/harness/env.mjs` for `npx next start -p 4010`, then sign in with `signIn()`'s trick. Press nothing on an office screen until `settled(page)` (it waits for the page's own background requests). A known product defect shows in some full runs (more often when the machine is busy): an office server action answers correctly in under 100 ms and carries the new data in its response, yet the screen that pressed the button keeps the old state for five seconds or more (a closed New job sheet with no job panel, a visit still Scheduled after Mark done). What was found (Dec 7 2026): the server is not slow and the data is saved; the browser has the fresh page in the router's queue but React does not draw it until another update lands (a timer that opens the record, the Undo toast ending after ten seconds), and moving the mouse does not release it. Ruled out: the server render time, our own `useTransition` calls (the three buttons that had them now use `usePending`, `src/lib/client/use-pending.ts`, and the Mark done stall dropped from about one run in eight to about one in fifty under load, not to none), and the address write that opens the record (New job now waits for the new job to be in the screen's data before it opens the panel, and falls back after five seconds). The cause inside Next 16.1 and React is not found. `orRecover()` in `e2e/fixtures.ts` reads the page fresh when that happens and records a `stale-screen` annotation (and a warning in the log) on the test, so it is visible and not hidden; if you see it often, that is the app, not the suite. A test that fails only in the full run usually depends on the queue (`drainQueue()` runs it the way cron does) or on today's date (the seed counts days from today in Mountain time).
