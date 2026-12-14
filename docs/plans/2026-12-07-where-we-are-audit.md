# Where we are: an audit of the whole product (Dec 7 2026)

Written for the owner. Plain words. File paths are in the appendix (section 15) only.

How this was made: read-only. I compared two versions of the code without opening either one: `origin/main` (what is live on trailheadirrigation.com, last change Dec 7 2026) and `origin/review-prototypes` (the reviewed prototypes, last change Dec 4 2026). I ran nothing, started no server and touched no database. Where I counted, the number is exact. Where I judged, I say "inferred". Where I could not tell, I say "not verified".

Two things I could not see from the code and that you should treat as unknown: the real values of the settings on Vercel (which keys and switches are on in production), and whether the production database has real customers in it.

---

## Checked by Claude (session lead), Dec 7 2026

I read this whole audit and checked these claims against the live code myself. All held:
- There is no automatic test run on a change (no `.github` folder on main).
- The only scheduled job is one a day at 5 am Colorado (`vercel.json`). It reads Jobber's calendar feeds, queues day-before texts for visits in our own database, removes unpaid pending passes, queues card-expiring emails and sends what is queued. It never charges a card.
- Every build runs the database changes before building (`prebuild` runs `scripts/db-migrate-on-build.mjs`), on whichever database that build can see.
- `bookings.create` throws "not implemented"; the `APP_BOOKING` switch is read only by its own test.
- Sign-in uses a beta version of Auth.js (`next-auth ^5.0.0-beta.32`). No error-reporting service is installed.
- `ui/` and `pro-blocks/` are not in the repository.

Corrections:
- Decisions 6 to 9 in section 6 are already made (Dec 3 and 4): team screens say **Complete**; **one phone app**; a tech sees their own customers with contact details but no card on file, unpaid total, or property edit; the repair's length stays as the price list has it. Decision 18 is made too: the account link lives in the footer only.
- The causes given for the flaky tests in section 10 are guesses. One is known to be different: the events test that mentions "395" fails when a random id happens to contain "395", not because of a row count.
- The prototype branch now includes main's two-way texting (merged Dec 4), so the branch gap is slightly smaller than section 4 says.

Still unknown, and it matters: **whether the production database holds any real customers.** If it holds none, nothing in the new system can contact anyone. Nobody has looked.

---

## 1. One-page summary

| Surface | LIVE today | Only a reviewed PROTOTYPE | Not designed at all |
|---|---|---|---|
| **Marketing website** | Complete and live: home, six city pages, service pages, pricing, Season Pass page, blog (19 posts), rebates, smart controllers. "Book Online" goes to `/book`, which is **Jobber's own booking form in a frame**. | Prices on the site read from the service list in Settings (changed on the prototype branch only, not live). | Nothing important. |
| **Customer booking and account** | Account is live behind email sign-in: Home, Visits, one visit page, reschedule (day only), cancel, pay an invoice by link, receipts, Details, Season Pass page. A Season Pass checkout exists but is hidden behind a switch. **Booking is NOT live: `bookings.create` is an empty stub.** | The new booking form (address, service, day and exact time, contact, card, review, booked), the Season Pass path inside it, exact times on every account screen, the customer quote page. 26 files on the prototype branch; **zero** on main. | Customer quote approval backend, a customer-side request form, push or app screens for customers. |
| **Office admin** | Live behind sign-in: Home, Schedule (week, day, list, map), Customers, Jobs, Reports, Settings (People, Services, Billing, Messages, API keys), New job, and the shared text inbox (just merged today). Records open in **side panels**. | Records as **full pages**, Requests, Quotes, Invoices lists and pages, Customer page, Job page, Navigation with those sections, tech scope. 138 screen files, in memory only. | Block time, rain-out, bulk moves (dropped on purpose), reminders list, payroll (never planned). |
| **Team phone app** | **Nothing separate.** A tech who signs in sees the office admin, read only, plus Mark done and taking payment. | A full app prototype: Home, Schedule, stop page, On my way, Mark complete, Paid, photos, notes, Search and lists, Messages, Activity, Needs action, New job/quote/customer, push screens. 58 files, runs in Storybook on made-up data; every action is answered in memory. | Offline behavior (designed on paper, not built), Tap to Pay (planned on paper only, no code), native push, native sign-in. |

The honest headline: **the live product is the website, the customer account, the office admin and a lot of working backend. The new booking, the new office pages and the whole phone app exist only as prototypes. Jobber is still doing online booking, quotes, requests and the day-to-day business.**

Three more headlines:
1. The prototype branch is not "just Storybook". It also holds real backend work (tech permissions, 67 changed API files, price reading from the database, the exact-time rules in part). It is 696 commits ahead of main and has never been merged. Merging it whole would change what customers see.
2. There is **no automatic testing on pull requests** (no CI file at all), **no error monitoring**, and **no end-to-end test**. Unit tests are numerous (about 2,900 test cases on main), but nobody runs them for you.
3. Preview and Production share one database in practice (per your notes), and every build runs migrations. That is the largest lasting-infrastructure risk (section 9).

---

## 2. Surface by surface

Legend. Live: yes / old version live / no. Prototype: yes / partial / no. Wired = connected to real data. Size: S under a day, M a few days, L a week or more.

### Marketing site (all live; the work left is care, not building)

| Screen | Live? | Prototype? | Wired? | What the backend still lacks | Size |
|---|---|---|---|---|---|
| Home, city pages, service pages, pricing, blog, rebates | yes | n/a | static content | nothing | n/a |
| Prices from the Settings service list | old version live (prices typed in code) | yes, on prototype branch (real code, not live) | prototype branch only | nothing | S to merge alone |
| `/book` | **Jobber frame** | new form is separate (see below) | n/a | `bookings.create` | see below |

### Customer booking and account

| Screen or flow | Live? | Prototype? | Wired? | What the backend still lacks | Size |
|---|---|---|---|---|---|
| Book a visit (address, service, day and time, contact, card, review, booked) | **no** (Jobber frame) | yes, full | no | `bookings.create` is a stub; no saved "time was chosen" fact; no `schedule.hold`; booking confirmation; known-address match; offer of Season Pass | L |
| Season Pass checkout (old 7 steps) | old version live but **hidden behind `SEASON_PASS_CHECKOUT`** (unset means a 404) | replaced by the pass path inside the new form | yes (real server actions) when on | exact time kept; inspection preference saved; renewals remember preferences | M |
| Account Home | yes | yes (exact times) | yes | nothing new | S |
| Account Visits timeline | yes | yes | yes | nothing new | S |
| Visit page | yes | yes | yes | exact time shown at once (live waits for the evening-before text) | M |
| Reschedule | **old version live: picks a day only, and the time is wiped** | yes: day and exact time | no for time | `visits.pick` takes only a day and writes no time | M |
| Cancel a visit | yes | yes | yes | nothing | S |
| Pay an invoice (link) | yes (Stripe Checkout, optional save card) | partial | yes | nothing | S |
| Receipts | yes | yes | yes | nothing | S |
| Details (contact, yard, email tips switch) | yes | yes | yes | nothing | S |
| Sign in (email link) | yes | yes | yes | nothing | S |
| Season Pass page in account | yes | yes (waiting-day words) | yes | nothing | S |
| Customer sees and answers a quote | **no** | yes (Customer / Quote story) | no | there are **no quote tables or handlers at all** | L |

### Office admin

| Screen or flow | Live? | Prototype? | Wired? | What the backend still lacks | Size |
|---|---|---|---|---|---|
| Home (Today) | yes | yes (one sample world) | yes live | nothing | S |
| Schedule: Week, Day, List, Map, Unscheduled | yes (panels) | yes (many rounds of polish) | yes live | booked times kept when ordering a day; slot hold; Month view is prototype only | M |
| Month view | no | yes | no | reads same data | S |
| Customers list | yes | yes | yes | nothing | S |
| Customer page | **old: a side panel** | yes: full page | no | nothing new | M |
| Requests list and page | **no** | yes | no | **no request table or handlers**; the website contact form only emails Ryan and saves nothing | L |
| Quotes list, page, editor | **no** | yes | no | **no quote table or handlers** | L |
| Jobs list | yes | yes | yes | nothing | S |
| Job page | **old: a side panel** | yes: full page (one visit; Season Pass and return visit) | no | nothing new | M |
| Invoices list and page | **no list or page** (invoices exist as data, send, remind, pay) | yes | no | a list reader; the rest exists | M |
| Reports | yes | yes | yes | fixtures disagree with lists in the prototype | S |
| Settings: People, Services, Billing, Messages, API keys | yes | yes | yes | per-service checklists live on prototype branch only | S |
| New job | yes (one sheet) | yes | yes | day and exact time through the offer rule | M |
| Messages (shared text inbox) | **yes, merged today** | yes (drawer) | yes | push; unread counts per person | S |
| Command search (Cmd+K) | yes | yes (adds invoice and quote numbers) | yes | quotes search needs quotes | S |
| Roles: admin sees all | yes | yes | yes | n/a | n/a |

### Team phone app (no live version)

| Screen or flow | Live? | Prototype? | Wired? | What the backend still lacks | Size |
|---|---|---|---|---|---|
| Home (map, next stop, team, needs action) | no | yes | no (sample data) | per-person today view reads already exist | M |
| Schedule (own day, week; Ryan: people picker) | no | yes | no | tech filtering exists on prototype branch only | M |
| Visit page (the stop) | no | yes | no | checklist, last visit, customer's request text | M |
| On my way | no | yes | no | handler exists (`messages.send` kind on-the-way) | S |
| Mark complete | no | yes ("Complete" word) | no | handler exists as `visits.markClosed` | S |
| How is this paid / Paid | no | yes | no | `payments.chargeCard`, `payments.record` exist; **Tap to Pay does not** | L |
| Photos | no | yes | no | handlers exist; **native upload path missing** | M |
| Notes | no | yes | no | `events.note` exists | S |
| Search and its lists | no | yes | no | list reads exist; tech filtering on prototype branch | M |
| Messages | no | yes | no | thread store exists on main; replies by push missing | M |
| Activity, Needs action | no | yes | no | alerts exist | M |
| New job, New quote, New customer | no | yes | no | quote has no backend | L |
| Offline | no | designed on paper only | no | an outbox and conflict rules; nothing exists | L |
| Push notifications | no | screens only | no | no device registration, no push sender | L |

---

## 3. Backend state (what the API really does)

Counted from the handler list on main: **101 handlers**, the same 101 on the prototype branch. (The older document says 99.) Every handler follows one pattern: name, method, path, who may call it, input and output shapes checked by `zod`, and an automatic OpenAPI file plus a small MCP endpoint made from the same list.

Direct answers to the questions you asked:

- **`bookings.create`: a stub.** It throws "not implemented yet". It is the **only** handler that is marked not implemented. (`bookings.cancel` works.) The prototype branch did not implement it either.
- **Exact customer-picked start time:** a visit has a `start_time` column. There is no saved fact saying "the customer picked this time". `visits.pick` takes a **day only** and writes `startTime: null`. The Season Pass checkout path (`holdChosenDays`) can already carry a start per day, but the scheduler then re-stacks it, and the fact is not stored. The plan for all of this is written (`2026-12-03-exact-time-backend-changes.md`, 13 items) and **none of it is built**.
- **`schedule.hold`** (hold a slot for a few minutes): does not exist anywhere.
- **Quotes:** no table, no handler. A job can be created with "needs a quote" (event `job.requested`), and the old Jobber mirror has a `jobber_quote` table that is read only. The quote editor and customer approval exist only as prototypes.
- **Requests:** no table, no handler. The contact form only emails Ryan and stores nothing, by decision.
- **Invoices:** live. `invoices.send, list, get, remind, cancel, payView`. Pay page is public by a signed link. Reminders are a button, never automatic.
- **Payments:** live. `payments.list, record, refund, chargeCard, receipt`. Methods stored: card on file, card now, check, venmo, cash, bill. A refund is a negative row.
- **Card on file and Stripe:** live. What the code calls in Stripe: Checkout Sessions (create, retrieve, expire), PaymentIntents (create, retrieve), customers, payment methods (detach), refunds, webhook check. Webhook events handled: `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_method.detached`.
- **Stripe Terminal / Tap to Pay:** **no code.** The only mentions are two comments saying "there is no Tap to pay row until it is built" and a test that checks no such row is drawn. The plan is on paper (`2026-11-30-field-app-tap-to-pay-plan.md`): new handlers `terminal.connectionToken`, `payments.startTap`, `payments.confirmTap`, `payments.cancelTap` and a new payment method value `tap`.
- **Season Pass:** live in the backend (create, activate, sell by office, skip, cancel, renew, preferences, add inspection, card update, resend confirmation). Dated by a settings table of windows.
- **Messaging:** templates (office edits day-of words; others fixed), delivery reports from Twilio, a texts-paused switch, and **two-way texting, just merged**: inbound texts stored (`inbound_message` table), conversation list/get/mark read or unread handlers. Not built: push, per-person sender names beyond what is stored, matching rules for unknown numbers beyond what shipped (not verified in depth).
- **Photos:** live. Private Vercel Blob store, direct browser upload, per-photo "show to customer". Needs the Blob token set in production (not verified).
- **Events:** live. One `event` row per happening; notes are events.
- **People and roles (main):** roles are owner, admin, manager, tech. A tech holds `read` and `collect` only. Customers have no scopes and act on their own records. Admin pages pass "read only" for a tech.
- **People and roles (prototype branch):** a tech sees only their own visits and what they made. Every handler now declares a tech policy (deny, open, filtered, or checked record by record); 34 are denied, 54 checked one by one, 8 filtered, 3 open, per the doc. A new handler is closed to techs until someone decides. This is built and tested on the branch and **not on main**.
- **Settings:** live (People, Services with dates, Billing, Messages, API keys) with a change log.
- **Jobber mirror:** a read-only copy (`jobber_client, job, visit, quote, invoice` tables) filled by a Claude routine through `mirror.upsert`; plus a calendar-feed sync per person, read once a day.
- **Feature switches the code reads on main:** `SEASON_PASS_CHECKOUT` (opens the checkout; unset gives a 404), `APP_BOOKING` (**defined but nothing reads it**; the code that would use it does not exist), `TEXTS_PAUSED` (stops every text and sends email instead), `ADMIN_DATA_SOURCE` (fixtures or live; admin pages call live directly, so it does nothing today per the earlier audit). Missing keys: no Twilio keys means texts are skipped and email is used; no `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` means the checkout runs as a prototype; no Google key means the address box shows typed fields; no Blob token means photos say "not set up yet".

---

## 4. The gap between the two branches

- **Commits:** main is 3 ahead of the shared point; the prototype branch is **696 ahead**. Dates of the prototype work: Nov 18 to Dec 4.
- **Files changed under the shared point:** `src/app` 611, `src/components` 460, `src/lib` 156, `src/api` 67, `drizzle` **0**. Overall 10,047 files, 442,530 added lines, 4,401 removed. (Almost all of the 10,047 are review screenshots: see section 12.)
- **Migrations:** identical on both: 0025 to 0028 are on both; the prototype branch adds none. **No new migration is needed by anything built so far.** The "time was chosen" fact, quotes and requests would each need new ones.
- **Live code the prototype branch changed:** about 50 live backend files (`call.ts`, `handler.ts`, every handler for tech scope, `payments/*`, `passes/*`), live account pages (8), live admin pages and actions (13), live checkout and pay pages, **every marketing page's pricing**, `nav.ts`, `seo.ts`, `services.ts`, `season-pass.ts`, the scheduling code (`order-day`, `daily`, `notify`), and Stripe invoice payment code. Words shared with live screens also changed ("Complete").
- **What the branch also does that is safe:** new files only (the booking form, the whole phone app, design pages, the new catalogue module).
- **Risk of merging the branch whole:** high. One merge changes the public site's prices source, every tech call's permissions, how a pass is scheduled, and account pages, with no staging site to look at first. Because every deploy runs migrations (none are pending, today), that part is calm, but code behavior is not.
- **Recommendation: bring it live screen by screen, not by merging the branch.** Reasons: (1) you want Jobber to stay the system of record and nothing to cut over by accident; (2) the branch mixes safe new files with changes to live code, so a single merge cannot be reviewed; (3) 228 of 233 remote branches are already inside the prototype branch, so the history is not lost by taking pieces; (4) pieces can each be tested and put behind sign-in or a switch. Take in order: backend pieces that change nothing visible (tech scope, tests), then new screens behind flags, then replace old ones last.

---

## 5. What a native app would and would not reuse

**How the prototype phone app is built:** ordinary React web components (`_screens/field`, 58 files, plus 218 shared blocks). Data comes from sample files; actions are answered in memory by `fieldActions`, which copies the office's `VisitActions` shape, so the real build "passes the shipped server actions in their place". On the live office, screens get data through **server actions that call the API in the same process** (`callApi`), not over HTTP.

**Reusable by a native app as is:** the HTTP API (101 handlers under `/api/v1`), its automatic OpenAPI file, bearer API keys, zod shapes, the idempotency header on writes, the cursor paging, the rules about who sees what (once tech scope is merged), the payment handlers, photo handlers, and the money and date words in plain TypeScript modules (they have no React in them, inferred from the file layout).

**Not reusable:** every React web screen. A native client (planned: Expo and React Native, per the Tap to Pay plan) rebuilds screens but keeps the words, rules and API.

**How a person signs in today:** an emailed one-time link (Auth.js with Resend), which sets a **session cookie** (a signed token in a cookie, 10 minute link). API keys are for machines and need the `th_live_` prefix; a request with a bearer header that is not a live key is refused (it never falls back to the cookie). So **a person on a phone has no token to use over HTTP.**

**Missing for a native client:**
1. Token sign-in for people (a sign-in that returns a token the app stores, refresh, sign out everywhere). Not present.
2. Push: no device registration table, no sender (only prototype screens `push-model.ts`).
3. Native photo upload: the web upload uses a Blob client upload with a token route; a native client can reuse the route idea but it is not tested for that (inferred).
4. Offline outbox and conflict rules: none. (Tap to Pay itself has no offline.)
5. Stripe Terminal: connection token endpoint, tap handlers, a `tap` payment method, and the Apple entitlement (Apple's side, not code).
6. A public booking endpoint for agents: the plan exists (`2026-12-03-agent-booking-research.md`); today `bookings.create` is a stub, and the `/api/mcp` route exists for keyed callers.

**Money at the visit today:** `payments.chargeCard` charges the card on file (the person presses it, or Home's "Card not charged" row next morning), `payments.record` writes check, Venmo or cash, "Send an invoice" texts a pay link. Tap to Pay would add a card-present payment written the same single way (`recordPaymentRow`), completed by the same Stripe webhook, with the same refusals as `chargeCard` (already paid, invoice out, charge in flight).

---

## 6. Open decisions for the owner

(Merged list, most important first. Plain questions. The first twelve are the build; 13 to 19 come from the Jobber-alongside plan and the public-doors-last decision.)

1. **Staging.** May I set up a separate practice copy of the site with its own database and its own Stripe test keys, so nothing new ever touches your real database until you say?
2. **How to bring the prototypes in.** Screen by screen behind sign-in and switches (my recommendation), or one big merge?
3. **Which comes first:** the new booking form, the new office pages (Customer, Job, Requests, Quotes, Invoices) or the phone app?
4. **Quotes and requests.** These need new tables. Is the Jobber way of working (a request becomes a quote becomes a job) the shape you want, and should the website contact form start saving requests?
5. **Exact time.** Do you confirm the cut-off for a customer changing a visit stays "the day before" rather than "24 hours before the time"?
6. **Done or Complete.** The office says Mark done; the phone prototype says Complete. One word for both?
7. **One phone app.** The phone-width office goes away and a person on a phone only gets the team app. Confirmed?
8. **What a tech sees.** Does a tech see money (unpaid, card on file), edit a property, see gate codes? (Open in the prototype audit.)
9. **Repair length.** Two hours (price list) or "up to an hour of work" (the description)? It feeds the schedule.
10. **Cleanup.** May I delete the old phone-width office, old walkthroughs and the 447 MB of review screenshots from the repo (keep a zip outside it)?
11. **Native app timing.** Start the Apple Developer organization enrollment now (D-U-N-S takes days), even though the app is later?
12. **Monitoring.** May we add an error and uptime service (a paid one such as Sentry) and a nightly database backup check?
13. **Practice mode.** Do you want a "do not contact" switch that blocks every text, email and charge except to a list of your own numbers?
14. **Copy of Jobber's data.** Should the new system get a one-way copy of real customers and jobs (read only) so it can be practiced on real-looking data?
15. **First thing to move off Jobber.** When you decide, which one first (suggested: reminders on a few customers, or the account, before booking)?
16. **Reviews.** The checklist below has "Google reviews" as a Jobber job; do you want it to stay in Jobber?
17. **Rollback promise.** Do you agree that nothing moves unless Jobber can take it back the same day?
18. **Sign in in the footer.** When it leaves the header, should customers see a quiet account link anywhere else, or only in the footer?
19. **Aeration.** The aeration form is off for 2026 and is a Jobber embed; does it move with `/book` in the last stage or stay on Jobber?

---

## 7. (Reserved) See appendix, section 15.

---

## 8. What is live right now that customers or Jobber could be affected by

Everything below is on `origin/main` and reachable in production. "Dormant" means it needs a sign-in or a switch.

**Reachable by anyone on the internet:**
1. The marketing site (all pages). Prices are typed in code (not read from Settings).
2. `/book`: **Jobber's embedded form**, not our own. Our booking form is not on main at all.
3. `/contact` form: emails Ryan only; stores nothing.
4. `/season-pass/checkout`: returns a 404 while `SEASON_PASS_CHECKOUT` is unset. If it is "on" the checkout also needs the Stripe publishable key (otherwise a prototype that charges nothing). **I could not see the live values.** If on, the checkout creates a pending pass, a Stripe setup session, and can activate a pass (writes the pass, queues a confirmation email and an admin alert).
5. `/pay/<invoice>?token=`: public only with a signed link; opens Stripe Checkout.
6. `/api/places`: address lookup (needs a Google key, else answers nothing).
7. `/api/account/me`: answers only whether someone is signed in.
8. Webhooks: Stripe (`/api/webhooks/stripe`, signature checked, handles four events) and Twilio inbound and status (`/api/webhooks/twilio`, signature checked, **inbound texts are now stored**; STOP and START write consent rows).
9. `/api/v1/*` and `/api/mcp`: need a bearer key or a session; the anonymous visitor may call only four handlers (`passes.create`, `passes.activate` for its own pass, `schedule.slots`, `bookings.create` which throws).
10. `/api/cron/*`: need a secret; not public.

**Behind sign-in:**
11. Customer account `/account/*`: any customer **on file in the new database** may sign in by email link. If the database holds real customers, they can already use it. (Not verified whether it does.) A customer can reschedule (a day) and cancel; both send messages and alert Ryan.
12. Admin `/admin/*`: allow-listed emails only.

**Things that act on their own (nobody pressing a button):**

| What | Trigger | What it does | What stops it today |
|---|---|---|---|
| `/api/cron/daily` | Vercel cron, 11:00 UTC (5 am Colorado in summer), once a day (Hobby plan limit; since Dec 14 2026 there is a second, `/api/cron/customer-hour`, 15:00 UTC, 9 am in summer and 8 am in winter, that queues the day-before and two-weeks-out texts and drains; see `docs/CRONS.md`). The day-before and two-weeks-out texts moved out of this run | reads each person's Jobber calendar feed; flags unclosed visits; **queues tomorrow's day-before texts**; queues Schedule runs; removes unpaid pending passes older than an hour; queues card-expiring emails (60 days ahead); then sends everything queued | Missing `CRON_SECRET` (cannot run). Otherwise only data: it acts only on visits, passes and customers that exist in the new database. |
| Queue drain after a webhook | After a Stripe or Twilio event | sends queued confirmations, receipts, texts | same |
| `/api/cron/drain`, `/feed`, `/schedule` | not scheduled; hand-run with the secret | same parts | secret |
| Charging cards | **never by itself, except** Home's "Card not charged" row is a button the next morning; "Season Pass visit reads Charge the card as agreed" is a person pressing | Nothing charges unprompted; an overdue invoice is never auto-reminded | by design |
| Texts | day-before, two weeks out, date set or moved, on my way, receipts, cancel notes | sent by Twilio | no Twilio keys (skipped, email instead); `TEXTS_PAUSED` on; no customer rows; opt-out |
| Emails | confirmations, receipts, card expiring, renewal, sign-in links | Resend | no Resend key; no customers |
| Jobber routine (outside the repo) | a Claude routine every 30 minutes in season | copies Jobber into the `jobber_*` tables; puts placed pass visits into Jobber as a request for Ryan | that routine's own key and connector |

**Relationship with Jobber today:**
- `/book` and a few pages embed Jobber forms (aeration, Christmas lights, repair page).
- A read-only mirror of Jobber clients, jobs, visits, quotes, invoices fills Home totals and Customers counts.
- A per-person Jobber **calendar feed** is read once a day.
- Each Season Pass visit the app places is pushed to Jobber as a request through the routine (a person books it with one tap). The routine never edits or closes a Jobber job.
- Online booking inside Jobber is switched **off** according to the routine doc (inferred stale: `/book` still embeds Jobber's request form).

**What "cutting over from Jobber" would actually consist of** (so nothing happens by accident): turning on `APP_BOOKING` (which today does nothing, because the code to use it does not exist), pointing `/book` at the new form, turning on `SEASON_PASS_CHECKOUT`, giving customers the sign-in link, switching on Twilio and Stripe live keys in the same environment, loading real customers into the new database, and stopping the routine. None of these happens by merging code alone. The things a code merge can change are in the next list.

**Every place a merge to main could change what a customer experiences:**
- The marketing pages and their prices (prototype changes 11 site files).
- `/book` (a new route or a switch reading `APP_BOOKING`).
- The account pages (8 files changed on the branch) and the words customers read in texts and emails (shared words).
- `callApi`, `handler.ts`, and every handler's policy (a mistake could lock a tech out or expose data).
- The scheduler files (`daily`, `order-day`, `notify`): they run in the 5 am cron against live visits.
- Stripe invoice payment code and Stripe checkout code.
- `nav.ts` and `seo.ts` (search listing).
- Any new migration (none today). Every Vercel build applies migrations to whichever database the build can see.

---

## 9. Infrastructure and best practices, graded honestly

Grades are mine: A solid, B good with gaps, C weak, D missing.

| Area | Grade | What exists | What is weak | What "lasting" looks like |
|---|---|---|---|---|
| Environments | **D** | One code path. The build script `db-migrate-on-build` runs `drizzle-kit migrate` on **every** build whenever `DATABASE_URL` is readable, and also seeds if `SEED_ADMINS` is set. Your notes say Preview and Production share that variable. | A preview build of any pushed branch migrates the **production** database. Nothing in the repo prevents it. (The repo shows the script; the shared variable comes from your notes, not verified.) | Two databases (a Neon branch per environment). Preview gets its own `DATABASE_URL`, its own Stripe test keys, its own Twilio test or none. Production migrations run by a manual, reviewed step or only on the main branch. |
| Migrations | B | Numbered SQL migrations (0028 now), a rule never to edit a pushed one, guards that abort if a backfill was incomplete, two-push drops. | No rollback scripts; migration runs inside the build; no dry run on a copy. | Run against a staging copy first; a written rollback note per migration; separate deploy step. |
| Secrets and env | B | Read by name through one helper; clear `.env.example`; Stripe secret read in one file. | No list of which values exist in production inside the repo; no secret scan; a missing key silently turns a feature off (Twilio, Blob). | A checked list at startup that says "texts off because no key" in the admin, not only in a log. |
| Auth and roles | B- | Email link sign-in, JWT cookie, allow-list, a role per person, signed links for pay, visit, renewal. Auth.js is **a beta** (`5.0.0-beta`). | No token sign-in for native apps; no sign-out-everywhere; beta dependency. | Pin and test Auth.js, add a token flow for the app, session list. |
| API design | A- | One handler pattern, zod in and out, OpenAPI made from it, MCP made from it, `Idempotency-Key` on writes, cursor paging, API call log. | `/api/v1` has no version in the path beyond `v1`; a rule for breaking changes is not written (not verified); the prototype adds tech scope that main lacks. | Public versioning rule, changelog, contract tests from the OpenAPI file. |
| Multi-tenant scoping | B+ | Every handler gets an `organizationId` from the caller and queries filter by it. | One organization today; no test that proves two organizations cannot see each other (not verified). | A two-organization test for every list handler. |
| Background jobs | C+ | A queue table, a drain, idempotent handlers. | Only one cron a day (plan limit). A text queued during the day depends on an after-response drain; if that fails, it waits until 5 am. | A real scheduler (every 5 minutes), retry with backoff, a dead-letter view. |
| Error reporting, logging, monitoring | **D** | `console.error` lines; an admin alert table for business events; a texts-paused banner. | No Sentry or similar (searched `src` and `package.json`). No uptime check. No alert if a cron fails. | Error tracking, a failed-cron alert to Hannah, an uptime check on `/` and `/api/v1/openapi.json`. |
| Backups and restore | **D (not verified)** | Neon provides point-in-time restore by plan (not verified); no document in the repo says how to restore. | Never rehearsed. | A one-page restore drill, tested once. |
| Rate limiting | C | Public checkout has a limit (new passes per email per hour; per address rate); public-rate module. | Nothing on sign-in sending, contact form, or the future public booking endpoint beyond that. | One shared limiter at the edge. |
| Privacy | B | Consent rows (source, channel, time), STOP handling, tips-by-email switch, staff-only notes, tech field stripping. Stored: names, emails, phones, addresses, gate codes (hidden from techs), photos in private Blob, card brand and last four (card itself stays in Stripe). | No retention or delete-me process written; the Jobber mirror copies data from a third system. | Written retention rule, a "forget this customer" tool. |
| Accessibility | B+ | Storybook runs axe on every story as errors; 44 px touch rule on customer screens; 16 px inputs. | Prototype audit shows hundreds of small buttons and "controls with no name" on phone screens. | Make those audit counts a gate. |
| Performance | C | `next/font`, images through `next/image`; a CSS manifest compare script. | No budget, no Lighthouse run in a gate (not verified). Public images total 31 MB with 15 unused. | A performance budget in CI. |
| CI | **D** | **No `.github` folder on main.** Checks exist as scripts (`lint` includes the design gate, `test`, `test:stories`, `test:gate`). | Nothing runs them for you on a pull request. | A GitHub workflow: types, lint plus design gate, unit tests, story tests, then an end-to-end smoke. |
| Dependencies | B | Next 16.1.6, React 19.2.3, Storybook 10, Vitest 4, Zod 4, Drizzle 0.45, Stripe 23. 31 runtime and 25 dev packages. | Auth.js beta; `playwright` is installed but only to run Storybook tests, not end to end. | Renovate or Dependabot; a quarterly upgrade slot. |
| Docs | B | `CLAUDE.md`, `DATA_MODEL.md`, `DESIGN.md`, `UX_WRITING.md`, plans for everything. | `CLAUDE.md` on main is ~122 KB and long, hard for a person; on the prototype branch ~155 KB. A doc says 99 handlers when there are 101. | A short architecture overview, a one-page operations runbook, a decisions log. |

---

## 10. Tests, measured

**Counts (from the file lists; cases counted by matching `it(` and `test(` lines, so approximate):**

| | Unit test files | Test cases (approx.) | Story files | App source files (non-test, non-story) | End-to-end |
|---|---|---|---|---|---|
| `origin/main` | 329 | ~2,911 | 109 | 742 | **0** |
| `origin/review-prototypes` | 491 | ~4,005 | 277 | 1,221 | **0** |

Plus the design gate's own tests (`scripts/*.test.mjs`, run by `test:gate`; not counted above). I did not run any suite.

**Two test projects:** `unit` (jsdom, fast) and `storybook` (every story in a headless browser with accessibility checks). Playwright is only the engine for the story project.

**What has no test (listed by area, inferred from file lists, not exhaustive):**
- API: most handler folders have tests; a handler with no test file next to it was not individually listed. The prototype branch has a sweep that calls every handler as a tech.
- `bookings.create`: no test (it throws).
- Stripe Terminal: nothing.
- Screens with a story but no test and screens with a test but no story: not counted individually here.
- The marketing site: page-level behavior mostly untested (static pages).
- Crons and the queue: tests exist for the pieces (purge, daily); no test runs `/api/cron/daily` as a whole (inferred).

**Known failing or flaky tests you named, with likely cause (inferred, I did not rerun):**

| Test | Likely cause |
|---|---|
| `expirePendingPasses` | Depends on the clock and the one-hour cutoff; a date moved past the fixture window. |
| SettingsScreen services dates | Services dates (`MM-DD`) read year-less; a test written against a date in the past or a changed default window. |
| Schedule "Drop a row from Unscheduled" | Drag test in a browser that depends on layout and timing; the prototype changed the drag code. |
| Events handlers "395" | A hard-coded count of events (395 rows) that changed when notes or photo events were added. |
| CheckoutFlow | The old checkout flow is now legacy; its steps changed with the booking form's pass path. |
| Portal stacked start | The stacked start time (from 8:00) clashes with the rule that a chosen time is never moved; the exact-time work is not built. |

**End-to-end:** none. No test starts the real app and clicks through. **Minimum e2e set to add:** (1) book a visit as a new customer and see it in the office; (2) pay an invoice from the link using Stripe test cards; (3) sell a Season Pass from the office; (4) mark a visit complete and charge the card on file (or record cash); (5) reply to an inbound text and see it in the inbox; plus (6) sign in as customer, reschedule, cancel; (7) a tech cannot open another tech's customer. All run against the practice environment with Stripe test keys and a fake texting provider.

**Test strategy needed per layer:** handlers (real database in a throwaway schema, already how most tests work, inferred); pure rules (unit); screens (story plus play function); contracts (OpenAPI diff); e2e (above); a "send nothing" guard test (any outbound send in test mode must fail the test).

---

## 11. Design system health

**Inventory (main):**
- Tokens: `globals.css` `@theme` (brand colours, fonts); app tokens in the same block; customer type roles (`type-title` and the rest) at the top of `base.css`; the prototype branch adds `tokens.css` and person colours.
- Primitives: `src/components/ui` (shadcn style, small set).
- Shared blocks: `src/components/blocks` = **85 files on main, 218 on the prototype branch**.
- Marketing sections: `src/components/sections`.
- Screens: `(admin)/admin/_screens` = 96 files on main, **295** on the prototype branch (138 in `design`, 58 in `field`); account screens 13 vs 17; checkout screens 23 vs 22.
- The design gate (`scripts/design-gate`): colours, stories, imports, marketing CSS, file size (cap 300 lines), admin one-recipe rules, pattern rules.

**The debt lists (every entry with its date):** admin rules `ALLOW` has five files, each dated **Nov 18 2026**: `customers-columns.tsx` (final columns, step 9), `jobs-columns.tsx` (step 9), `NewJob.tsx` (overlays and table labels, step 2), `CustomerPicker.tsx`, `NewJobPass.tsx`, `NewJobService.tsx` (labels, step 2). The gate fails an entry that no longer matches, so the list only shrinks. Some are about three weeks old and still waiting. Pattern rules keep a `PATTERN_ALLOW` list too (not itemized here).

**Current rule breaks I measured (non-test, non-story files):** `type="date"` or `type="time"` inputs: **6 on main, 0 on the prototype branch** (the calendar replaces them). Raw `<label>` outside `FormRow`: 8 on main, 14 on the prototype branch (worth a look; the rule says `FormRow` is the only label). Hard-coded hex colours in `.tsx`: 0 on both.

**Duplicates and near-duplicates (inferred from names and the docs, needs a look):** the old Season Pass `CheckoutFlow` vs the booking form's pass path; old panel records (`CustomerPanel`, `JobPanel`) vs new page records in `_screens/design`; two message surfaces (the shipped `MessagesPanel` and the field `FieldThread` and `MessageThreadScreen`); the office phone bar (`AdminTabBar`) vs the field app's bar; several sheet and dialog components (`ConfirmDialog`, `SidePanel` variants, field sheets); `AnytimeStrip` (used only by the prototype time grid, which may be retired by exact times); `schedule-standalone-world` fixtures.

**Stories:** 109 on main and 277 on the prototype branch. Components with no story: not counted per file; the gate enforces stories for a named list of blocks only.

**Reference folders `ui/` and `pro-blocks/`:** **neither is in the repository** (0 files tracked on main). `CLAUDE.md` still tells everyone to consult them. They are a local reference copy. Verdict: keep outside git if useful, delete the instructions that depend on them.

**What "all good" would require:** one token file with a written scale; one component per pattern (sheet, dialog, message thread, record page); every block with default, empty and phone stories; the gate list at zero; no `type="date"`; no raw labels; the audit's fit-and-touch counts (buttons under 44 px, cut-off text, unnamed controls, spill past the edge) at zero and enforced; and a pruned `docs/DESIGN.md` (63 KB on main, 177 KB on the branch).

---

## 12. Cleanup list: what can be deleted

Evidence only. "Safe" = nothing imports it or nothing needs it. "Look" = needs a human check. "Keep" = used.

| Item | Size | Verdict | Reason |
|---|---|---|---|
| `docs/review/**` on the prototype branch | **446.9 MB, 8,469 files, 43 folders** (largest: `2026-12-04-round4` 152 MB, `2026-12-03-audit` 63 MB, `2026-12-03-nav` 27 MB, `2026-12-03-round2` 22 MB, `2026-12-03-fix3` 21 MB) | **Safe to delete** from git history going forward; zip and store outside the repo | Screenshots of past reviews; main has only 0.6 MB (19 files). Cloning is slow because of them. |
| Remote branches | 233 total; **228 already inside the prototype branch**, 48 merged into main; only 2 contained in neither (`schedule-search-offline`, `schedule-search-offline-2`, PRs 251 and 252, open since Dec 1) | Safe to delete the 228 after the prototype branch is kept or tagged; Look at the 2 | Their work is in the prototype branch (inferred from "merged"). |
| Open PRs | 2: #251 and #252, both Dec 1 | Look | The field app search and create work; stacked. |
| Local worktrees | 89 | Look | Folder `.claude/worktrees` holds many copies of the repo; remove those whose branch is merged. |
| Public images with no reference in `src`, `llms.txt` or `pricing.md` | 15 files, about 5.1 MB (`logo.png` .83, `new-system-sprinklers-running.jpg` .56, `logo2.png` .51, `garden-drip-rows.jpg` .5, `erie-aerial-fall-front-range.jpg` .5, `home-lawn-fall.jpg` .44, `boulder-foothills-fence.jpg` .42, two pass card art webp, `micro-spray-garden-bed.jpg` .35, `logo-transparent.png`, `mp-rotator-nozzle.jpg`, `logo3.png`, `logo.jpg`, `rachio-app-usage.png`) | Look | Search was by file name only; blog posts may reference some in content files outside `src`. Docs mention `erie-aerial-fall-front-range.jpg` as intentionally unused. |
| `Assets/` folder at repo root | 30.4 MB, 21 files (Ryan's family photos, logos, HEIC) | Look | Not served by the site; source originals. Better in a drive, not git. |
| Old Season Pass checkout (`CheckoutFlow`, 23 files on main, marked LEGACY on the branch) | 22 files | Look | Still the live-flagged checkout on main; delete only after the new booking pass path is live. |
| Old booking and walkthrough variants (`BookingFlow`, `WalkBooking`) | 0 files remain | Already gone | Verified no references. |
| `AnytimeStrip`, `schedule-standalone-world` | 4 files each, prototype branch only | Look | Used only by prototype time grid and stories; exact-times rule makes "Any time" a rare case. |
| Retired scheduling code: area groups, window settings, buffers (`fallTownOrder` in 20 files, `bufferPercent` in 27, `capacityFor` in 4, `orderDay` 8 on main) | ~60 files touch them | Look | `CLAUDE.md` says the offer rule replaced them but the checkout, portal and scheduler still read them. Not dead yet; deleted in the engine step. |
| `bookings.create` stub and `APP_BOOKING` flag | 2 items | Keep for now | The flag has no reader and the stub throws; both are placeholders for the booking build. |
| Handlers that nothing calls | not determined | Not verified | Every handler is also public through OpenAPI and MCP, so "unused" cannot be proven by search alone. |
| Stale plans under `docs/plans` | 229 files, 11.8 MB on the branch (59 files, 1.2 MB on main); `docs/research` 6.8 MB (67 files) | Look | Many are superseded by later ones (the field plan says which). Move to an `archive/` folder, do not delete the decisions. |
| `scripts/` | brevo, email-build, new-city, freeze-dates, indexnow, design gate, db seed | Look | Not individually checked for use. `indexnow` and `freeze-dates` are named as required in `CLAUDE.md`. |
| `CLAUDE.md` | 122 KB (main), 155 KB (branch) | Look | A rewrite into a short index plus linked docs. |
| `ui/` and `pro-blocks/` | not in git | n/a | Delete the instructions. |

**Totals I can state:** about 447 MB and 8,469 files of review evidence on the prototype branch; about 31 MB of images in `public/images` (about 5 MB unused); 30 MB of originals in `Assets`; about 233 remote branches (about 230 removable); 89 local worktrees. A full dead-code scan (`knip` or similar) is **not** installed, so unused exports and unused components are not proven; I did not install it.

**Top 10 by size:** (1) `docs/review` 447 MB; (2) `Assets` 30 MB; (3) `public/images` unused 5 MB; (4) 89 worktrees; (5) 228 merged branches; (6) `docs/plans` and `docs/research` 19 MB; (7) `CLAUDE.md` 155 KB; (8) the legacy Season Pass checkout (22 files); (9) retired scheduling code (60 files); (10) `AnytimeStrip` and the standalone world (8 files).

---

## 13. How to build the agreed prototypes: inputs for the plan

Not the plan itself. The facts it needs.

**Your decisions so far (recorded):** a native app is certain later, for Tap to Pay, and may be a separate project; an agent must be able to do everything a person can through a public endpoint; exact times, never windows; team screens say Complete; one phone app; **Jobber stays the system of record until you say.**

**Dependency order (what must exist before what):**
1. Foundations that change nothing visible: a practice environment (own database, Stripe test keys, no real sending), CI, error monitoring, tests for every promise below.
2. The saved fact "time was chosen" (one migration), `visits.pick` taking a time, `orderDay` leaving chosen times alone, `schedule.hold`.
3. `bookings.create` (needs 2 and the offer rule). Unlocks the booking form and the agent endpoint.
4. Tech scope (already built on the branch) before any phone screen that a tech uses.
5. Requests and quotes tables and handlers (before the Requests and Quotes screens and the phone "New quote").
6. Token sign-in for people and a push table (before the native app).
7. Tap to Pay handlers (needs the native app and the Apple entitlement).
8. Inbound text to push (needs push).

**Prototype to live mapping:**
- **Replace:** account reschedule (day only to day and time), customer and job records (panels to pages), Season Pass checkout (to booking form pass path), the phone-width office bar (to the team app).
- **New:** booking form, Requests, Quotes, Invoices list and page, Month view, the team phone app, customer quote page.
- **Already live and fine:** most of the account, Settings, Jobs, Customers lists, Messages.

**Build without touching what customers see:**
- Everything new goes behind sign-in or a flag, defaulting off.
- New routes (`/booking` is already the proposed path in `nav.ts`, and nothing links to it).
- A practice site with its own database, Stripe test keys and a "send nothing" setting.
- The phone app is its own client of the HTTP API, and does not share screens with the web admin.
- The prototype branch is mined for pieces, not merged whole.

**Test strategy by layer:** pure rules by unit test; handlers with a real throwaway database; screens by story with play functions and accessibility; the API by an OpenAPI contract test; the money path by Stripe test mode; the whole flow by 5 to 7 end-to-end tests; and a test that fails if anything in test mode sends a text, an email or a charge.

**Decision recorded (owner, Dec 7 2026): the public doors are connected LAST.** Everything is built and tested first (backend, office, phone app, account, the new booking form itself), reachable only by direct address, sign-in or test accounts. The final stage switches the marketing site's entry points. Until then `/book` stays the Jobber embed and the Season Pass button stays as it is. The header's "Sign in" moves to the footer at her request.

**Every entry point from the marketing site into the new system, on `origin/main`, and where it goes today:**

| Entry point | Where it is | Goes today | Final-stage change |
|---|---|---|---|
| "Book Online" in the header and the mobile menu | `Header.tsx`, `nav.ts` | `/book` (Jobber embed) | Same swap as `/book` itself |
| Phone sticky bar "Book Online" | `StickyBar.tsx` (hidden on `/book`, `/contact`, `/aeration`) | `/book` | Same |
| Hero, closing strip, owner block, footer, service price cards | `Hero.tsx`, `CTAStrip.tsx`, `OwnerSection.tsx`, `Footer.tsx`, `ServicePriceCard.tsx` | `/book` | Same |
| Page buttons on about, pricing, services, spring turn-on, blowout, repair, water efficiency (5 links), smart controllers hub and city pages, water savings calculator, blog posts | 13 page files under `(site)` | `/book` | Same; all share one address, so swapping `/book` moves all of them |
| Season Pass page button "Reserve" | `(site)/season-pass/page.tsx` | `/season-pass/checkout?zones=N` only when `SEASON_PASS_CHECKOUT` is on; otherwise `/contact` | Point at the new booking form's pass path |
| Homepage Season Pass section button | `SeasonPassSection.tsx` | `/season-pass` (the page above) | none |
| `/book` itself | `(site)/book/page.tsx` | Jobber frame (form id 2547401) | The swap; the code to read `APP_BOOKING` does not exist yet |
| `/aeration` booking form | `(site)/aeration/page.tsx` | Jobber embed, hidden while aeration booking is off | Decide whether aeration moves at all |
| Header "Sign in" / "Your account" | `AccountLink.tsx` in `Header.tsx` | `/account/sign-in` (live) | Move to the footer (owner request); the footer has no account link today |
| Click tracking | `ConversionTracking.tsx` | counts clicks to `/book` and `tel:` | Keep the event working after the swap |
| Renewal links in emails and texts | `messaging/tokens.ts`, `pass-page-model.ts` | `/season-pass/checkout?renew=<id>&token=` (needs the flag) | Keep working or retire with the old checkout |
| Pay links in messages | `/pay/<invoice>?token=` | live | none |

Because nearly every "Book Online" goes through `/book`, the cutover is small: one page swap, the Season Pass button, and moving Sign in to the footer. That is also why it is safe to leave for last.

**Revised sequence:** stages 0 to 5 below change no public link; stage 6 is these entry points, one at a time (booking page first with the Jobber frame kept as a one-line fallback, then the Season Pass button, then sign-in in the footer), each with its switch to go back.

**Rough sequencing and sizes:**
- Stage 0, safety (practice environment, CI, monitoring, backups, cleanup of branches and review folders): **M to L**
- Stage 1, backend for exact time and booking (items 2 and 3 above): **L**
- Stage 2, tech scope and the API ready for a native client (token sign-in, push table): **M to L**
- Stage 3, new office pages behind sign-in (Customer, Job, Invoices first; Requests and Quotes need tables): **L**
- Stage 4, the booking form on a new route, flag off: **M** after stage 1
- Stage 5, phone app web version first or native from the start; Tap to Pay last: **L** each
- Stage 6, connect the public doors last (the entry-point table above), then cutover pieces one at a time (section 14): **S each**, scheduled by you

---

## 14. Running alongside Jobber until you say cut over

### (a) What in the live app could act on a real customer by itself, and what stops it

| Action | Needs | What happens if it is missing |
|---|---|---|
| Any text | Twilio keys `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`; a customer row with a phone; consent | Missing any one: the text is marked skipped and the same message goes by email. (Whether production has them is not verified; the "30034" notes say it did try to send.) |
| `TEXTS_PAUSED` = on, 1 or true | the env value | Every text kind goes as email (or is skipped if no email); nothing reaches Twilio; Home shows a banner; this is the only existing "do not contact" switch, and it covers texts only |
| Any email | `RESEND_API_KEY` | Missing: sending fails (sign-in links too) |
| Card charge on file | `STRIPE_SECRET_KEY`, a card saved by a customer, a person pressing Charge | Never automatic except the person-pressed paths; the daily cron does not charge |
| Invoice reminders | a person pressing Remind | never automatic |
| Daily cron (5 am) | `CRON_SECRET` plus Vercel cron schedule | acts only on rows in the new database |
| Season Pass checkout | `SEASON_PASS_CHECKOUT=on` and the Stripe publishable key | Without them, 404 or prototype |
| Photos | `BLOB_READ_WRITE_TOKEN` | "Photos are not set up yet" |
| Address box | `GOOGLE_PLACES_KEY` | typed fields |
| Customer sign-in | the customer row exists | a stranger gets nothing before any email is sent |

The strongest single guard today is: **if there are no real customers in the new database, nothing can contact anyone.** Whether the production database already has real customers is **not verified**; if it does, the 5 am cron may already be queueing day-before texts for any visit it holds.

### (b) What data the new system has about real customers, and from where

- **Jobber mirror tables** (`jobber_client`, `jobber_job`, `jobber_visit`, `jobber_quote`, `jobber_invoice`): filled by a Claude routine on your account every 30 minutes in season (once a day out of season), read only, through `mirror.upsert`. They hold Jobber's side so Home totals and "to schedule" counts have Jobber's picture. By design they are **separate** from the app's own `customer`, `property`, `job` and `visit` tables (inferred from the schema: the mirror does not create customer rows; I searched and found it read by `live.ts` and `shape.ts`, not by a customer creator).
- **The nightly calendar feed:** a per-person Jobber calendar URL, read once a day at 5 am, to show Jobber's busy time (`feed:` rows).
- **Real rows in the app's own tables** come only from: the Season Pass checkout (if its switch was ever on), the office's New job and "Sell a pass", the seed script (`SEED_FIXTURE_PASSES` for fake fixture customers, development only), and the customers you add by hand.
- **Freshness:** mirror 30 minutes in season by design; the feed daily; both stale if the routine or connector stops. Completeness is not guaranteed (200 rows per kind per call).

### (c) What the code already supports for practice, and what is missing

Already there:
- A seed with fixture customers and passes for a development database (`SEED_FIXTURE_PASSES`, `SEED_ADMINS`).
- Admin fixtures (`snapshot.json`, an anonymized snapshot; `ADMIN_DATA_SOURCE` default).
- `TEXTS_PAUSED`.
- Stripe test keys are the documented norm ("test keys everywhere until Hannah goes live").
- Every organization-scoped query, so a **second organization row** is possible (inferred; the seed takes an organization id) but there is no tooling for one.
- API keys with scopes, per-call audit log.

Missing for a true practice mode:
1. A staging site with its own database and Stripe test keys (see section 9).
2. A "do not contact" switch that blocks texts, emails **and** charges except for a list of your own numbers and emails. Today only texts have a switch and it redirects to email, not to nothing.
3. A one-way Jobber to new copy that creates real-looking customers, properties, jobs and visits in the practice database, not only the mirror tables.
4. A safe way to run the 5 am cron against the practice database (a separate secret and schedule).
5. A visible banner on every screen of the practice site ("practice, nothing is sent").

### (d) Draft cutover checklist (one piece at a time)

**Public doors last (owner, Dec 7).** None of the rows below moves until the new system is fully built and tested; the marketing site's links are the final step (entry-point table in section 13). Until then no customer can reach the new booking form except by a direct address or a test account.

General rules: practice first; move one thing; keep Jobber doing the same thing for 1 to 2 weeks in parallel when possible; each step has a switch that puts it back; you say go.

| Piece | Today in Jobber | Must be true before it moves | How to move it | How to move it back |
|---|---|---|---|---|
| Online booking | Jobber form on `/book` | `bookings.create` built and tested end to end; exact time saved; practice booking lands in office and calendar; Jobber request still created by the routine or the office books both | New route first (`/booking`), then point `/book` with `APP_BOOKING` (code to be written) | Flip the switch back; the Jobber frame is still in the code |
| Scheduling | Jobber calendar | Offer rule agrees with real days; a week of shadow scheduling matches Ryan's judgment; the feed is replaced by the new schedule | Start with one person's week | Keep Jobber's calendar updated in parallel |
| Reminders (day-before, two weeks, on my way) | Jobber's own | Texts registered (the 30034 number issue solved); `TEXTS_PAUSED` off; the customer exists in the new system; Jobber's own reminders for that customer turned off to avoid doubles | A handful of customers, then more | Turn `TEXTS_PAUSED` on and Jobber's back on |
| On my way | Jobber | same texting readiness; the phone app or admin button | One tech first | same |
| Invoices | Jobber invoice | invoices list page exists; pay link tested with Stripe live and a small real invoice | New jobs only | Send the Jobber invoice instead; void ours |
| Payments | Jobber payments (and checks, cash) | Stripe live keys; webhook verified; reconciliation against Jobber for two weeks | Card on file first for one customer | Record in Jobber, void ours |
| Card on file | Jobber | customers have saved cards in Stripe (cannot be copied from Jobber; they must save again) | New customers first | Keep Jobber's card |
| Season Pass | Jobber visits plus our requests | checkout live and tested; the routine's Jobber request mirroring still works or is retired knowingly | Existing flag `SEASON_PASS_CHECKOUT` | Turn the flag off |
| Customer account | Jobber client hub | every customer in the new database matches Jobber; messages in your voice; links tested | Invite a few customers | Turn off sign-in links |
| Reviews | Jobber's review request | decide; probably stay in Jobber | n/a | n/a |

---

## 15. Appendix: the paths and refs behind each claim

Refs: `origin/main` = 67ac2950 (Dec 7 2026); `origin/review-prototypes` = e4a7bc21 (Dec 4 2026); shared point 9a5ee495. Commits: `git rev-list --left-right --count origin/main...origin/review-prototypes` gave 3 and 696. Changed files per folder from `git diff --name-only origin/main...origin/review-prototypes -- <dir>`: src/app 611, src/components 460, src/lib 156, src/api 67, drizzle 0.

**Handlers and stubs:** `src/api/v1/bookings/handlers.ts` (line 36 throws `notImplemented`); `src/api/core/errors.ts` (the helper); handler names collected by `git grep 'name: "'` on `src/api/v1` (101 on main, same on branch). `src/api/v1/visits/handlers.ts` lines 293 to 319 (`visits.pick`, writes `startTime: null`). Exact-time plan: `docs/plans/2026-12-03-exact-time-backend-changes.md` (branch). Tech scope: `docs/plans/2026-12-02-tech-scope.md`, `src/api/v1/visible.ts`, `src/api/v1/tech-scope.test.ts`, `src/lib/auth/visible-visits.ts`, `src/lib/auth/current.ts` (branch). Main tech role: `src/lib/auth/principal.ts` `ROLE_SCOPES`.

**Schema:** `src/db/schema.ts` tables (organization, settings_change, person, area, service, customer, property, consent, job, visit, line_item, charge, invoice, event, photo, schedule_run, message_log, inbound_message, api_key, api_call, idempotency, webhook_endpoint, outbound_event, jobber_token, sync_run, queue_item, jobber_client/job/visit/quote/invoice, auth_*, admin_alert); no quote or request table. `charge.method` enum at line 396. `visit.start_time` line 326.

**Terminal / Tap to Pay:** only `src/components/blocks/CollectPayment.tsx`, `src/lib/money/collect.ts`, `src/app/(admin)/admin/_screens/ScheduleList.test.tsx` on main; plan `docs/plans/2026-11-30-field-app-tap-to-pay-plan.md`; prototype mention `src/app/_design-system/FieldMap.tsx`.

**Flags and env:** `src/lib/flags.ts`, `.env.example`, `src/lib/env.ts`, `src/lib/messaging/paused.ts` (read by name), `src/lib/messaging/twilio.ts`, `src/lib/messaging/send.ts`, `src/lib/messaging/resend.ts`. `docs/plans/2026-11-18-architecture-audit.md` line 92 says `bookingEnabled` has no caller.

**Crons and queue:** `vercel.json` (one cron: `/api/cron/daily`, `0 11 * * *`); `src/app/api/cron/daily|drain|feed|schedule/route.ts`; `src/lib/messaging/queue.ts`.

**Webhooks:** `src/app/api/webhooks/stripe/route.ts`, `src/app/api/webhooks/twilio/route.ts`, `src/lib/messaging/inbound-store.ts`, `src/lib/messaging/inbound.ts` (its header comment still says "one way").

**Jobber:** `docs/jobber-routine.md`, `src/api/v1/mirror/handlers.ts`, `src/components/sections/JobberEmbed.tsx`, `src/app/(site)/book/page.tsx`, `src/lib/jobber.ts`.

**Booking form (branch only):** `src/app/(booking)/booking/_screens/*` (26 files, 0 on main), `src/lib/booking/*`, `docs/plans/2026-11-19-booking-form-design.md`.

**Phone app (branch only):** `src/app/(admin)/admin/_screens/field/*` (58 non-test files), `field-actions.ts`, `push-model.ts`; designs `docs/plans/2026-12-02-field-app-holistic-design.md`, `2026-12-03-holistic-audit.md`.

**Auth:** `src/auth.ts` (Auth.js beta, Resend provider, JWT session, 600 s link), `src/lib/auth/*`, `src/api/core/route.ts` (bearer vs cookie).

**Infrastructure:** `scripts/db-migrate-on-build.mjs`; `package.json` scripts; no `.github` tree on main (`git ls-tree -r origin/main .github` empty); no Sentry in `src` or `package.json`.

**Design gate:** `scripts/design-gate/*.mjs`, `scripts/admin-rules.test.mjs`, `scripts/check-design.mjs`; `ALLOW` in `scripts/design-gate/admin-rules.mjs` lines 23 to 32; `FILE_CAP = 300` in `file-size.mjs`.

**Sizes:** `git ls-tree -r -l` by folder: `docs/review` 446.9 MB (8,469 files) on the branch, 0.6 MB (19) on main; `public/images` 31.5 MB (60); `Assets` 30.4 MB (21); `docs/plans` 11.8 MB (229) branch, 1.2 MB (59) main.

**Branches and PRs:** `git branch -r` 233; merged into main 48; merged into the prototype branch 228; neither: `origin/schedule-search-offline`, `origin/schedule-search-offline-2`. Open PRs by `gh pr list`: #251 and #252. Worktrees: `git worktree list` 89.

**Not verified (could not check from the repo):** production env values; whether production has real customers; shared Preview and Production database variable; Neon backup settings; per-screen wiring on the prototype beyond the files named; test pass or fail status (nothing was run); exact cause of each named failing test; whether each unreferenced image is used in blog content files outside `src`.
