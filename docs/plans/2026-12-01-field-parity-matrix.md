# Field app and office: the parity matrix

Date: Dec 1 2026. Status (Dec 2 2026, the final pass, PR `field-final` into `field-design-2`): every row of section 3 has a Status column. **89 closed, 18 open** of 107 (note: with the decided two-place bar a tech cannot reach "+" or search from the bar, so rows J1 to J9, Q1 and N2 are closed for an admin and wait on Hannah's decision for a tech; see the flows doc); the open ones are listed in section 7 with the new words that need Hannah's yes. The audit below is as written on Dec 1 (no code had changed then). Why: Hannah found the field app's "Send a quote" was a toy next to the office's quote and asked "what else is missed?" Her rule: ONE app, same data, same words, same states. The only differences between roles are that a tech sees only their own schedule, and Settings, People and roles, API keys and Reports are admin-only (`docs/ROLES.md`). Everything else both can do, on a phone, fast, one-handed.

What I read and looked at:

- **Office:** the admin walkthrough and Admin stories (Jobs grid, Job page, Records as pages and `-phone` stories, Requests, Quotes, Customer page, Invoices, Confirmations, Navigation, Schedule, Home), `quote-model.ts`, `QuoteDialogs.tsx`, `NewJob*.tsx`, `CustomerPicker.tsx`, `collect.ts`, `visit-bar-model.ts`, `record-page-model.ts`, `confirm-copy.ts`, `MessageDialog.tsx`, `request-model.ts`, `checklists.ts`.
- **Field:** PR 245 head (`origin/field-design-2`, merge commit 1d873ff1: it adds `NotDoneSheet`, which `review-prototypes` does not have yet), every file in `src/components/blocks/field/` and `src/app/(admin)/admin/_screens/field/`, and the docs `2026-12-01-field-app-design.md`, `-field-flows.md`, `-field-jtbd.md`, `-field-teardown.md`, `docs/ROLES.md`.
- **Looked at in Storybook (own port 6038, from a worktree on `field-design-2`):** My day, At the visit with checklist, Paid (card on file), Book a job, Send a quote, and the office phone Customer page, Job page and Quote page. Plus the committed round-1 comparison screenshots in `docs/review/2026-12-01-field-design/`. Caveat: the browser pane would not give me a true 375 px frame (it reported 800 px wide), so the screens rendered at the phones' own `max-w-lg` column; layout, sizes and words are accurate, the exact 375 wrap is not verified. I could not open a second browser tab, so I borrowed the one open tab and put it back on its own URL.

Severity key: **B** blocker for a field person (the job cannot be done in the field, or the data would be wrong), **I** important (works around it on the office door or by phone, but it breaks "one app"), **N** nice.

---

## 1. Summary

**Counts (matrix rows in section 3): 107 rows: 24 blockers, 52 important, 14 nice, 17 fine as built (F).** Section 4 lists 12 invented words/states/flows, section 5 lists 16 consistency findings.

**The shape of the problem.** The field app rebuilt four office flows as short sheets (Book a job, Send a quote, New customer, Collect) and left everything else of the office out or hidden. The office already has a phone layout for every record (the `-phone` stories: Job page, Customer page, Quote page, Requests, Invoices, Jobs grid) and `RecordPagesTech` proves a tech persona exists on them. The cheapest, most consistent fix is not more field sheets: it is to make the field shell the office's phone shell with My day and the visit as its first tab, and open the office's own pages from every list.

**Top 10 blockers**

1. **Send a quote is a toy.** One service plus free "Line / Amount" rows. Missing against the office: line description and quantity, deposit as dollars or percent (field has an On/Off switch with a fixed amount and no way to type one), send by Both, the exact-words preview, Draft / Sent / Approved / Declined / Replaced / Archived states and every action on them (reminder, revise, mark approved by hand, archive, change service, price change after approval), the customer's words and photos, a design-visit install quote, and drafts that survive a dropped signal. Rows Q1 to Q12.
2. **Book a job cannot book most jobs.** Three hardcoded services, no Season Pass, no zones (the price follows zones), no minutes, no person, no price or "Quote later" branch (the office sends an unpriced service to a quote instead), no notes, no photos, no "No day yet", new customer is name, mobile and street only (office: first and last, town, phone, email, access note). Rows J1 to J8.
3. **Collect cannot type an amount.** The sheet says "The amount is never typed here". A repair is "$145 visit + $145 an hour", the office's `collectPlan` has `needsAmount` for a visit nothing has priced, and ROLES says a tech may change a price. A repair visit that ends at $290 has no way to be charged correctly. Rows C1, C2.
4. **Customers tab is a dead end.** A searchable list whose rows open nothing. No customer page (contact, property, card, jobs, messages, history, consent), no edit, no Do not service, no Send a message. Rows K1 to K6.
5. **Jobs list is a dead end, and Quotes, Invoices, Reports, Settings rows do nothing.** More lists them; `FieldApp` wires only Jobs (opens a list, rows inert) and the hidden Inbox. No job page means no lines, no add line, no invoice, no refund, no history, no photos across visits. Rows G1 to G7, M1.
6. **No Requests.** New web leads (booking-form quote requests, contact form) are the top of the funnel: seen, matched to a customer, converted to a quote or a job, archived with a reason. Nothing in the field. Rows R1 to R4.
7. **Schedule is read-only and the visit cannot be changed.** Week rows open nothing (a tech cannot read tomorrow's gate code or access note), no Move, no Unscheduled list (a Not done visit sent "Later" lands there and nobody can place it from a phone), no Reorder stops, no people picker data for Ryan (fixture has one person). Rows S1 to S6.
8. **No Undo done, no Cancel, no Edit, no Refund on a visit.** Mark done is one tap on a pinned bar and leads to a payment screen with no way back; the office has Undo done (until a payment exists), Cancel visit/job, Edit, Refund. ROLES (Dec 1) says a tech does all of these. Rows V4 to V9.
9. **The tech role is still the old one in the code.** `visitBar(..., access "collect")` gives a tech only Mark done, On my way, Collect and Undo done; the API gives a tech `read` and `collect` only; admin pages pass `readOnly` for a tech. ROLES.md (Dec 1: "they can do it all") is ahead of the code and the field app is ahead of both. Row X1.
10. **Texting leaves the app and is not recorded.** The visit's "Text" opens the phone's own Messages (`sms:`), so the message goes from the person's own number and never reaches Notes and history, the customer's Messages block or delivery status. The office's Send a message is logged, previewed, counted (160) and carries the opt-out line on a first text. Rows T1 to T3.

Also blockers: the customer-facing side of a quote at the door (decision 4 of the design doc, still open: no in-person approval path and no "Mark approved by hand") row Q10, and unsynced writes (offline: only a banner exists, no outbox model for Book / Quote / Collect) row O1.

---

## 2. Data the field person creates: does each flow write what the office writes?

| Data | Office creates it by | Field flow | Same? |
|---|---|---|---|
| Customer | New job / New quote sheet: first, last, street, town, phone, email (required when a confirmation goes by email), access note; Edit details (contact by, marketing consent) | New customer: name, mobile, street | **No.** One "name" field (first and last are separate records), no town (the ZIP/town decides the area and the booking), no email (the confirmation and the receipt go by email), no access note, no contact preference. The 555 numbers in fixtures ring nowhere. |
| Property | Part of New customer; `properties.update` (zones, controller, backflow, gate code, must be home, access note, contact, notes) | Read-only facts on the visit | **No edit.** |
| Job | New job (`createVisit` with `serviceKey`, zones, minutes, person, price, notes) or approval of a quote | Book a job: customer, service, day | **Partial**, see J rows. |
| Visit | Same | Same | Partial. Field cannot make a no-day visit, cannot set a time (`DayCalendar` offers times; the sheet's `timesFor` is `OFFICE_STARTS`), person or minutes. |
| Line items | `lines.add/update/cancel`; quote lines with description and quantity | One base line (the service price) plus name and amount lines | **No**: no description, no quantity, no edit, no cancel after send, no tax (office taxes per line when the billing switch is on). |
| Quote | Own record, own number (`Q-2026-0007`), frozen on send, job made only on approval | "Send a quote": no number shown, "Quote sent" pill and total only | **No** (Q rows). |
| Invoice | Done's "Send an invoice" (freezes lines, tax, due date, pay link, reminders) | Collect's "Send an invoice" row exists with the right words | **Yes for sending**; no list, no Remind, no cancel, no Past due (I rows). |
| Payment | `payments.record` (method, reference, amount up to what is unpaid), `payments.chargeCard`, Refund as a negative row | Card, check, venmo, cash with optional reference, whole amount only | **Partial**: no partial amount, no refund, no typed price. |
| Note | `events.note` (up to 2,000 characters), shown in Notes and history with who and when | "Add a note" under the visit; the saved note is appended locally; no history list | **Writes yes, reads no**: the tech never sees the visit's history, earlier notes by Ryan or the customer's words. |
| Photo | `photos.add` (client upload, 10 MB, JPEG/PNG/HEIC/WebP, 30 per visit; staff photo "Show to customer" box) | `PhotoStrip` Add photo | **Add yes; Remove no, "Show to customer" no, per-job photos no.** |
| Event | Every action writes one `event` (dotted kind, who) | Prototype logs `console.info` only | n/a, but the list of events a field action must write is the office's list (below). |
| Customer text | Date set / moved, two weeks, day before, On my way, receipt, invoice, quote, free text | On my way, Book and text, Send by text, Collect (receipt) | Wording for On my way hardcodes "Ryan" (see N4). |

Events the field must write (same kinds as the office): `visit.scheduled`, `visit.moved`, `visit.not-done`, `visit.done` (Mark done), `visit.cancelled`, `payment.*` (record, charge, refund), `invoice.sent`, `job.sold`, `quote.sent` / `quote.approved`, `note`, `visit.photo_added`, `visit.photo_removed`, `text.sent` (On my way). The field flows' stories do not state any of them.

---

## 3. The matrix

Office screen ids are Storybook ids (title or story) or file names. Field ids: **FA** = Admin/Tech view/App, **AV** = At the visit, **MD** = My day, **MW** = My week, **PD** = Paid, **BL** = Tech view/Blocks/*, **AS** = App states.

### 3.1 My day, the visit, finishing it

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| V1 | Today list with the groups Past its window, Ahead, Done and money words | Home Today (`TodayVisits`, `today-model.ts`) | MD (Next stop, Past window, Day finished) | F | Same groups and words. Money strip (Today, Done, Ahead, Unpaid) not drawn: N. | closed: an admin's My day also has the money strip's four figures in one line (Today, Done, Ahead, Unpaid); a tech has none, by decision |
| V2 | Next stop lifted out with the way in, Directions, Call, Text | Home map + By person | MD `NextStopCard` | F | Keep. | closed |
| V3 | Open one visit: title, tiles (When, Who, Where, Total), status pills | Job page one visit (`admin-records-as-pages--job-page-shipped-phone`) | AV: street as title, customer and service under it, one chip | I | Title is the street; office titles a job by service ("Sprinkler repair, for Andrea Dalton"). Decide one title. No Total tile, no Who, no job link. Show Total and Unpaid on the visit. | closed: the street is the title, the customer (a link) and the service under it, the lines and total in What's included |
| V4 | Undo done (only until a payment row exists) | Job page More > Undo done | MISSING | B | Mark done is one press and leaves for Paid with no way back. Add Undo done in More on the done/paid-pending state, plus a 10 s Undo toast. | closed |
| V5 | Cancel a visit or a job (with Undo, texts the customer, refuses a job holding a payment) | `CancelVisitDialog`, `jobs.cancel`, Confirmations | MISSING | I | ROLES: tech may. One destructive row in More, same `ConfirmDialog` words. | closed |
| V6 | Edit visit (day, time, minutes, who, price, notes) | Job page Edit dialog | MISSING | I | Same dialog at phone size. | closed |
| V7 | Move (day, half-hour time, optional line, Move and text / Move without texting, 24-hour warning, Waiting on customer) | `MoveDialog` (`design/ScheduleDialog`) | Only after Not done (NotDoneSheet "Pick a new day") | I | Move from any scheduled visit, not only after Not done. Reuse the same dialog. | closed |
| V8 | Refund (a negative payment row; card via Stripe) | Job page More > Refund | MISSING | I | Under More on a paid visit. | closed |
| V9 | Customer confirmed (clears Waiting on customer) / Waiting on customer pill | Job page More, Schedule block | MISSING | N | Add the pill and the More item once Move exists. | open: the Waiting on customer pill is not drawn on the field visit (Customer confirmed is in More) |
| V10 | Not done (reason: Could not get in, No water on, Customer asked to wait, Something else; then Pick a new day or Later; Later puts it first on Unscheduled; pass visit back to the pass list) | `NotDoneDialog`, `not-done-flow.ts` | AV Not done, `NotDoneSheet` (PR 245 only) | F | Matches. Not merged to `review-prototypes` yet. "Something else" requires a note in both. | closed |
| V11 | Mark done on a LATE visit asks which day it was done | Confirmations ("Done on" calendar) | MISSING (My day only shows today) | N | Needed only when a past-day visit can be opened (S1). | closed |
| V12 | On my way: asks first, exact text shown, once per visit per day, only on the visit's day; "Start without texting" for a customer with no mobile | Job page; `VisitOnMyWay` | MD + AV sheet | I | Matches except: text hardcodes "Ryan" (N4); no "Start without texting"; no "only today" rule shown. | closed |
| V13 | Active state (On my way sent, "Active since 9:12 am") | Job page band, `job-active` pill | AV chip "Active" | F | OK. | closed |
| V14 | Skip (pass visit, late) | Job fixtures "late" footer | MISSING | N | With V11. | open: Skip for a late Season Pass visit is on the office's pass page only |
| V15 | What's included (the service description) | Job page | AV "What's included" | F | OK. | closed |
| V16 | Lines, Total, Paid, Unpaid under the lines | Job page "What's included" with totals (`lineTotalsOf`) | MISSING on the visit; money only on the done row | I | Show the lines and the total on the visit (read), see G3 for editing. | closed |
| V17 | Checklist (service template copied to the visit; tick items) | Job page `Checklist`, Settings > Services editor | AV Checklist (ticks local, count in title) | F | Same template (`checklists.ts`). Not shown: who ticked it, a done checklist on the customer's receipt (office has none yet). Persisting ticks is real-build. | closed |
| V18 | Photos: add, see, remove, "Show to customer", errors (Uploading, Upload failed, over 10 MB) | `Photos` block, job page, `photo-actions` | AV `PhotoStrip` (add, uploading, failed) | I | Missing: Remove (own photo), "Show to customer" per photo (a manager's today; ROLES says tech does all), photos across the whole job. | open: Remove and "Show to customer" per photo are not on the field visit |
| V19 | Notes and history on the visit (everything that happened, notes by others, the customer's words, messages) | `NotesAndHistory` | AV: add a note only | I | Show the visit's history under Notes (read, same block). Without it a tech does not see Ryan's note "dog in yard". | closed |
| V20 | Property facts on the visit: zones, controller, backflow, contact, must be home, access note, gate code | Job page "At the property" | AV callout + facts | F | Matches. Tech sees the gate code on own visits only: matches `gateYard`. | closed |
| V21 | Edit property (new gate code, controller, zones, access note) | Customers panel Property block, `properties.update` | MISSING | I | A tech learns the code changed at the gate. Edit property sheet (same fields) from the visit. | closed |
| V22 | Directions, Call | Customer page Call; Job page | AV `ContactActions` | F | OK. | closed |
| V23 | Open the job / the customer from a visit | Job page crumb, customer link | MISSING (`back` only) | I | Link to job and customer (the office's one-link-per-record rule). | closed: the customer's name in the header opens their page; the visit is its job's page, so nothing links to itself |

### 3.2 Money

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| C1 | Type the amount when the visit has no price (`needsAmount`), a repair by the hour | `collectPlan.needsAmount`; Edit price | PD: "The amount is never typed here" | B | Amount box (and line add) when the visit has no price; ROLES allows price changes. | closed |
| C2 | Change a price on the spot (Edit line, `lines.update`), with the refusals (canceled, Season Pass, paid in full) | Job page lines + `LINE_REFUSALS` | MISSING | B | Same line editor, same refusal sentences. | closed |
| C3 | Card on file chosen and pinned: Charge $95, Season Pass reads "Charge the card as agreed" | `collectPlan` | PD card on file, same plan | F | Uses `collectPlan` directly: same words and order. | closed |
| C4 | Check, Venmo, Cash with check number or Venmo handle, "Emails a receipt" | `collectPlan`, `payments.record` | PD check-chosen | F | Same. | closed |
| C5 | Send an invoice (greyed with INVOICE_AHEAD while other visits are ahead; due in N days) | `collectPlan` | PD (invoice row) | F | Same plan. | closed |
| C6 | Pay later (only when no card) | `collectPlan` | PD no-card | F | Same. | closed |
| C7 | Declined card: shows, not offered again | `collectPlan declined` | PD card-failed | F | Same. | closed |
| C8 | Partial payment (an amount below what is unpaid) | `recordOfficePayment` (above-unpaid refused, below allowed) | MISSING | I | Amount box on Record check/Venmo/cash. | closed |
| C9 | Sales tax (per line, rounded, only when `collectsSalesTax`) | `jobTotal`, invoice | Not shown; amount is `stop.price` | N | The amount must be the job total with tax; field model carries `price` only. Fix in the model, nothing on screen. | open: real build (the field's amount is the lines' total; tax per line arrives with the API) |
| C10 | Receipt link and receipt number; the customer's receipt page | `/account/receipts/[paymentId]`, `receiptNumber` | "Receipt emailed to Amy." only | N | Optional "View receipt". | open: no "View receipt" after a payment |
| C11 | Settled state words (Paid, Venmo; Invoice sent) | `paidWords` | PD paid | F | Same words. | closed |
| C12 | Tap to Pay | Nowhere | Hidden | N | Plan `2026-11-30-field-app-tap-to-pay-plan.md`; not a parity gap (office has none). | open on purpose: Tap to Pay is not built anywhere |
| C13 | Collect from a customer/invoice (not tied to the visit just done): Collect, Record payment, Remind, Cancel invoice | Job page, Invoices page | MISSING | I | Needed to collect an old Unpaid job: Home's "Done, unpaid" row and Invoices list (I rows). | closed |

### 3.3 Send a quote

The office quote is its own record (Hannah, Nov 22: a job exists only after approval). Sources: `quote-model.ts`, `QuoteDialogs.tsx`, `NewQuoteSheet.tsx`, Admin/Quotes stories.

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| Q1 | New quote: customer (search or new) and "What is this for?" (the service picker with Something else); service becomes the first line at the catalogue price | `NewQuoteSheet`, Admin/Quotes `new-quote-phone` | `QuoteSheet` (BL), FA `send-a-quote`: three services | B | Use the same picker and catalogue (incl. Larger sprinkler repair, installs, Something else). | closed |
| Q2 | Lines with name, description, quantity (shown only when more than 1), unit price; edit, cancel, restore a line; price in the card | `QuoteEditor.tsx` (`Add a line`, `Edit`, `Cancel`) | Name + amount only; remove only | B | Description, quantity, edit. | closed |
| Q3 | Unpriced line "Quote later": send is blocked ("Add a price to a line to send.") | `sendBlock`, `canSend` | No such state; a $0 quote can be sent only because there is always a base price | I | The block message and the unpriced state. | closed |
| Q4 | Deposit: none by default; dollars or percent; frozen as dollars on send; never above the total; "How did they pay" (card/check/cash/Venmo) when approved by hand | `quote-deposit.ts`, `depositOf` | `QuoteSheet` deposit switch: On/Off, fixed amount; only when `deposit` prop is given | B | Typed deposit (dollars or percent) with its problem sentences. | closed |
| Q5 | Send by Text, Email or Both from the contact preference, with the exact words the customer reads (`quoteText`, subject, lead), "Send without telling Amy" under the caret | `SendQuoteDialog` | Text or Email chips; no preview; no Both; no quiet send; primary says "Send by text" | B | The same dialog and preview; same button words ("Send the quote"). | closed |
| Q6 | After send: state Sent, frozen lines ("The lines are locked until you revise"), number shown, page `/quote/<number>` | Quote page, `after-send-phone` | `sent` state: "Quote sent" pill, name, total; button "Open quote" goes nowhere | B | Show the number and open the real quote page. | closed |
| Q7 | Quote page: Created, For, Where, Contact, Deposit, Decision, Revisions, history, customer's words and photos from the request | Quote page (`QuoteParts`) | MISSING | I | Open the office's phone page. | closed |
| Q8 | States Draft, Sent, Approved, Declined, Replaced, Archived and the Quotes list with tabs (Draft, Sent) and search by number | `QuotesList`, `quote-list-model.ts`, Cmd+K | MISSING (More > Quotes does nothing) | B | Quotes list under More (the office's `list-phone`). | closed |
| Q9 | Send a quote reminder (text/email/both, one line, preview), Revise (new quote replaces), Archive (reason: No answer, Not a fit, Duplicate), Change service | `QuoteDialogs`, `ChangeServiceDialog` | MISSING | I | Footer actions of the quote page. | closed |
| Q10 | Approve by hand ("How did they say yes?", deposit paid how) so a verbal yes at the door makes the job | `Mark this quote approved` dialog | MISSING; design-doc decision 4 (in person: phone link or signature) unanswered | B | Decide Q: customer opens the link on their own phone, or approve by hand. The office already has the by-hand path; the field needs it plus a way to show the quote on the tech's phone ("Show to customer"). | closed |
| Q11 | Price change after approval: edit line on the job, tell the customer (text/email), final invoice after change; refund deposit | `PriceChangeDialog`, `price-change*.ts` | MISSING | I | Job page (G rows). | closed |
| Q12 | Design-visit install quote; quote made from a request carries "From a request" and the customer's words | `quote-fixtures`, Admin/Quotes `install-after-design-visit` | MISSING | I | With Q7 and R3. | closed |
| Q13 | Drafts survive: the quote is Draft in the list until sent | Quote store | `closeSheet` discards lines | I | A started quote is a Draft record, not sheet state. | closed |

### 3.4 Book a job

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| J1 | Choose "What are we doing?": Season Pass first, then each active service in the office's order, one entry per service, description and price rule under the select | `NewJob.tsx`, `new-job-model.ts` | `BookJobSheet`: three hardcoded rows (Spring turn-on, Fall blowout, Repair) | B | Real catalogue (`SERVICES` is a fixture). Missing: Mid-season inspection, installs, Larger repair, water efficiency, Season Pass. | closed |
| J2 | Season Pass: zones, which visits, days, "how they pay" (card now / at each visit), card step, consent | `NewJobPass.tsx`, `passes.sell` | MISSING | I | Needed by Ryan in the field? Office does it by phone/at the door: I. | closed |
| J3 | Zones (picks the band and the price); price line "$95 up to 6 zones, then $10 a zone" | `NewJobService` zones box | MISSING | B | The price in the row ($145) is the base; a 12-zone yard is priced wrong. | closed |
| J4 | Day optional ("No day yet, nothing is sent. The job waits on Unscheduled."); with a day the customer is texted | `DayField hint="Optional."` | Day required: FA primary disabled until `pick.day`; the sheet comment says "No day yet is a plain choice" | I | Allow no day (contradiction inside the field's own docs). | closed |
| J5 | Time of day, Find a time (best times by town and minutes, sort), Who, Minutes, Price, Notes under "More details" | `NewJobService` | Calendar with OFFICE_STARTS only | I | Who and Minutes and Price and Notes under More details (same disclosure). | closed |
| J6 | Priced vs quote-first: a service with no price leads with New quote, "The job is made when the quote is approved" | `quoteFirst` | MISSING | B | Same branch (this is how Larger repair and installs are sold). | closed |
| J7 | New customer inside the sheet: first, last, street, town (six towns), phone, email (required for the confirmation), access note, "Did you mean gmail.com?" email check | `CustomerPicker.tsx` | `NewCustomerSheet`: name, mobile, street | B | Full fields; town decides the area, email gets the confirmation. | closed |
| J8 | Existing customer find: name, street or phone; no-result copy "No one found. Add them as a new customer." | `CustomerPicker` | `BookJobSheet` search: "No customer found." | N | Same words. | closed |
| J9 | After booking: the job panel opens (new job's page), the date text goes out, the Texting strip (60 s Undo) | `onCreated`, `useTextingQueue` | `closeSheet`; nothing shown | I | Confirmation state: "Booked Tue, Dec 8. Texted Amy." with Open job and Undo. | closed |
| J10 | Photos and notes on a request for a job | New job notes | MISSING | N | With J5. | closed |

### 3.5 Requests and Quotes lists, Invoices

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| R1 | Requests list (New / Seen / Archived), count on More, source Booking form or Contact form | Admin/Requests `list-phone`, `home-rows` | MISSING | B | Under More with the count and the Home row. | closed |
| R2 | A request: customer's words, photos, address; matches to a customer (by email, phone, address; "Email differs") | `RequestPage`, `request-model.ts` | MISSING | I | Open the page. | closed |
| R3 | Convert to a quote or a job ("What is this for?"), Archive with reason (Spam, Question answered, Not a fit, Duplicate) | `RequestDialogs`, `ServicePicker` | MISSING | I | Same dialogs. | closed |
| R4 | Needs-a-quote: a job request with no price | Jobs grid "Needs a quote" | MISSING | I | Same list. | closed |
| I1 | Invoices list (Sent, Past due, Paid), page, Remind (once a day), Cancel, Send payment reminder | Admin/Invoices | MISSING (More > Invoices inert) | I | Open the office's phone page. | closed |
| I2 | Home rows "Done, unpaid" and "Invoice past due" with Remind | `NeedsAttention` | MISSING | I | See N1. | closed: the Done, unpaid and Invoice past due rows are in Needs action on My day |

### 3.6 Customers

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| K1 | Customers list with search (name, street, phone) and status | Customers list (`customer-card`) | FA `customers`: `PhoneList` search by name only; line is street | I | Search street and phone; Status. | closed: the office list with ONE Filter sheet; a tech's holds their own customers |
| K2 | Customer page: four tiles (Next visit, Unpaid, Season Pass, Card on file), Jobs, Property, Billing, Messages, Notes and history, Consent, Photos | `CustomerPage`, `customer-page-shipped-phone` | Rows are inert (no `onOpen`) | B | Open the office's phone page for a tech: `RecordPagesTech` already has a tech customer page (`tech-customer-phone`) that hides gate code, access note and contact phone for visits that are not theirs. | closed |
| K3 | Edit details: name, phone, email, contact by, "Do not service this customer" (blocks nothing, shows a red tag) | `EditDetailsDialog` | MISSING | I | Same dialog. Do not service is itself flagged "unbuilt" in the office (`UNBUILT_FEATURES`: archive, merge, delete, do-not-service, quotes, checklist, customer-photos, customer-collect): nothing to match until the office builds it. | closed |
| K4 | Add customer standalone ("+" > New customer) | Customers header New customer / New job | `NewCustomerSheet` | I | See J7 for the fields. | closed |
| K5 | Archive / merge / delete customer | Unbuilt | n/a | N | Admin only on a phone; not needed. | open on purpose: the office has not built archive, merge or delete |
| K6 | Customer's Messages and Consent history | Customer page | MISSING | I | Read-only blocks of the page. | closed |

### 3.7 Jobs

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| G1 | Jobs list with search, filters (Status, Money, Job, Season), cards below md, status and money pills | `JobsScreen`, `jobs-grid-phone` | FA `jobs-phone-list`: `PhoneList`, Status filter only (Open/Done), rows inert | I | Same card list; open the job. | closed: the office list with ONE Filter sheet; a tech's holds their own jobs |
| G2 | Job page: tiles (When, Who, Where, Total), Lines, Visits, Money, Notes, Photos, Messages, footer | Job page | MISSING | B | Open the office's phone page. | closed |
| G3 | Lines: Add a line, edit, cancel, with `LINE_REFUSALS` | `PageLines.tsx` | MISSING | B | Same (this is C2). | closed |
| G4 | Job states and words: Unscheduled, Scheduled, Today, Active, Done (pill "Complete" + a money pill), Canceled, "Late" note, "Not done, <reason>" | `StatusPill`, `jobs.ts` | Chip shows the WINDOW ("10 am to 12 pm") in the Today style; "Active"; "Done"; "Past its window" | I | Words differ: office pill is **Complete**, field says **Done**; office says **Late**, Today group and field say **Past its window**; a time window is not a status in the office. One word list (`words.ts`). | closed |
| G5 | Season Pass job: PassSeason block, change the pass, add inspection, skip, cancel pass | Job page pass | `isPass` flag only (charge as agreed) | I | Open the pass page from the visit. | open: the visit names its Season Pass but does not link to the pass page (the customer's page does) |
| G6 | Add a visit to a job; visits list | Job page | MISSING | I | With G2. | closed |
| G7 | Cancel job, Delete job (unbuilt) | Job page | MISSING | I | V5. | closed |

### 3.8 Schedule

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| S1 | Week and Day views; rows open the visit | Schedule | MW: read-only rows (`readOnly`); "No visits yet." | B | A row opens the visit (a tech needs tomorrow's gate code and access note). | closed |
| S2 | Month and List views, filters (money, work), search | Schedule (List = old Visits grid) | MISSING | N | Month optional on a phone; List with filters I. | open: the field's Schedule is one list of days; Month and the List's filters are on the office door |
| S3 | People picker (Me, each person, All) | Schedule `PeopleMenu`, checkbox list | `PersonPicker` Ryan only; fixture lists only Tech Two (`PEOPLE`) | I | Admin only; real people from Settings > People, one picker component. | closed |
| S4 | Unscheduled list (Not done first, Schedule, Place, Schedule all with preview) | Schedule Unscheduled, `ScheduleAllDialog` | MISSING | B | A visit sent "Later" is parked there; nobody can place it from the phone. | closed: a Not done visit sent Later waits under Unscheduled with its reason; its row opens the visit, where Move gives it a day |
| S5 | Reorder stops (Order the day), the route map | `OrderDayDialog`, Map | MISSING | I | A tech reorders their own day. | open: Reorder stops and the route map are not in the field |
| S6 | Move by drag | Schedule | n/a on a phone | N | Use the Move dialog (V7). | closed |
| S7 | Block time / time off, Rain out, Push back N minutes | Not built in the office either (`docs/DESIGN.md`); time off is Settings > People | n/a | N | Wait for the office. | open on purpose: the office has not built Block time or Rain out |
| S8 | Pick a new day (the Move calendar with the soonest open day marked, times as chips) | `DayCalendar` | NotDoneSheet and BookJobSheet use the same `DayCalendar` | F | Same component. | closed |
| S9 | A visit moved to the tech, a day changed (a push) | Schedule | Inbox (hidden) | I | See N-rows. | closed in the prototype: Crew assigned is a push (see Push notifications) |

### 3.9 Messaging

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| T1 | Send a message: channel chip (Text to (970)…, Email to …), "Trailhead:" opener fixed, 160 count, "What Amy will see" preview | `MessageDialog` | Text button = `sms:` link out of the app | B | Same dialog in the field; logged, delivery status, opt-out line on a first text. | closed: the Inbox holds the message threads; Send a message is the office's dialog, logged, with the first-text opt-out line |
| T2 | Templates and the saved words (day set, moved, two weeks, day before, on my way, invoice reminder) are edited in Settings and read at send time | Settings > Messages, `src/emails/editable.ts` | On my way text hardcoded in `field-view.ts` (`onMyWayText`) | I | Read `{who}` and the saved words; today the prototype says "Trailhead: Ryan is on the way to 206 Coal Creek Dr." for Tech Two too (N4). | open: real build (the saved words are read at send time by the API; the preview names the signed-in person) |
| T3 | Messages block and delivery ("Delivered" / "Not delivered, 30007 filtered by the carrier") | Customer and Job page | MISSING | I | Read-only block on the customer page (K6). | closed: the thread shows each message's kind, channel, day and delivery words; Not delivered conversations come first |
| T4 | Texts paused banner, number blocked | Settings, Send a text | MISSING | N | Server-driven; show the same one-line notice in the Send a message dialog. | closed: a thread shows the office's Texts paused line and turns Send off when the customer has no email |
| T5 | Customer replies (two-way texting) | Inbound handling, later | Inbox "replied" item (hidden) | I | Real build. | open on purpose: two-way texting is not built anywhere |

### 3.10 Search, notifications, offline, sign-in

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| N1 | Needs action rows: texts not delivered, customer changed a visit, card expiring, "Done, unpaid", "Invoice past due", new Season Pass, paused texts | `NeedsAttention`, `admin_alert` | MISSING (Inbox hidden) | I | Home needs a Needs action card; the Inbox in the field design is a second list of the same facts: pick one. | closed: Needs action is on My day (the office's block; a tech reads the rows about their own visits) |
| N2 | Cmd+K search: customers, jobs, invoices, quotes, requests, days | `CommandSearch`, `record-search.ts` | Hidden ("Inbox and Search hidden until Hannah says yes"); only the Book sheet's customer search | I | Search field at the top of Customers/Jobs and a Search entry in More (design doc section 1). | closed: the magnifier is on every screen; a tech finds their own customers and jobs, plus New customer |
| N3 | Push notifications (assigned, moved, replied, approved, paid, failed, late) | Not in the office (alerts only) | Design doc section 2; Inbox hidden | I | Not a parity gap, a new feature: needs Hannah's yes. | closed in the prototype (Push notifications, no invented events); real sending is on the real-build list |
| N4 | On my way text names the person | `VisitFacts.who` (the person on the visit) | `MyDayScreen` / `AtVisitScreen` pass the literal "Ryan" | I | Pass the signed-in person's first name. | closed |
| O1 | Offline: writes queue (done, note, photo, cash payment, invoice); a card tap is never queued; "No signal. 2 waiting to send." | Nowhere (the office has no offline) | AS `offline` banner only; Book, Quote, Collect have no queued state | B | Decide which actions queue; a quote, a booking and "charge the card" must refuse offline with words; the rest queue. | open: real build (the banner, and Charge off with no signal, are drawn; the outbox is not built) |
| O2 | Loading, error ("Your changes are safe on this phone."), empty states | `RecordStates` (page loading, not found) | AS loading, failed, empty-day | I | Reuse `RecordStates` words; one set. | open: the field's load error keeps its own sentences (NEW words 5 and 6 below) until Hannah approves them or they move to RecordStates' words |
| O3 | Sign in with email and link or code; signed-in person shown; Sign out | `/admin` sign-in | AS sign-in (hidden); More first row shows person | I | Same sentences as the admin sign-in. | open: sign in is hidden from the walk until Hannah approves its sentences |
| O4 | Update required | Nowhere | AS update | N | A native-app concern. | open on purpose: a native-app concern |

### 3.11 Roles, Settings, Reports, navigation

| # | Capability | Office | Field | Sev | What is needed | Status (Dec 2 2026) |
|---|---|---|---|---|---|---|
| M1 | More: Jobs, Quotes, Invoices (everyone); Reports, Settings (admin) | Rail + phone More sheet (`MoreMenu`, counts) | FA `more` and `more-for-a-tech`: rows exist, only Jobs works (list) | B | Wire every row to the office page; admin Settings and Reports open the office's own (Settings already drills in on a phone). | closed: More holds Customers, Requests, Quotes, Jobs, Invoices, Notifications, who is signed in and Sign out; Reports and Settings are desktop only, by decision (Hannah, Dec 2 2026) |
| M2 | Reports (revenue, month figures) and Settings (People, Services, Billing, Messages, API keys) for an admin, hidden from a tech | `ReportsScreen`, `SettingsScreen` | Rows drawn for owner, inert | I | Open the office screens; no rebuild. | desktop only, by decision (Hannah, Dec 2 2026): Reports and Settings are not in the phone app for anyone; closed |
| M3 | Phone tab bar | Home, Schedule, Customers, Jobs, More (`TAB_ITEMS`) | My day, Schedule, Customers, More | I | Three tab bars exist (section 5, F1). | closed: the decided bar (`fieldTabs(role)`, one config): a tech has Schedule and Inbox; an admin has Schedule, Inbox, Search, More and "+" |
| M4 | Role rules | `docs/ROLES.md`; `schedulePeopleFor` | Ryan (`role="owner"`) vs tech; the prototype still says "owner" | I | "owner" is retired (Admin, Tech); rename `role` in `FieldApp`. | closed |
| X1 | A tech does every action an admin does | `visitBar(access "collect")` limits a tech; API `read`+`collect`; pages `readOnly` for a tech | AV gives a tech Not done and Book/Quote | B | Make the office code match ROLES: `visitBar` for a tech = same as admin; give a tech `write` scoped to their own visits and customers (ROLES "Real build" step 3). Resolve the open question (a tech sees all customers or only their own) before building the Customers tab. | open: real build (the prototype's bar and pages give a tech every action; the API's `write` scope for a tech limited to their own visits and customers is not built) |
| X2 | A tech sees only their own schedule | `schedulePeopleFor` | MW with no picker for a tech | F | Matches. | closed |
| X3 | Gate code and access note: every property for an admin, own visits for a tech | `gateYard`, `TECH_HIDDEN_FACTS` | AV shows them on the visit | F | Matches. | closed |

### 3.12 Counts

| Severity | Rows |
|---|---|
| Blocker (B) | 24 (V4, C1, C2, Q1, Q2, Q4, Q5, Q6, Q8, Q10, J1, J3, J6, J7, R1, K2, G2, G3, S1, S4, T1, O1, M1, X1) |
| Important (I) | 52 |
| Nice (N) | 14 |
| Fine as built (F) | 17 |
| **Total** | **107** |

Several blockers are one gap seen from two sides (C2 and G3 are one line editor; K2 and G2 are "the row opens nothing"), so the ten headline blockers in section 1 group them.

---|---|
| Blocker (B) | 21 |
| Important (I) | 53 |
| Nice (N) | 14 |
| Fine as built (F) | 19 |
| **Total** | **107** |

(The summary at the top is corrected to these figures; row counts are by `grep` of the severity column.)

---

## 4. Invented words, states and flows in the field app

"Invented" = not in the office, not in `docs/UX_WRITING.md` or the existing words files. `docs/plans/2026-12-01-field-flows.md` already flags some of these as NEW; this list adds what it missed.

| # | Where | What | Office equivalent | Action |
|---|---|---|---|---|
| W1 | Tab "My day" and header "Today" (two names for one screen) | Office Home is "Today" in the header, "Home" in the nav | Home / Today | One name per screen. |
| W2 | Chip on the visit that shows the window ("10 am to 12 pm") in the Today pill style | The office pill is a status (Today, Active, Scheduled); a window is plain text in the When tile | When tile | Window as text; chip says Today or Active. |
| W3 | "Done" chip | Pill is **Complete** plus a money pill | `StatusPill` | Use Complete. |
| W4 | "Past its window" on the visit | The Today group says it; the job page says "Late" | Late | Pick one (office has both, the pill is "Late"). |
| W5 | Button "Send by text" / "Send by email" on the quote | "Send the quote" (dialog button), "Send a quote" (page button) | `SendQuoteDialog` | Reuse. |
| W6 | Button "Open quote" after send | Number-labelled page | Quote page | Use the number. |
| W7 | "Book and text Amy" | The office's button is **Add job**; the date text goes only when a day is set | `NewJobService` | If no day, nothing is sent: the button word cannot promise a text. |
| W8 | Sheet titled "Create" for the "+" | Office: "New job", "New quote", "New customer" buttons | none | Keep three direct entries; the word "Create" appears nowhere else. |
| W9 | Legends "On file", "Paid another way", "More ways" over payment rows | Office plan labels the ways without group legends ("Paid another way" is the pass button only) | `collectPlan` | Remove legends or move into the plan. |
| W10 | "Text" button (outside link) next to "Call" | **Send a message** (job page), "Send a text" (visit panel) | `PAGE_LABELS` | One word: Send a message, and it opens the logged dialog. |
| W11 | "Every visit is done." and "Nothing needs you." | "Nothing needs you." is the admin's; "Every visit is done." is new | Home | Flag "Every visit is done." |
| W12 | Hidden but kept: Arrived (removed), Problem sheet ("Needs a quote or a repair"), the Inbox/bell, offline/permission/update/sign-in sentences, "Tell you when a customer texts back?", "No signal. 2 waiting to send.", "Your changes are safe on this phone." | none | none | Each stays hidden until Hannah says yes (flows doc). The Problem sheet is the only invented FLOW still in code: delete rather than hide. |

Also: the quote deposit "Deposit $50 On/Off" row is new; the office deposit is a typed amount or percent. And `FieldChip` tones named quiet/info/good/warn/bad map to office statuses by a lookup (`lapsed`, `today`, `paid`, `owed`, `failed`), so a field chip can draw "Late" in the colour of "owed".

---

## 5. Inconsistencies against the office phone screens

Checked in code and in the screenshots (`docs/review/2026-12-01-field-design/compare-*.jpg` and Storybook).

| # | Finding | Evidence | Fix |
|---|---|---|---|
| F1 | **Three phone navs.** Office phone bar: Home, Schedule, Customers, Jobs, More. A tech persona in `admin-nav.ts`: My day, My week, Schedule, Customers, More (`FIELD_TAB_ITEMS`, `/admin/field`). The field app: My day, Schedule, Customers, More. | `admin-nav.ts` lines 44 to 74; `AppTabBar.tsx` | One bar, role-aware (My day first for a person who takes visits). Retire the other two. |
| F2 | **Three overlays.** Office: `SidePanel` and full pages, confirmations in `ConfirmDialog`. Field: `FieldSheet` (grabber, detents). `NewQuoteSheet` and `NewJob` are SidePanels in the office. | `FieldSheet.tsx`, `NewQuoteSheet.tsx` | One sheet component on a phone. |
| F3 | **Button heights.** `button.tsx` still says `field` is 56 and `field-primary` is 64 (18 px) in its comments but PR 245 set both to `h-12` (48) with no text size; the design doc, `tokens.ts` ("48 minimum, never larger type") and the JTBD say 56/64. Office `touch` is 44. | `components/ui/button.tsx` (diff 5fb10035..HEAD), design doc section 0 | Pick: the primary is the same 48 as every other control now; edit the comments and the design doc. |
| F4 | **Body type.** Design doc and Design-system page say 17 (iOS Body); every block uses `type-admin-body` (14). Real phone text is 14/13/12, below the doc's own outdoor-readability rule. | `FIELD_TYPE` in `tokens.ts` vs design doc | Decide: doc is stale, or the field sets a larger body. |
| F5 | **Inputs under 16 px.** Field inputs add `type-admin-body md:type-admin-body` (14 px) over the shared `Input`, which is `text-base md:text-sm` so iOS Safari does not zoom (CLAUDE.md, UX audit Nov 18). Likely re-introduces the zoom on a phone web build. | `QuoteSheet`, `BookJobSheet`, `NewCustomerSheet`, `CollectSheet`, `AtVisitScreen` | Drop the override. |
| F6 | **Primary colour.** Screens show brand-orange (`primary-dark`) which is the JTBD rule; design doc and `tokens.ts` argue for navy (decision 5, "white on navy 11:1") and keep both in `FIELD_PAIRS`. | design doc section 0; screenshots | Close decision 5 and delete the other. |
| F7 | **Sticky bar vs footer stack.** Field visit: one primary pinned (`ActionBar`, secondary Not done beside it) and no tab bar. Office job page: a primary and a row of outlines (Move, Not done, More) above the tab bar. Same actions, different placement and a different "More". | AV vs `job-page-shipped-phone` | Share `RecordFooter` rules on the phone. |
| F8 | **Header.** Field: large title with "+" at the right and a progress bar. Office: logo, search, avatar, crumb "‹ Jobs", title and pills, four tiles. The visit shows "‹ Today" and the street; the office job page is titled by service and customer. | screenshots | One header recipe. |
| F9 | **Search is missing from the field header** (office has the magnifier on every phone page). | office phone stories | Add. |
| F10 | **More tab badge.** Office More shows a count of new requests; field More shows an unread dot for an Inbox that is hidden. | `MoreScreen` | One badge rule. |
| F11 | **Tiles vs lines.** The office phone shows the four band tiles with icons; the field shows a gate callout, three outline buttons and plain sections. Two different "first screen of a record". | screenshots | Decide per record. |
| F12 | **Customers list rows.** Office rows are customer cards with status and a quiet line; field rows are title and street only (no phone, no status). | `customerCard` | Reuse `customerCard`. |
| F13 | **PhoneList filter wording.** Field Jobs filter is "Status: Open, Done"; office filters are Status, Money, Job, Season. | `JOB_FILTERS` | Reuse `jobs-model` filters. |
| F14 | **Fixtures that disagree with the office.** Field `JOBS` fixture titles by customer ("Christopher Bishop"); office titles by service. Field `PEOPLE` has one person. Prices `$145/$95/$145` are hardcoded, not the catalogue. `role` is still `"owner"`. | `field-app-fixture.ts` | Read `data.services`, `data.clients`, `data.settings.people`. |
| F15 | **Role drift in code** (X1) and **doc drift**: `field-flows.md` still lists Cancel, Refund, Edit price, Send a text as "on the office door" (hidden) while ROLES (Dec 1) says everyone can; flows doc also says the Inbox hidden but the design doc's section 2 builds it. | docs | Update both docs after Hannah decides. |
| F16 | **Two doors, one app?** The design doc dropped the door switch but `FieldApp` keeps `role` branches in My week and More only; `RecordPagesTech` (office phone, tech persona) and the field shell both claim to be the tech's phone. | `RecordPagesTech.stories.tsx`, `FieldApp.tsx` | Keep one. |

---

## 6. Build order

The principle is **reuse, do not rebuild**: the office already has a phone layout for each record and an API for each action. Each step below makes a dead end open the office's real screen, in the field shell, with the tech's visibility rules, and then removes the field's short version.

0. **Decide the five open questions** (they change the build): (a) a tech sees all customers/jobs or only their own (ROLES open question); (b) in-person quote approval, link on their phone or approve by hand (design decision 4); (c) primary navy or orange and body 14 or 17 (F3 to F6); (d) which hidden flows come back (Inbox/bell, Search, Problem sheet); (e) which writes queue offline (O1).
1. **One shell, one bar** (F1, F2, F7, F8, M3): the office phone shell and `RecordFooter` on the field visit; My day first for a person who takes visits; More as the office's More sheet with counts; delete `FIELD_TAB_ITEMS` and the field's own tab bar. Rename `owner` to Admin.
2. **Align the role in the code** (X1): `visitBar` tech = admin; `write` scope for a tech limited to their own visits and customers; `readOnly` off except Settings and Reports.
3. **Open every dead end** (K2, G1, G2, Q7, Q8, R1, I1, M1, M2, S1): rows of Customers, Jobs, Quotes, Requests, Invoices and the Week open the office's phone pages. These stories already exist as `-phone` and `RecordPagesTech`. This single step closes about a third of the blockers.
4. **Finish a visit properly** (V4 to V9, V16, V19, V21, V23, C1, C2, C8, C13): Undo done, Edit, Move, Cancel, Refund in More; lines and price edit; typed amount; partial payment; visit history under Notes; Edit property; links to job and customer.
5. **Send a message and On my way** (T1 to T3, N4): the office's `MessageDialog` replaces the `sms:` link; On my way names the signed-in person and offers "Start without texting".
6. **Quote** (Q1 to Q13): delete `QuoteSheet`; the "+" opens the office `NewQuoteSheet`, then the Quote page with its editor, Send a quote dialog (preview, deposit, Both), reminders, revise, approve by hand; drafts are records. Then answer decision 4.
7. **Book a job** (J1 to J9): delete `BookJobSheet`; the "+" opens the office `NewJob` at phone size (`CustomerPicker`, services from the catalogue, zones, More details, Season Pass, the quote-first branch, no-day, the booked confirmation with Undo).
8. **Schedule** (S3 to S5, V7): Unscheduled with Place, Reorder stops, the people picker for an admin from Settings > People.
9. **Search, Needs action, Inbox** (N1, N2, N3): add the magnifier, put Needs action on Home, and decide whether the Inbox is the same list.
10. **Offline and states** (O1 to O3): the outbox for the writes decided in step 0, refusal words for the rest, one set of error/empty words from `RecordStates`.
11. **Words and sizes** (section 4 and F3 to F6, F9 to F14): one word list (Complete, Late, Send a message), remove the legends, fix input size, real fixtures from the data, update the design doc, flows doc, `button.tsx` comments, `ROLES.md` after the decisions.

Steps 1 to 3 are the structural ones and make the rest mostly wiring. Steps 4 to 7 are the blockers on the list above. Nothing here needs a new screen design except the open questions in step 0 and the field's visit screen.


## Quote (step 6) status, Dec 1 2026

The field's `QuoteSheet`, the four-step `QuoteFlowScreen` and its model are deleted. "+" > Send a quote opens the office's `NewQuoteSheet`, then the office's `QuotePage` (editor, Send a quote dialog with preview, deposit and Both, Remind, Revise, Mark approved by hand, Archive, Change service, the job from an approval) in the field shell (`field/FieldQuotes.tsx`, stories `Admin/Tech view/Quote in the field`). More > Quotes is the office's `QuotesList`, its rows and every quote link (customer page, crumb, "Open job") open the page. A tech sees the quotes of their own customers plus the ones they made (`field/quote-access.ts`; `QuoteRecord.createdBy`). Rows Q1 to Q10, Q12, Q13 closed. Q11 (price change after approval) is the office's `ApprovedJobPage`, reached by Open job. The office quote has no discount, optional lines, valid-until, Expired state or message field, so the field has none; they are office decisions, not field gaps.


## 7. Final status (Dec 2 2026)

**89 of 107 rows closed, 18 open.** Closed means the field app (Storybook prototype) does what the office does, with the office's own component, words and states; "real build" items are closed in the prototype and wait on the API.

### Open rows

| Row | Why it is open |
|---|---|
| V9 | open: the Waiting on customer pill is not drawn on the field visit (Customer confirmed is in More) |
| V14 | open: Skip for a late Season Pass visit is on the office's pass page only |
| V18 | open: Remove and "Show to customer" per photo are not on the field visit |
| C9 | open: real build (the field's amount is the lines' total; tax per line arrives with the API) |
| C10 | open: no "View receipt" after a payment |
| C12 | open on purpose: Tap to Pay is not built anywhere |
| K5 | open on purpose: the office has not built archive, merge or delete |
| G5 | open: the visit names its Season Pass but does not link to the pass page (the customer's page does) |
| S2 | open: the field's Schedule is one list of days; Month and the List's filters are on the office door |
| S5 | open: Reorder stops and the route map are not in the field |
| S7 | open on purpose: the office has not built Block time or Rain out |
| T2 | open: real build (the saved words are read at send time by the API; the preview names the signed-in person) |
| T5 | open on purpose: two-way texting is not built anywhere |
| O1 | open: real build (the banner, and Charge off with no signal, are drawn; the outbox is not built) |
| O2 | open: the field's load error keeps its own sentences (NEW words 5 and 6 below) until Hannah approves them or they move to RecordStates' words |
| O3 | open: sign in is hidden from the walk until Hannah approves its sentences |
| O4 | open on purpose: a native-app concern |
| X1 | open: real build (the prototype's bar and pages give a tech every action; the API's `write` scope for a tech limited to their own visits and customers is not built) |

### NEW words that need Hannah's yes (the one list)

Everything else on a field screen is a word the office already uses.

| # | Where | Words | Why they are new |
|---|---|---|---|
| 1 | The "+" in the top bar (its name for a screen reader) and its sheet's title | "Create" | The office has "New job", "New quote" and "New customer" as three buttons; the phone has one "+" for all three and it needs a name |
| 2 | The "+" sheet's rows | "Book a job", "Send a quote" | Hannah's own names for the two flows (the office buttons say "New job", "New quote"); "New customer" is the office's |
| 3 | More, for one person's push settings, and that screen's title | "Notifications" | No office screen has it; the office's Settings are admin-only and this is each person's own |
| 4 | The ask before the system's notification prompt (My day, the first visit assigned) | "Tell you when a visit is assigned to you?" and "You can change this in More." with "Allow" and "Not now" | No office sentence exists; it replaces the earlier "Tell you when a customer texts back?", which named a push that does not exist |
| 5 | No signal | "No signal." and "No signal. 2 waiting to send." | The office has no offline state; used on the banner and under Collect's choices when the card cannot be charged |
| 6 | A load that failed | "Couldn't load your day." and "Your changes are safe on this phone." with "Try again" | The office's error words are for a page; the phone's are for a day |
| 7 | My day with every visit done | "Every visit is done." | The office's Today says "Nothing here" per group |
| 8 | (withdrawn) | "That page is not yours." is gone from the app: Reports and Settings are not in it for anyone, and a direct link reads as the office's not-found page | none |
| 9 | Not done's dialog (shared with the office since Dec 1) | "It stays on its job as Not done, and the reason is kept." and "Later" | Flagged NEW on Dec 1 in `not-done-flow.ts`; listed here so there is one list |
| 11 | The second place in the bar and its screen title | "Inbox" | From the jobs-to-be-done research; the research itself lists "Schedule" and "Inbox" as words to confirm with Hannah |
| 13 | The day strip | "Today", "Fri 13" (a weekday and a date), "Week" | "Today" and "Week" are the office Schedule's words; the strip is new |
| 12 | The fixture texts in the Messages stories | "Trailhead: Please leave the side gate unlocked on Thursday." and the like | Example messages for the prototype in the office's kinds; not app copy |
| 10 | The lock-screen story only (not an app screen) | "Badge only" (the name of the muted bell on a silent push) | A label for the prototype's picture of a silent push |

Push titles and bodies are NOT new: each is an existing alert's name and sentence (`docs/plans/2026-12-01-field-flows.md`, "Push notifications").

## 8. Status after the Dec 2 2026 build (`field-build`)

The office rows above still hold. What changed, and what stayed open, from `docs/plans/2026-12-02-field-build-plan.md`:

- **Done:** the type size (body 17, quiet 15, floor 13); "+" for both roles and the header magnifier for a tech; the four-press hot path (On my way, Mark done, Charge, Next) with Undo at the bottom; the stop screen order; Not done as a visible button with reason rows then the calendar; the Paid screens (one receipt channel, "Next: street"); the Inbox in two groups with a tech's Not done in Ryan's list; threads with Call in the header; Text on a stop opens the thread; search people first with Call; Move or reassign with the person first; Place from Unscheduled on the phone; a customer's page starts with Call, Text and Directions; offline On my way says "waiting to send".
- **Open (not built in this pass):** problem 14's long office pages (a job, an invoice) are not folded and a customer's contact strip sits above the office page's title rather than under it; problem 15 (no small targets pressed together) is only fixed where this pass touched the bar (Not done is 48 high beside Mark done and More with 8 px between), not on the office quote line or the split buttons; Book a job and the quote are still the office's own sheets (no full-width "Book and text", services as rows); the reply box in a thread is still the office's logged dialog behind "Send a message"; inbound customer replies are not modelled (two-way texting is a real-build item, see the flows doc).
