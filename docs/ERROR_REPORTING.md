# Error reporting

Server, edge and browser errors go to Sentry (org `trailhead-irrigation`, project `sentry-blue-arrow`) so a failure we did not see is a message, not a silence. It is installed by hand (`@sentry/nextjs`, no wizard); the Vercel integration supplies the settings.

**It is off unless a DSN exists.** `src/lib/sentry/options.ts` returns nothing without `SENTRY_DSN` (or `NEXT_PUBLIC_SENTRY_DSN` for the browser), and the three init files then call nothing: CI, local runs, tests and Storybook never initialise Sentry and never send. To turn it off in production, remove the DSN variables in Vercel and redeploy. The build needs no Sentry variables; source maps upload only when `SENTRY_AUTH_TOKEN` is present.

## What is captured
- Unhandled errors on the server, the edge (proxy) and in the browser (`src/instrumentation.ts`, `src/instrumentation-client.ts`, `src/app/global-error.tsx`).
- Any `callApi` handler failure that is a 5xx. Expected refusals (validation, not found, unauthorized, forbidden, conflict, rate limit, not implemented) are never sent (`isReportable` in `src/lib/sentry/report.ts`).
- Errors in webhooks (`stripe`, `twilio`, `twilio/status`) and the crons (`daily`, `drain`, `feed`, `schedule`). A cron failure is tagged `step` (`read-feeds`, `daily-scheduling`, `purge-unpaid-checkouts`, `drain-queue`, ...) and `where` (`cron-daily`, ...).
- Tags: `environment` (`production`, `preview`, `development` from Vercel), `release` (the commit SHA), `where`, and for API failures `handler` and `requestId`.

## What is never sent
Tracing is **off** (sample rate 0), there is no Session Replay, no feedback widget, `sendDefaultPii` is false. `beforeSend` and `beforeBreadcrumb` run `src/lib/sentry/scrub.ts` on everything:
- request bodies, cookies, query strings and fragments (signed tokens live in `?token=` and `?t=`), every header except user-agent, content-type and request id;
- stack-frame variables and the server name;
- in every message, exception text, breadcrumb and extra: email addresses, phone numbers, street addresses, our API keys (`th_live_`), Stripe keys and secrets, JWTs, bearer values and long opaque tokens;
- keys named body, data, email, phone, name, address, text, token, secret, password and the like, whatever they hold;
- the user is cut to an internal id and role; a customer's name, email or phone is never attached.
Text bodies and API keys therefore cannot appear. Add a rule and a test in `scrub.test.ts` before adding any new kind of extra data.

## Verify after a deploy
As a signed-in owner or admin, POST (no body) to `/api/admin/sentry-check` (for example from the browser console: `fetch("/api/admin/sentry-check", { method: "POST" })`). It answers 500 on purpose and sends one error, "Sentry check: this error was thrown on purpose...", tagged `where: sentry-check`, which should appear in the project within a minute. Anyone else gets 403 and nothing is sent.
