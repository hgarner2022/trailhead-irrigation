# Requests and quotes: the data model and the backend (Dec 8 2026)

The owner answered the eight questions on Dec 8 2026 (section 6, "Decisions"); this document now agrees with them and the backend is built on it (PR 320). The first version was writing only. It is Stage 2, step 3 of `docs/plans/2026-12-07-build-plan.md` ("Requests and quotes exist"). The rule is that the data model is checked with Hannah before anything is built, and that Jobber is the reference.

**What this document is built from.** The reviewed prototype (the Requests, Request page, Quotes, Quote page and customer quote page under `src/app/(admin)/admin/_screens/design/{requests,quotes}` and `src/app/(checkout)/quote/`), the existing research (`docs/plans/2026-11-20-requests-and-quotes-research.md`, `2026-11-21-request-conversion-research.md`, `2026-11-20-quote-job-relationship-research.md`), `docs/DATA_MODEL.md`, `docs/DESIGN.md`, `src/db/schema.ts`, the invoice code and the booking handler. Where the older research and the prototype disagree, **the prototype wins**, because Hannah reviewed it later (Nov 22 2026 changed the model: a quote is its own record and a job is made only when the quote is approved). Section 2 lists the one thing that changed.

**Jobber sources fetched Dec 8 2026** (help-center pages; the fetch tool returns a summary, so wording below is paraphrase unless quoted):
- Quote basics: https://help.getjobber.com/en/articles/quote-basics/ (six statuses Draft, Awaiting Response, Changes Requested, Approved, Converted, Archived; quote numbers are digits only; once sent it cannot go back to Draft; the page does not cover expiry; optional line items exist on a higher plan).
- Quote approvals: https://help.getjobber.com/en/articles/quote-approvals/ (client opens the quote in client hub from an email or text link; Approve, or Approve and Pay Deposit; signature only if switched on; Request Changes only if switched on and then the quote is hidden until revised; manual approval under More; automatic confirmation email; admins notified; changing the total, deposit or lines of an approved quote removes the signature; "Convert to Job" is a button).
- Earlier fetches, kept in the older research: Request basics, Deposits on quotes, Sales pipeline (https://help.getjobber.com/en/articles/request-basics/, `/deposits-on-quotes/`, `/sales-pipeline/`).

---

## 1. In plain words (answer yes or no to each part)

### What a request is

A **request** is a message from someone who is not yet your customer: "can you do my Christmas lights", "my zone 6 is dead". It arrives from the booking form (when the service is quoted, or no day is open) or from the contact form. It sits in a list called **Requests** and is **not a customer, not a job and not a schedule item**. Spam never becomes a customer because nothing is made until Ryan chooses.

Its three states, as in the prototype: **New** (nobody has opened it), **Seen** (someone opened it or wrote a note), **Archived** (Ryan chose a reason: Spam, Question answered, Not a fit, Duplicate). Nothing is "accepted".

Ryan has two ways to move a request on, both asking "What is this for?" first:
- **Create job**, for a service with a price in your catalogue (a repair visit, a Rachio install). It adds the person as a customer and makes a job with no day, ready to schedule.
- **Send a quote**, for a service with no price (installation, Christmas lights, the larger repair). It adds the person as a customer and makes a **Draft quote** to price. No job is made.

Either way the request **leaves the Requests list** and its words and photos go with it. Its old address opens a plain page: "This request became a job" or "This request became a quote".

### What a quote is

A **quote** is its own record with its own number (Q-2026-0007), its own page and its own list (**Quotes**, after Requests in the left menu). It holds the lines and prices, and an optional deposit. **A job is made only when the customer approves it**, so you never have a job that will never happen to archive (your Nov 22 rule).

Its life, in the prototype's exact words:

| Word | Meaning |
|---|---|
| **Draft** | Ryan is pricing it. Nothing has gone to the customer. Lines can change. |
| **Sent** | The customer has the link. Lines are locked. |
| **Approved** | The customer approved (or Ryan marked it approved after a call). **The job is made at this moment.** |
| **Declined** | The customer declined. No job. |
| **Replaced** | Ryan pressed Revise. The old quote is Replaced and the new one is its own Draft with a new number. |
| **Archived** | Ryan archived it with a reason (No answer, Not a fit, Duplicate). The request it came from is archived with the same reason. |

**Where the prototype and Jobber differ, and my recommendation**

| | Jobber | Prototype | Recommendation |
|---|---|---|---|
| Quote words | Draft, Awaiting Response, Changes Requested, Approved, Converted, Archived | Draft, Sent, Approved, Declined, Replaced, Archived | Keep the prototype's. "Sent" matches Invoice sent; Converted is not needed because approval makes the job; Declined is a real fact Jobber lacks. |
| Customer asks for changes | A Request Changes button (only if switched on) | Not there. Approve, Decline, Text Ryan, Call Ryan | Keep the prototype's. A changes-requested state is one more thing to manage; Text Ryan covers it. |
| Signature | Optional drawn or typed name | None; the approval is recorded with the time and the number | Keep none for now; add a typed name later if wanted. |
| Expiry | Not covered by Jobber's page | None | Keep none. An expiry is a promise nobody has decided. |
| Making the job | A button, Convert to Job | Automatic at approval | Keep automatic. One less thing to forget. |
| Reminders | Can run automatically on higher plans | Only when Ryan presses Remind, once a day | Keep Ryan's button (your invoice rule). |
| Optional line items | Customer picks among alternatives | None | Leave out. |
| Deposit | Optional, percent or dollars, paid at approval | Optional, empty by default, dollars or percent, frozen as dollars, paid by card at approval or recorded by hand | Keep the prototype's. |

### What the customer sees and can do

They get a text or email with a link to a page that shows the quote in plain words (the lines and prices, the total, a deposit line only if one was set). They can **Approve** (it reads "Approve and pay $300" when there is a deposit and opens Stripe's card page; the quote counts only when the payment goes through), **Decline** (asks first), **Text Ryan** or **Call Ryan**. After approving with no deposit they may press an optional "Add a card". They never see the words job, line or stage. If Ryan revised or archived the quote, the old link opens a page that says so.

### What the office does

Reads **Requests**; opens one; Creates a job, Sends a quote or Archives. Prices a Draft quote on the quote's own page, optionally sets a deposit, presses **Send a quote**. Can press **Remind** (once a day), **Revise**, **Mark approved** (after a call, recording how a deposit was paid) or **Archive**. After approval the quote stays frozen and any price change is made on the job, and Ryan may tell the customer the new total (no second approval). Home shows "2 new requests" and one "Quote waiting" row per quote that is Sent and undecided. Ctrl/Cmd+K finds requests (New and Seen) and quotes by number, name or street. A tech sees none of the requests; see section 3.

### What is sent to the customer, and when

Every message is named below. **NEW** means no automatic message of that kind exists today. Messages Ryan sends by pressing a button are marked **button**.

| # | Message | When | Automatic? | NEW? |
|---|---|---|---|---|
| 1 | **Request received** | **No message.** The thank-you screen says "Thanks. We've got your request." and nothing is sent (decision 2). | none | not built |
| 2 | **Quote** (text or email, with the link) | when Ryan presses Send the quote | button | NEW kind |
| 3 | **Quote reminder** | when Ryan presses Remind | button | NEW kind |
| 4 | **Quote approved** (one short text or email by the customer's preference, facts only; says the deposit was received when there was one, then how the day comes) | the moment the customer approves; or after Mark approved, if Ryan chose "tell Beth" | **automatic** after the customer's own tap, through the existing queue (consent, practice mode and `TEXTS_PAUSED` apply) | NEW, **yes** (decision 3) |
| 5 | **Quote declined** | **No message** to the customer (decision 3). Ryan is told. | none | not built |
| 6 | **Receipt for a deposit** | when the deposit is paid | automatic | existing `receipt` kind, not new |
| 7 | **New total** (job price changed after approval) | when Ryan presses Tell | button | NEW kind |
| 8 | **To you:** a request came in; a quote was approved or declined | at once | automatic, staff only: **a Home row and an email** to owners and admins (decision 4). **No text** to staff; a phone notification comes later with the native app. | the contact form's email to Ryan exists today and stays |

The text words already exist in `src/lib/portal/quote-words.ts` (not wired). Nothing promises a time, a refund or a guarantee.

---

## 2. How it fits what exists, and the one recommended model

**What exists today.** A quote is two dates on a job: `job.quote_sent_on` and `job.quote_accepted_on` (`src/db/schema.ts`). `stageOf` (`src/lib/jobs/stage.ts`) reads "Needs a quote" and "Quote sent" from them. `jobs.create` with `needsQuote` makes a customer, property and a job with one unpriced line and the event `job.requested`. **Nothing ever sets the two dates**; there is no quote document, no customer page, no way to approve, and no place for a request to land. The contact form (`src/app/api/contact/route.ts`) only emails Ryan. The booking handler (`src/api/v1/bookings/create.ts`) refuses a quoted service ("not-bookable") and a day that is not on offer ("That day is not one of the days on offer"), and has no request to fall back on.

**What changed since the first research.** The Nov 20 research recommended "job first": make the job when Ryan accepts the request, and freeze the lines into a quote on the job. On Nov 22 you replaced it: a quote is its own record and the job is made only at approval. The reviewed prototype is built that way, and the stages "Needs a quote" and "Quote sent" are now **quote** words (Draft, Sent), not job stages. This document follows the prototype.

### Recommended model (one)

**Three new tables: `request`, `request_photo` and `quote`. A quote holds its own lines, frozen when sent, exactly the way `invoice` does. A job is created, once, from an approved quote.** Reasons:

1. It is the prototype you reviewed, so the screens and the data agree.
2. It copies a pattern the code already trusts: `invoice` (frozen `lines` jsonb, unique number per organization, a signed link for one record, an atomic claim so a double tap acts once as `markPassActive` does).
3. It is Jobber's order (quote first, job made from it) and it answers the one pitfall the research found: every complaint about quote-to-job lives in the copy step, so the quote is frozen when sent and the job is built once from that frozen copy.
4. A job exists only for work that was sold, so Jobs never fills with jobs that will not happen.

Staying on the job (two dates and the job's own lines) is rejected: it needs a job before anyone has said yes, which is what you ruled out, and it has no place to hold a number, a link, a decision or a revision.

### What happens to jobs that are "Needs a quote" or "Quote sent" today

All changes are additive; nothing is deleted or rewritten.
1. First a **read-only count** on the practice copy and on production: how many jobs read `needs-a-quote` or `quoted`. Because nothing writes `quote_sent_on`, I expect "Quote sent" to be zero and "Needs a quote" to be only jobs the office made with `needsQuote`. This is **unverified** until the count is run.
2. The migration adds an **optional `quote.job_id`**. For each such job a backfill makes **one Draft quote** (lines copied, customer and property carried, `job_id` set to the existing job, a note "Created from an existing job"). The job is left as it is.
3. When a quote has a `job_id` already, approval **attaches to that job** (sets `sold_on`, `quote_accepted_on`, `quote_id`) instead of making a new one. It also cancels the job's old unpriced lines and copies the quote's frozen lines onto it, so the job carries the prices the customer agreed to (the first draft of this document said it copies nothing, which would have lost the price). Until then the job keeps reading Needs a quote, so no screen changes for it.
4. New jobs never enter those two stages. `stageOf` keeps its two branches for old rows until none remain, then they are removed in a later cleanup. (`stageOf` also needs the existing defect fixed: it returns Done for a job whose only visit is a finished consultation before it reads the unsold stages. That is only relevant to old rows.)
5. `jobs.create` with `needsQuote` stays working for the office until the Quotes screens go live, then the New job sheet's "Add and send a quote" calls `quotes.create` instead and `needsQuote` is retired in a later push.

---

## 3. Tables and fields

Row style follows `docs/DATA_MODEL.md`: **field | where it lives | who sets it | every surface that shows it.** `Show` lists the screens, messages and APIs. All money is whole dollars, as in the rest of the model. Every table has `organization_id` and every query scopes by it.

### request

| Field | Where it lives | Who sets it | Shown by |
|---|---|---|---|
| id, organization_id | `request` | `requests.create` | URL `/admin/requests?request=<id>`; Requests list; Cmd+K |
| first_name, last_name, phone, email | `request` (the person's own contact; **no customer is touched**) | the form (`requests.create`) | Request page (Contact card, name), Requests list, Cmd+K, Home row |
| contact (`text`, `email`, `both`) | `request.contact` | form | Request page band "Reach by"; carried to the customer on conversion |
| street, town, zip | `request` as typed (town checked against the six, zip as in the booking form) | form | list "Town", page band "Where" |
| service_key (nullable), service_name | `request`; the catalogue service asked for, empty for a plain question | form | list "Asked for", page band, convert sheet default |
| words (max 2,000) | `request.words`, kept exactly | form | page "What <first> wrote"; becomes the first note of the job or quote |
| source (`booking-quote`, `contact-form`) | `request.source` | handler (from the caller) | list; Reports (later) |
| received_at | `request` | handler | list "Came in", band |
| seen_at | `request.seen_at` | first staff open (`requests.markSeen`) or a note | pill New/Seen; Home count |
| archived_at, archive_reason | `request` | `requests.archive`, or a quote's archive | pill Archived; list; page notice |
| became_job_id, became_quote_id, customer_id | `request` (plain text, **no foreign key**, like `event`) | `requests.createJob`, `requests.sendQuote` | "This request became a job/quote" page; the job's and quote's "From the request" |
| state | **not stored.** New / Seen / Archived is read: archived wins, then seen. A request with `became_job_id` leaves the list; one with `became_quote_id` leaves it unless archived (the quote was archived) | derived (`stateOf`) | pill, list filter, rail badge (count of New), Home |

### request_photo

Same shape as `photo` without a visit, job or customer: `id, request_id, organization_id, blob_key, content_type, bytes, added_by, created_at, deleted_at`. The files live in the same private Vercel Blob store and are read only through the existing `/api/photos` rule extended to requests. Upload is a client upload like visit photos, with one change: the form submits first, the server returns a short signed token bound to the new request id, then the browser uploads, so a stranger can never write to the store without a request. Same limits (JPEG, PNG, HEIC, WebP; 10 MB; 30 per request). On conversion the files are **linked** to the job or quote ("From the request"), not copied. Shown by: Request page Photos, the quote page, the job's photo group.

### quote

| Field | Where it lives | Who sets it | Shown by |
|---|---|---|---|
| id, organization_id, customer_id, property_id | `quote` | `quotes.create` (from a request, or by hand) | quote page; customer page's Quotes card; Quotes list |
| number | `quote.number`, `Q-2026-0007`: the year the Draft was made and a four-digit count, **unique per organization** (`quote_org_number_unique`), taken when the Draft is made and kept by a Replaced or Archived quote; next number is the organization's highest of that year plus one, with one retry on a conflict, copying `nextInvoiceNumber` | `quotes.create` | page title, list chip, Cmd+K ("0005" also finds it), the text and email subject, the customer page (`/quote/<number>`), the invoice and job notes |
| request_id (nullable), job_id (nullable until approved), created_by (email) | `quote` | create / approve | "From the request" and "Job" chips; tech scope; history |
| service_name (`service`) | `quote.service_name` | create; **Change service** on a Draft that is not a revision | page, list, messages ("Christmas lights at 33 Aspen Ct") |
| words | `quote.words` (copied from the request) | create | page "What they asked", first note |
| lines | `quote.lines` jsonb: `[{ id, name, description, quantity, unit_price, taxable }]`, editable while Draft, **frozen when sent** (a copy, as `invoice.lines`); no line is canceled on a quote (cancel is a job thing) | `quotes.updateLines`; `quotes.send` freezes | quote editor; customer quote page ("What it includes"); the job's lines at approval |
| amount, tax, total | `quote` whole dollars: lines added up, sales tax per line rounded per line (`src/lib/jobs/tax.ts`; 0 while `collectsSalesTax` is off, so identical to the prototype today), and their sum. A Draft reads its lines; Sent fixes the three | `quotes.send` | band Total tile, list Amount, customer page total, messages |
| deposit_amount (null = none), deposit_percent (display only), deposit_payment_id | `quote`; typed as dollars or percent, **frozen as dollars at send**, more than $0 and not more than the total; the payment row that paid it (no foreign key) | Draft editor; payment webhook or `quotes.markApproved` | quote page Deposit; customer page deposit line and button; the job's payments; the final invoice credits it as "Payments received" |
| created_on, sent_on, sent_via (`text`, `email`, `both`, `none`) | `quote` | create, send | band, list "Sent" with age |
| decided_on, outcome (`approved`, `declined`), decided_by (`customer` or the person's email) | `quote` | `quotes.approve`, `quotes.decline`, `quotes.markApproved` | pill, list, Home, history |
| replaced_by_quote_id, replaces_quote_id | `quote` | `quotes.revise` | "Earlier quotes" list, Replaced pill, customer page "replaced" state |
| archived_at, archive_reason | `quote` | `quotes.archive` | pill, notice, the request's own archive |
| reminders | **not a column.** `quote.reminded` events (time, channel) are the record; "once a day" is read from them | `quotes.remind` | page Reminders, Remind button off for the day |
| status | **not stored.** Draft: no `sent_on`; Sent: `sent_on` and nothing below; Approved/Declined: `outcome`; Replaced: `replaced_by_quote_id`; Archived: `archived_at` (archived wins) | derived (`quoteStateOf`, one function the list, tabs, rail, Home, API and search all use) | everywhere |
| Stripe fields | `stripe_checkout_session_id`, `stripe_payment_intent_id` (as on `invoice`) | `quotes.startDeposit`, webhook | none (internal) |

### Job and line changes (additive)

- `job.quote_id` nullable text, no foreign key. `job.source` keeps its values (`site` when the quote came from a request or the site, `office` by hand). `sold_on`, `quote_sent_on` and `quote_accepted_on` are **set from the quote** at approval so `stageOf` still reads the job correctly (Open). No other job column.
- At approval the quote's frozen lines are copied **once** into `line_item` rows (the same insert `insertLines` uses). The quote is never edited after.
- **Money after approval:** the job's total is its non-canceled lines. A price change is made on the job by the existing line handlers; the quote stays frozen and reads "Total when approved". "Tell the customer" is the one new message (row 7 above).

### Numbering, tax, money in one place

Quote number `Q-<year>-<count>` as above. Tax per line exactly as the invoice. A quote carries a total and a deposit, never a money word: the money words stay Paid, Unpaid, Invoice sent, Past due, Failed, Refunded.

### The signed customer link

Same pattern as the invoice pay link (`payUrl`, `signToken("invoice-pay", id)` in `src/lib/messaging/tokens.ts`; `own-invoice` in `callApi`; page `src/app/(checkout)/pay/`): add purpose `"quote"`, `quoteUrl(origin, quoteId) = <origin>/quote/<number>?token=<signed id>`, a public page bound to exactly one quote, and a new gate `checkout: "own-quote"` so that visitor can call only `quotes.view`, `quotes.approve`, `quotes.decline`, `quotes.startDeposit`, `quotes.startCardSave` for that one quote. The link has no expiry, like the pay link, and says what happened if the quote was Replaced or Archived ("old link" page in the prototype). GA4 never sees the token (the existing `analytics-url.ts` rule is extended).

### Events

`EVENT_ABOUT` (`src/lib/events/kinds.ts`) gains `request` and `quote`. New kinds: `request.received`, `request.seen`, `request.archived` (detail: reason), `request.became-job`, `request.became-quote`, `quote.created`, `quote.service-changed`, `quote.sent` (detail: channel, total, deposit), `quote.reminded`, `quote.revised`, `quote.approved` (detail: by, deposit), `quote.declined`, `quote.archived` (detail: reason). The job gets `job.sold` with `detail.quote` at approval and `job.requested` is kept only for old rows. Notes reuse `note`. A tech's event filter keeps showing only note, `job.sold`, `pass.*`, `visit.*`, so none of the new kinds reach a tech by default.

### Who sees what (tech scope, `docs/plans/2026-12-02-tech-scope.md`)

- **Requests: a tech sees none** (`tech: "deny"`). The rail item, the Home rows and the Cmd+K group are hidden for a tech.
- **Quotes: a tech sees only quotes they made** (`quote.created_by` is their email) and may create and edit those under the same rule as a job they made. `loadVisibleScope` today reads "made by me" from the first `job.sold` or `job.requested` event; a job made by a customer's approval would not name the tech. **Change:** a job whose `job.quote_id` points at a quote the tech created is theirs too (one extra lookup in `loadVisibleScope`). This is the prototype's `createdBy` rule.
- A tech never sees the contact phone on a quote's customer, as everywhere else.

### What Cmd+K finds

A **Requests** group: requests that are New or Seen (not archived, not become a job or quote, because the customer and job or quote are found by Cmd+K already), by name, street, phone digits, email or service; hidden for a tech. A **Quotes** group: every quote by number ("Q-2026-0005" or "0005"), customer name or street, with its status in the detail line. Both open in place on a screen with a record host (`SearchHit.kind` already has `quote`; `request` is added where missing).

### Home and the lists

- Home "2 new requests" (one row, oldest age, opens Requests filtered to New); "Quote waiting" per Sent quote with its age and Remind; a decided quote raises a dismissable row through `admin_alert` (`quote-decided`). A tech sees none.
- Rail badge on Requests: count of New. Rail badge on Quotes: count of Sent and undecided.
- Quotes list tiles and tabs read from the same derived status (All, Draft, Sent, Approved, Declined, Replaced, Archived); close rate is a derived figure with no stored field.

---

## 4. Handlers

Registered in `src/api/v1` so OpenAPI and MCP get them. Scope names are the existing ones (`read`, `collect`, `write`, `admin`); a tech policy is stated where it differs.

| Handler | Scope | Who may call | Notes |
|---|---|---|---|
| `requests.create` | public (booking/contact visitor) or `write` | the anonymous checkout visitor, an API key (future agent), staff | the only public write. Brakes below. |
| `requests.list`, `requests.get` | `read` | office, admin keys | `read` keys see contact fields; tech: deny |
| `requests.markSeen` | `write` | staff | idempotent; a failed write never blocks opening (`recordEventSafe`) |
| `requests.createJob` | `write` | staff | **not built in the first backend pull request** (a priced catalogue service can start a quote the same way). Needs a catalogue service with a price (or "Something else" with a name and no price is refused here: use quote); makes/finds customer, property, job, lines, one `request.became-job` |
| `requests.sendQuote` | `write` | staff | makes/finds customer and property and a Draft quote with the service line; one `request.became-quote`; nothing is sent |
| `requests.archive` | `write` | staff | reason from the four |
| `quotes.create` | `write` | staff, tech for their own | by hand (New quote sheet, New job "Add and send a quote"); no request |
| `quotes.list`, `quotes.get` | `read` | office; tech: only their own | |
| `quotes.updateLines`, `quotes.setDeposit`, `quotes.changeService` | `write` | staff | Draft only |
| `quotes.send` | `write` | staff | freezes lines, tax, deposit; sets `sent_on`; queues message 2 (or none with "Send without telling") |
| `quotes.remind` | `write` | staff | Sent only; once per day per quote; queues message 3 |
| `quotes.revise` | `write` | staff | Sent only; old becomes Replaced; new Draft with new number, same lines and deposit |
| `quotes.markApproved` | `write` | staff | Sent only; optional deposit `{ how: check/cash/venmo, reference }` recorded through `recordPaymentRow`; optional tell |
| `quotes.archive` | `write` | staff | Draft, Sent or Declined, or Approved once its job is canceled (Dec 29 2026); archives the request it came from with the same reason |
| `quotes.view` | `own-quote` | the customer's link | returns the customer-words view only (no job, line, stage words, no staff data) |
| `quotes.approve` | `own-quote` | the customer's link | no deposit: approves at once. With a deposit: **refused here**, the webhook approves |
| `quotes.decline` | `own-quote` | the customer's link | Sent only; message 5 |
| `quotes.startDeposit` | `own-quote` | the customer's link | Stripe Checkout Session in `payment` mode for exactly `deposit_amount`, card only, Stripe's own unticked "save" box (`saved_payment_method_options.payment_method_save`), metadata `{ purpose: "quote", quoteId }`, as `startBillPayment` does for invoices |
| `quotes.startCardSave` | `own-quote` | the customer's link, after approval | Stripe `setup` mode; optional; never part of Approve |
| `quotes.tellPrice` | `write` | staff | button; queues message 7; or records "kept without telling" |

### States and allowed transitions

| From | To | By | Rule |
|---|---|---|---|
| (none) | Draft | `quotes.create`, `requests.sendQuote` | a number is taken; the customer exists |
| Draft | Sent | `quotes.send` | at least one line priced; deposit valid |
| Draft, Sent, Declined | Archived | `quotes.archive` | a reason; request archived too |
| Sent | Approved | customer tap (no deposit), payment webhook (deposit), or `quotes.markApproved` | one atomic update `where sent_on is not null and outcome is null and replaced_by is null and archived_at is null`; makes the job in the same transaction |
| Sent | Declined | customer | no job |
| Sent | Replaced | `quotes.revise` | new Draft |
| Approved, Replaced, Archived | anything | nobody | refused; Declined may still be Archived, and Approved once its job is canceled |
| (request) New or Seen | job or quote made, or Archived | staff | the request leaves the list; a quote archive brings it back as Archived |

### Idempotency and races

- Every write accepts the existing `Idempotency-Key`; `quotes.approve`, `quotes.decline` and the webhook are idempotent on the atomic claim, so a double tap or a replayed webhook approves once and makes one job.
- A deposit paid at the same moment Ryan revises, archives or the customer declines: the money lands as a payment row against the customer with no job (money is a record), Home raises a row "Deposit received on a quote that is no longer open", and Ryan refunds by hand. Never an automatic refund.
- Two quotes made at once get different numbers (unique index plus one retry).
- `requests.createJob`/`sendQuote` called twice for one request return the same job or quote.

### What is refused

Approve, Decline or Remind on anything but Sent; editing lines on anything but Draft; Send with no priced line or a deposit above the total or not whole dollars; a public `requests.create` that fails the guards below; Create job for a service with no catalogue price; Cancel of a job that holds a deposit ("This job has a payment. Refund it first." already exists); any `own-quote` call for another quote.

### Who may create a request (public, booking and agents)

`requests.create` runs as the anonymous `public` principal under the same brakes as `bookings.create`: per-address and per-email limits in `callApi`, the MX lookup (`emailDomainReachable`), a hidden field that must stay empty (a post that fails it is not stored), the six-town or ZIP check, and a count in the database of **requests per email and per address per hour** (suggest 3 each, copying `MAX_BOOKINGS_PER_*`). A future agent calls the same handler through the public MCP the build plan lists for Stage 2 step 5, with the same brakes and no extra power: it can only add a request, never read one.

**What lands as a request, from the booking handler:** a service the catalogue marks quote-only (Christmas lights, larger sprinkler repair), "Something else", and "no day is open" (today `bookings.create` returns "not on offer" and loses the person). The form's quote path calls `requests.create` with `source: "booking-quote"`. This changes the booking form's last step only; the booking handler itself is not changed.

---

## 5. The contact form

**Decided (decision 1):** the contact form keeps emailing Ryan exactly as it does and also saves a request. A request is held outside Customers and Jobs, so it keeps your Nov 18 rule (a form post is unknown until a person reads it; spam never makes a customer) and gives Ryan a place Home and Cmd+K can show. The email stays as the alert, and a failure to save never stops it. The same brakes as the form has today apply (the required fields), plus a hidden field that must stay empty, a mail-server check on the email, and a count in the database: **3 requests per email and 3 per street address in any hour** (the same numbers as bookings). A form post over a cap still emails Ryan and is not saved.

---

## 6. Decisions (Hannah, Dec 8 2026)

The prototype already settles: the six states, Create job and Send a quote, one quote per Draft with a number, a job made only at approval, no expiry, no signature, no Request Changes, reminders by button, a deposit that is optional and empty by default, the optional Add a card after approval, no refund words.

1. **The website contact form keeps emailing Ryan and also saves a request.** The request is held in Requests, outside Customers, until a person acts.
2. **No automatic "we've got your request" email.** The thank-you screen only.
3. **An automatic confirmation when the customer approves a quote:** one short text or email by their preference, facts only, through the existing queue (consent, practice mode and `TEXTS_PAUSED` apply). **No message on decline.**
4. **Staff are not texted about requests or quotes.** A Home row and an email to owners and admins now; a phone notification later, when the native app exists. (The existing staff text when a customer cancels or moves a visit is not touched.)
5. **Starting a quote from a request adds the person to Customers right then** (a Draft needs a customer for its page, link and history).
6. **Quote numbers are Q-2026-0007:** the year, then a running count per organization per year.
7. **A deposit paid on a quote already revised or archived is refunded by hand,** with a Home row telling Ryan. Nothing refunds automatically.
8. **A tech may create a quote and sees only the quotes they made** (the tech-scope model).

**What the first backend pull request builds, and what it leaves out.** It builds requests, quotes, the signed customer link, approval making the job, the messages and Home rows above, the contact form and booking fallbacks, search by number and the tech scope. **Deposits are left out of it** (the Stripe deposit page, its webhook, `quotes.startDeposit`, `quotes.startCardSave`, the by-hand deposit and the "deposit paid after revise" Home row from decision 7): they need money movement and are their own pull request (build step 6). Until then a quote has no deposit field and the customer's page never offers one. **Request photos** are stored in the table but the upload (the token route) is also left for the screens pull request; the `request_photo` table is empty.

**Deposits, built Dec 17 2026 (branch `quote-deposits`, migration 0037, build step 6).** `quotes.setDeposit`, the freeze at send, `quotes.startDeposit`, the webhook branch `purpose: "quote"`, the by-hand deposit on `quotes.markApproved` and the decision-7 Home row are built as this document describes, with these differences: (1) money is whole dollars, as everywhere, so a deposit is whole dollars; (2) `quotes.finishDeposit` is new: the customer's return from Stripe's page reads the session and does the webhook's work at once, so a customer back before the webhook sees Approved; (3) one live Checkout Session per quote, and Revise, Archive, Decline and Mark approved close the one held, as canceling an invoice does; (4) the by-hand deposit is recorded only by the call that approves the quote (a repeat records nothing), through the same path as `payments.record`; (5) `quotes.startCardSave` ("Add your card") is NOT built: the sentence about how a saved card may be used is still the owner's to write. `docs/DATA_MODEL.md` has the rows.

---

## 7. Build order, in small pull requests

Each PR carries its tests and its `docs/DATA_MODEL.md` rows, is additive, and ships nothing visible. Everything customer-facing stays **off** behind one flag (`REQUESTS_QUOTES=on`, same pattern as `SEASON_PASS_CHECKOUT`) until you say. The migration goes out first with no code reading it, then writers, then screens (the existing rule for pushed branches).

1. **Migration and pure rules.** `request`, `request_photo`, `quote` tables, `job.quote_id`, the unique indexes; `quoteStateOf`, `stateOf`, `depositOf`, numbering and the transition table as pure functions. Tests: every state from facts, number format and uniqueness, deposit limits, transitions refused.
2. **Requests writers.** `requests.create` with the brakes, `markSeen`, `archive`; the photo token route. Tests: spam guard, caps, MX, honeypot stores nothing, idempotent, public caller cannot read.
3. **Request to job or quote.** `createJob`, `sendQuote`, customer and property reuse by address and email, request leaves the list, photos linked. Tests: priced vs unpriced, same request twice, match and "add as new".
4. **Quote editing and send.** `quotes.create/list/get/updateLines/setDeposit/changeService/send/revise/archive`, the freeze, tax per line, numbering race. Tests: frozen lines never change, revise numbers, archive also archives the request.
5. **Customer link and approval.** Token, `own-quote` gate, `quotes.view/approve/decline`, approval creating the job and lines atomically, `markApproved`, events, tech scope change in `loadVisibleScope`. Tests: double approve makes one job, replaced and archived links, customer words only, a tech's scope.
6. **Deposit.** `startDeposit`, `startCardSave`, webhook branch `purpose: "quote"`, payment row on the job, invoice credit via existing "Payments received". Tests: closed card page approves nothing, replay is idempotent, paid-after-revise becomes a row plus a Home alert.
7. **Messages and alerts.** The new kinds, rendered from `quote-words.ts`, Home rows, the staff email, Remind once a day (decisions 2, 3 and 4: no request-received email, no decline message, no staff text). Tests: words contain no "job", "line" or "stage", no promised time, one question mark rule, transactional kinds.
8. **Backfill, done lazily in code, not in the migration** (the migration is additive only, and a number cannot be chosen in plain SQL without a race): `quotes.createFromJob` makes the one Draft quote for an existing Needs a quote job when the office asks for it, once (a second call answers the same quote). The read-only count is still run first. Tests: no row deleted, job unchanged, approval attaches to the existing job.
9. **Screens** (Stage 3 and 4 of the build plan): Requests, Request page, Quotes, Quote page, Home rows, Cmd+K groups, the customer's quote page, the price-change "Tell" dialog and `quotes.tellPrice`; the booking form's quote path and the contact form wired last.

**Stays off until you say:** the customer-facing screens and links (the quote page is not wired in the backend pull request); the backfill; the "Tell the customer" message. The contact form saving a request and the booking handler's request path are on in the backend pull request (decision 1), the booking form itself staying behind its own off flag. **Never built without your words:** refund terms, a quote expiry, how a saved card may be used (the sentence is yours to write and goes in the Terms).
