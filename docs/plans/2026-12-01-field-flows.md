# The field app's flows: what exists, what is new

Date: Dec 1 2026. Why: Hannah asked "did we already have that? we didn't talk about that flow." The previous helper added flows nobody discussed. This lists every flow, action and sheet in the field app, says where it already exists in the office admin, and says whether it is shown now. Nothing is deleted: a hidden flow keeps its code and its story and is not reachable from the walk or the screens.

Rule used: shown = a flow Hannah asked for by name (book jobs, send quotes, collect payment, On my way, Mark done, my day and week, the office door; her Dec 1 roles table adds notes, photos, checklists and add customers) or a flow that exists unchanged in the admin and is needed to finish a visit. Everything else is hidden until she says yes.

| Flow | What it does | Where it already exists | In the field app now? |
|---|---|---|---|
| My day | Today's visits, next visit lifted out | Home's Today (Nov 17 2026, Today money strip, By job / By person); Hannah asked for "see my day" (Nov 30 audit, `docs/audit/2026-11-30/field-app.md`) | Yes |
| My week / Schedule | The next days, read only; Ryan's has the people picker | Schedule Week and Day (Nov 18 2026); picker and "a tech sees only their own" are Hannah's Dec 1 roles (`docs/ROLES.md`) | Yes |
| Visit | One visit: street, way in, Directions, Call, Text, what is included | Visit panel "At the property" (Nov 17 2026) and the job flow (`design/JobFlow.tsx`) | Yes |
| On my way | Texts the customer you are coming, asks first, once per visit per day | Visit panel footer On my way (Nov 18 2026, step 3 of the holistic design) and `JobFlow` Today to Active | Yes |
| Mark done | Writes done, then asks how it is paid | Visit panel Mark done (Nov 18 2026, `docs/plans/2026-11-18-done-and-paid-design.md`) and `JobFlow` Complete | Yes |
| Arrived | A step between On my way and Mark done | Nowhere. NEW, invented, Hannah said no | Removed everywhere (Dec 1 2026) |
| Collect: card on file | Charges the card as agreed | `CollectPayment` (Nov 18 2026) | Yes |
| Collect: check, Venmo, cash | Records the payment, optional reference | `CollectPayment`, `payments.record` (Nov 17 2026) | Yes |
| Collect: Send an invoice, Pay later | Texts a pay link; or leaves it unpaid | `CollectPayment`, `invoices.send` (Nov 17 2026) | Yes |
| Tap to Pay on iPhone | Take a card by tap | Nowhere. NEW (the Nov 30 plan), not discussed as a screen | Hidden (the "Coming soon" row is gone) |
| Notes | Add a note on the visit | Notes and history, `events.note` (Nov 2026 step 5); roles table Dec 1 | Yes |
| Photos | Add a photo from the camera | Photos block (Nov 18 2026 step 5); roles table Dec 1 | Yes |
| Checklist | Tick the service's steps | `src/lib/checklists.ts`, the Checklist block; roles table Dec 1 ("checklists wait on their own feature") | Yes |
| Not done (reason, then Pick a new day or Later) | Visit stays on its job as Not done with its reason; next step is the Move dialog's calendar and times (texted or not) or Later (Unscheduled first, a Season Pass visit back in the pass list) | `NotDoneDialog` in the office (Nov 30 2026) and the same model in `not-done-flow.ts`; Hannah approved the changed flow for both doors, Dec 1 2026 | Yes |
| Problem sheet ("Needs a quote or a repair") | A reason row that opens Send a quote | Nowhere. NEW, invented | Hidden (the row was never wired; the sheet is Not done's) |
| Book a job | Pick customer, service, day; text the customer | New job sheet (Nov 17 2026) and the booking calendar; Hannah asked for it | Yes |
| Send a quote | Lines, total, send by text or email | Quotes (Nov 20 2026 requests and quotes research; QuoteSheet in the office); Hannah asked for it | Yes |
| Add customer | Name, mobile, street | Customers New job sheet creates a customer; roles table Dec 1 | Yes |
| Cancel a visit or job | Cancels with Undo | `CancelVisitDialog`, `jobs.cancel` (Nov 18 2026); roles table says a tech may | Not in the field app: on the office door |
| Refund | A negative payment row | Visit panel More > Refund (Nov 17 2026) | Not in the field app: on the office door |
| Edit price or a line | Change a line | `lines.update` (Nov 17 2026) | Not in the field app: on the office door |
| Send a text to the customer | A free text from the visit | Visit panel Send a text (Nov 18 2026) | Not in the field app (Text opens the phone's own Messages) |
| Inbox and the bell | Notifications list | Nowhere in the field. NEW, invented (the admin has Needs action on Home only) | Hidden (bell and Inbox row removed) |
| Search | Find a customer or job | Cmd+K `CommandSearch` in the admin (Nov 18 2026) | Hidden in the field |
| Jobs, Quotes, Invoices lists | The office's lists | The admin screens; "the office door" is Hannah's | Yes, under More |
| Reports, Settings | Admin only | Admin; roles table Dec 1 | Yes, under More for an admin |
| More | The rest of the office, one list | Hannah's "office door"; the four tabs are in the Dec 1 design doc, not separately approved | Yes (Inbox and Search rows removed) |
| Sign in | Email, link or code | The admin's sign-in; the field's sentences are NEW | Hidden from the walk (story kept) |
| Permission prompts | One sentence before the system prompt | Nowhere. NEW | Hidden from the walk (story kept) |
| Offline banner | "No signal. N waiting to send." | Nowhere. NEW | Hidden from the walk (story kept) |
| Update required | Forces an app update | Nowhere. NEW | Hidden from the walk (story kept) |

## What still needs Hannah's yes
The bell and Inbox, Search, the three app-state screens (sign in, permission, offline, update required), the Customers and More tabs as the field's tab bar, and every NEW word listed in the PR.

## Audit: Send a quote (the field quote is the office quote)

Source: `src/app/(admin)/admin/_screens/design/quotes/` (`quote-model.ts`, `quote-deposit.ts`, `NewQuoteSheet.tsx`, `QuoteEditor.tsx`, `QuoteDialogs.tsx`), `docs/plans/2026-11-20-requests-and-quotes-research.md`, the customer page `src/app/(checkout)/quote/`, `src/lib/jobs/tax.ts`. The field flow is `QuoteFlowScreen` (four screens) over `quote-flow-model.ts`, which builds the office's own shapes.

| Office quote has | Field has | Gap closed |
|---|---|---|
| Customer and property (search, or a new one: name, street, town, phone, email, access) | Step 1 Customer: search, "On file" mark, New customer (name, mobile, street, town, email) | Yes (access note not asked; the office asks it only for a new customer) |
| What is this for? (the booking catalogue, ending in Something else) with the catalogue price | Step 2: the price book is the catalogue, priced by the zone count (`serviceCost`) | Yes |
| Lines: name, description, quantity, price of one, edit, remove; Leave empty while the line has no price | Add a line sheet (Name, Description, Quantity, Price of one), Edit line, Remove this line | Yes |
| Total; tax per line when Billing collects it | Total, with Subtotal and Sales tax rows only when `collectsSalesTax` is on | Yes |
| Deposit: None, Dollars or Percent, frozen as dollars, never above the total, in words when wrong | Step 3 Deposit, the same `depositOf` | Yes |
| "A line after the words, if you want one" | Step 3 | Yes |
| Send by Text, Email or Both; "No email on file", "No mobile number on file" | Step 4: the same three, greyed with the same reasons | Yes |
| What the customer sees: the quote page (Your quote, lines, total, "Deposit due when you approve") | Step 4 draws the same blocks (`PriceLines`, `PriceTotal`) and words | Yes |
| Draft, then Sent (then Approved, Declined, Replaced, Archived) | Save keeps a Draft from any step; after Send the screen says Sent and where it went; the other states are read on the quote | Sent shown; Approved and the rest are the office's pages |
| Send without notifying, reminders, Revise, Archive, Approve for the customer | Not in the field (office door) | Hidden; needs Hannah's yes |
| NOT in the office yet (flag) | A discount, optional or recommended lines, a valid-until day, a message to the customer beyond the one line, photos or attachments, internal notes on the quote, a "how requested" field | Not built here either; the field must not invent them |

## Audit: Book a job

Source: `NewJob.tsx`, `NewJobService.tsx`, `NewJobPass.tsx`.

| Office has | Field has | Gap closed |
|---|---|---|
| Customer (search or new), property | Find a customer, New customer (name, mobile, street, town, email) | Yes |
| What are we doing? (Season Pass or a service) | Service rows with prices (Season Pass is sold at the office) | Season Pass not in the field (needs Hannah's yes) |
| Zones | Zones box | Yes |
| Day (optional) and time, the soonest open day preselected | DayCalendar with Any time, "No day yet" | Yes |
| Who | Who rows when more than one person | Yes |
| Notes | Notes | Yes |
| Access line for a new customer | Not asked | Gap, flagged |
| Photos | Not in the office's New job either | n/a |
| Texts the customer the day (date-set words) | "Book and text Amy" is the pinned primary | Yes |

## Audit: Collect

Source: `blocks/CollectPayment.tsx`, `lib/money/collect.ts`.

| Office has | Field has | Gap closed |
|---|---|---|
| Amount due from the lines | The amount, large | Yes |
| Card on file first and chosen ("Charge the card as agreed", "Charges $95 to the Visa ending 4242 and emails a receipt") | Same | Yes |
| Check, Venmo, Cash with a reference (Check number, Venmo handle) | Same | Yes |
| Amount received (a visit with no price yet) | Added: the box shows and the primary waits for it | Yes |
| Record without notifying (no receipt) | Added under a handed payment | Yes |
| Send an invoice, Pay later (no card) | In the flat list | Yes |
| Paid another way | The flat list is always open | Yes |
| Tax and discount lines | Tax is in the lines' total; the office has no discount | n/a |
| Tip | The office has none and no teardown app showed one | Not built; Hannah decides |
| Partial payment | Only through "Amount received" on an unpriced visit, as the office | Same as the office |

## Step 0 decisions (Dec 1 2026; Hannah said "fix it", so these are the defaults the build follows)

| Question | Decision |
|---|---|
| (a) What a tech sees | Only customers and jobs tied to their own visits, plus search to find or add a customer. The schedule is their own. |
| (b) Quote approval in person | Both, exactly as the office quote has them: the customer's link on their own phone, and "approve by hand". |
| (c) Primary colour and body size | The brand orange primary (`primary-dark`) and the admin phone's body size (one system); the field adds only 48 pt hit areas. |
| (d) Hidden flows | Search comes back (the office has Cmd+K; the shell's magnifier). Needs action comes back on Home; the Inbox IS that list (no bell). The Problem sheet stays hidden (Not done covers it). |
| (e) Offline | Reads come from the cache; only notes, photos and Mark done queue. Book, Quote and a card Collect need signal and say so in the existing words. |

## What steps 1 to 3 and 11 built (Dec 1 2026)

One shell: the field app runs inside the office's phone shell (`DesignShell` over `AdminShell`) with the office bar (`AdminTabBar` with `mine`: My day in Home's place, Schedule, Customers, Jobs, More as the office More sheet with its counts). `FIELD_TAB_ITEMS`, "My week", the field's own tab bar (`AppTabBar`) and the field More screen are deleted. A tech's visit bar is an admin's (`visitBar`); the API scope (`write` for a tech, limited to their own visits and customers) is NOT changed: that is the one code change left in step 2, and it needs `src/api/v1/visible.ts` to limit writes before a tech is given `write`. Dead ends open the office's pages inside the shell: a Customers row opens the customer page, a Jobs row the job page, a Week row the visit, More opens Quotes, Invoices and Requests. Words: Complete (not Done), Late (not Past its window) on the visit and the pills; "Admin", not owner.

## Step 3 and 11 finished (Dec 1 2026, evening)

Every dead end opens the office's REAL page by id, from the walkthrough's world (the same rows, customers, quotes, requests and invoices): Customers and Jobs are the office's own phone lists (`RouteScreen`), a row opens THAT record with a way Back, More opens Requests, Quotes, Invoices, Reports and Settings (an admin gets the real screens; a tech is told "That page is not yours." because the shared More sheet cannot hide them without changing the shell). The field's own short Customers and Jobs lists and fixtures are gone. Inputs are the shared 16 px `Input`. `button.tsx` comments say 48. The pinned bar is fixed above the shell's bar. Still open and not mine: the tech `write` scope in the API; the office Jobs grid's row of filter menus (one Filter sheet is the office grid's change).

## Real build

Backend gaps found while moving Book a job onto the office's New job (the field and the office share them):
- **Pass visit timing preference.** `passes.sell` takes only a day per visit. The pass timing rule (`2026-12-01-pass-timing-rule.md`) wants an exact day and time for a visit inside `exactWithinDays` and a timing preference (Our recommended, Early season, Late season) otherwise; `passes.sell` needs a preference field per visit.
- **`notify` on `visits.create`.** Booking with a day always texts or emails the customer. A "tell the customer or not" choice needs a `notify` flag (default true), as `visits.move` already has.

## What steps 8, 9 and 10 built (Dec 1 2026)

- **Schedule (S1 to S5, V7):** the field Schedule tab IS the office phone Schedule (`SchedulePrototype`: Day, Week, Month, List, Unscheduled with Place and Schedule all, Reorder stops, the visit peek, Move) over the signed-in person's own visits (`field-schedule-world.ts`). A tap opens the visit through the peek's Open job. A tech's world has one person, so no People control is drawn; an admin's has the team and the one `PeopleMenu` opens with Me and Everyone. A visit sent Later from Not done lands on Unscheduled. `MyWeekScreen` is deleted.
- **Search (N2):** the shell's magnifier and Cmd+K (`CommandSearch`) are the field's search (`DesignShell` and `AdminShell` take `onSearch` and `onOpenHit`); the last row is always New customer. No second magnifier in the field header.
- **Needs action and Inbox (N1, N3):** Needs action (the office's `NeedsAttention`, rows about the person's own visits, `field-needs.ts`) is the last block of My day; it IS the inbox. The bell, `InboxList`, `InboxScreen` and the INBOX fixture are deleted. No push notifications are built (they still need Hannah's yes).
- **Offline (O1 to O3):** only a note, a photo and Mark done are queued (`field-outbox.ts`, a pure reducer with idempotency keys; `use-field-outbox.ts` sends one at a time in order). Offline, Book, Quote, On my way and a card Collect answer "No signal." and do nothing. `OutboxBanner` says "No signal. N waiting to send." with each waiting write named; a write the server refused stays with the server's words ("That page is not here." when the record is gone) and Try again and Remove.
- **New words:** none beyond the banner's lines already in the design ("No signal. N waiting to send."); the per-write labels reuse button words ("Mark done", "Note", "Photo") with the street.
