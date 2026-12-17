# Full app review: what you decided or saw in the prototype that is not in the real app

Dec 14 2026. For Hannah.

**How this was made.** Six reviewers each took one area and read the code, the plan documents and the prototype. A thing counts as "in the real app" only if a real page shows it on real data and the server behind it exists. Nothing here comes from my handoff notes. Where a reviewer could not settle something, it is listed at the end under "Not checked".

**What this is not.** Nobody clicked through every screen for this review; it is a reading of the code. I walked the live Schedule on test data myself (laptop and phone) and confirmed these by hand: no Jev, no Mapbox, no Time off, no Find a time, and only one scheduled background job.

Each gap is marked:
- **Decided** = you said it, with the date.
- **Prototype** = it is in the prototype you reviewed.
- **Rule** = it breaks one of your standing rules.

---

## 1. The scheduler

This is the biggest gap. The calendar is real. The brain behind it is the older, simpler one.

**Not in the real app**

| # | What | Where it was settled |
|---|---|---|
| 1 | **Jev.** Nothing calls Jev anywhere. Your three places for it: placing Unscheduled jobs, picking the time in New job, choosing which times a customer is shown. | Decided Nov 25: "Jev is for Unscheduled, and new jobs, and then what we surface to the customer." |
| 2 | **Mapbox road times.** Drive time is still a straight line on the map times a fixed speed. No Mapbox, and no usage counter that stops before you could be billed. | Decided Nov 25: "yes use mapbox then"; never billed by surprise. |
| 3 | **The smart score.** The rule still ranks "same town, then nearby, then date". The one score that weighs days against drive minutes was never built. An empty day counts as zero driving. | Decided Nov 25: "Our system needs to be optimized and smart." |
| 4 | **Find a time in New job.** When someone calls, New job shows a plain day picker. No ranked list of openings with drive minutes, nothing lit on the calendar or map. | Decided Nov 25: "a short ranked list in New job, and picking a row lights it on the calendar and map." |
| 5 | **Time off.** No way to give a person a day off or blocked hours. The Schedule can show a busy band, but only from the Jobber calendar feed. | Decided Nov 25: "For a tech we can schedule days off and times and stuff too, for sure." |
| 6 | **A "Recommended" time for the customer.** The booking form and Season Pass checkout get times with no recommended one. Reschedule marks the first time of the day, not the engine's best. | Decided Nov 25: "we can add a recommend, yes of course." |
| 7 | **The server checking a drop.** When Ryan drags a visit, the warning comes from a copy of the rules in the browser, using straight-line drive times. The server has no "is this place allowed" answer. | Design, Nov 25. |
| 8 | **Each person's starting point.** Every day is treated as starting from the centre of Erie. | Design, Nov 25. |
| 9 | **Rain out** and **Block time** and **Push back N minutes.** | Design, Nov 18. |

**In the real app but different from what you decided**

| # | What | Why it matters |
|---|---|---|
| 10 | **The server still refuses some moves outright** (over a person's cap, "already works a different area", outside the pass window), while the screen says "Move anyway?". | You decided the office may book over the rules with a warning. |
| 11 | **A dragged Season Pass visit can get a new stacked time.** The old "stack the day from the morning" step still runs after every move. | Rule: nothing automatic moves a time. Applies to visits with no chosen time. |
| 12 | **"Notify the customer" on the toast opens a blank text box**, not the ready-written "your visit moved" message. The moved text has no link to the visit. | Decided Nov 25: Notify opens the message first. |
| 13 | **The "why" reaches customers' browsers.** The server sends customers the line "We're already in Erie that day." and the technician's name with each offered day. The screens do not show it, but it is in the data. | Decided Nov 25: "Just don't say Ryan is already in Erie." |
| 14 | **The 24-hour cut-off** counts from midnight the day before, not from the booked time. | Was waiting on your decision. |
| 15 | A tech's calendar can be dragged; the server then refuses what they may not do. | Works, but feels broken. |

**Matches what you reviewed:** Week, Day, Month, List; drag, resize, keyboard drag; the peek; Edit with real open times; Any time strip; People menu; Unscheduled panel; Map panel; "Moved" toast with Undo; exact booked times stored and never moved by a machine; held times during booking. Schedule all is left out, as you want.

**Against Jobber.** Jobber's own "Find a Time" does what item 4 describes: open slots, best-fitting ones in green, drive time per gap. Jobber also uses real road times (a service called TravelTime), lets a person have time off, and asks "Notify client?" on every move. So items 2, 4, 5 and 12 are things Jobber already does today. Jev (item 1) is beyond Jobber: Jobber's scheduling is rules, not AI.

---

## 2. Home, Jobs, the Job page, visits

**Not in the real app**

| # | What | Source |
|---|---|---|
| 1 | Home rows: **Reminders** ("Fall blowout days open Sep 28"), **Waiting on customer**, a proper **Online bookings** row. **Waiting on customer** built Dec 17 2026 (branch `office-gaps-b`): one Needs action row per waiting visit in the design's words, opening the visit; the morning-before "never confirmed, call him" is not built. | Design, Nov 18 |
| 2 | **Active** state: pressing On my way should make the visit Active ("Active since 9:12 am"). Built Dec 17 2026 (branch `visit-active`, migration 0036 `visit.started_at`): On my way sets it and the visit reads Active on the Jobs list, the job page, the visit panel and Home's row. | Decided Dec 3 (the five state words); built Dec 17 |
| 3 | The **Late** banner on a job ("This visit was Tue, Nov 10 and was never marked complete"). Built Dec 17 2026 (branch `office-gaps`), with "Late" beside the pill; the prototype's "Mark complete or Skip." is left out (the live buttons are Mark complete, Move, Not complete). | Prototype |
| 4 | **New quote** from New job. | Prototype |
| 5 | **Deposits** on a job. | Prototype; see Quotes |
| 6 | Season Pass job: **Renewed from / Renewed as** link. Built Dec 17 2026 (branch `office-gaps`) where the prototype has it, on the customer page's Season Pass card (the job page has none in the prototype either). | Prototype |
| 7 | Photos the customer added when booking, shown on the job. | Prototype (booking photos are off) |

**Different**

| # | What |
|---|---|
| 8 | **Season Pass job page.** Prototype: each visit is a row that opens in place with its own checklist, photos and notes. Real: one Season Pass card; a visit opens a side panel over the page. |
| 9 | A job with several visits: rows open the side panel instead of opening in place. |
| 10 | A visit opened from Home or Jobs opens the big side panel. The prototype's small "peek" exists only on the Schedule. |
| 11 | "Send a message" (text or email) is "Send a text" only. |
| 12 | A refund sends the customer nothing. Built Dec 17 2026 (branch `office-gaps-b`) for a card refund: one refund receipt email in the prototype's words. A check, Venmo or cash refund still sends nothing. |
| 13 | A failed card is not retried on day 3. |

**Matches:** Home's Today, money strip, By job / By person, map, Needs action; Jobs list; Job page header, band, lines, billing, messages, property, past visits, notes; Mark complete then "How is this paid?"; invoice and Remind; checklist; photos.

---

## 3. Customers, Requests, Quotes, Invoices

**Not in the real app**

| # | What | Source |
|---|---|---|
| 1 | **Archive** a customer, and the Archived filter. | Decided (customer status answers) |
| 2 | **Do not service** tag, with the warning in New job. | Decided |
| 3 | **Merge** and **Delete** a customer. | Prototype |
| 4 | **Contact by** (text, email or both) stored per customer. Today the app texts anyone with a mobile. | Decided Nov 19: "get the customer's preference first" |
| 5 | Consent switches on the customer page. The server side exists; the screen hides it. | Prototype |
| 6 | **New quote** from the customer page and from the Quotes list. Built Dec 16 2026 (`/admin/quotes?new=1`; New job's own "New quote" button is still not wired). | Decided Nov 22 and 25 |
| 7 | **Collect payment** and **Refund** from the customer page. Built Dec 17 2026 (branch `office-gaps`): Collect payment takes the open invoice, else the oldest complete and unpaid job (check, Venmo or cash; the card is charged from the job); Refund is under a payment row's More. | Prototype |
| 8 | Update card for a customer with no Season Pass. | Prototype |
| 9 | **Create job from a request** (for a service with a set price). Only Send a quote and Archive exist. | Decided Dec 8 |
| 10 | **Photos on a request.** | Decided Dec 8 |
| 11 | Notes on a request or a quote. | Prototype |
| 12 | **Deposits on a quote**: the deposit line, "Approve and pay", "Add your card". | Decided Dec 8 |
| 13 | Telling the customer when a price changes after approval. | Decided Dec 8 |
| 14 | Choosing text or email when sending a quote; adding a line to a reminder. | Prototype |
| 15 | Invoice: **Resend**, the **Reminders** section, automatic reminders. | Prototype; automatic reminders never decided |
| 16 | Pay page: one tap with the card on file. | Prototype |

**Matches:** Customers list and page (New job, Sell a Season Pass, Send a text, Edit, Property, Send card link, notes, opt-out); Requests list and page; Send a quote; the whole quote life (edit, send, remind, revise, approve, decline, archive) and the customer's quote page; Invoices list and page (Remind, Collect payment, Cancel); pay page.

---

## 4. Messages and Settings

**Not in the real app**

| # | What | Source |
|---|---|---|
| 1 | **The January renewal email does not send itself.** It only goes if someone sends it by hand. | The site says the pass auto-renews and the customer is told |
| 2 | **No unsubscribe link** in emails; the footer says "Reply to stop these emails". No "Tips and offers by email" switch in the real account. | Decided Nov 25 |
| 3 | **The email design you reviewed on Nov 20 is not what sends.** Real emails use the older layout. | Prototype |
| 4 | A text when **we** cancel a visit. Nothing is sent. | Message list, Nov 20 |
| 5 | Refund receipt; receipt by text. The refund receipt email built Dec 17 2026 (branch `office-gaps-b`) for card refunds; the refund text and the receipt by text are not. | Message list |
| 6 | The "which timing do you prefer?" message to a Season Pass customer. | Message list |
| 7 | Copy fixes from Nov 20 not applied ("right away", "It takes a minute" still in account emails). | Rule: no invented promises |
| 8 | Messages: **Compose to a new number**; **New customer** from an unknown number; a customer's replies shown in their Messages block. The third part built Dec 17 2026 (branch `office-gaps`): the customer page's Messages card lists their replies as "Replied by text". **New customer** built Dec 17 2026 (branch `office-gaps-b`): it opens New job with the number filled in. Compose to a new number is not built (it would text a number no customer has, with no consent record). | Prototype |
| 9 | Settings: **Time off**; "remind me N weeks before a service opens"; staff notification settings. | Design |

**Different, and important**

| # | What |
|---|---|
| 10 | **Only one background job is scheduled: once a day at about 5 am.** So the "day before" text goes at about 5 am, not 9 am as designed. |
| 11 | The job that checks whether texts were delivered and raises the "texts paused" row **is not scheduled at all.** It only runs when someone presses Check delivery. |

**Matches:** the two-way inbox; On my way; date set, moved, two weeks out, day before; invoices, receipts by email, card failed, card expiring, quotes; staff alerts as a Home row plus email; Settings' five sections; roles.

---

## 5. The customer side (built, doors closed)

The doors being closed is your decision and is not a gap. These are things the real pages behind the doors do not do yet.

**Not built**

| # | What | Source |
|---|---|---|
| 1 | **Buying a Season Pass in the booking form.** The real form offers single services only. A pass ends in "Call Ryan". | Decided Dec 1: one pass path |
| 2 | **Quote requests and "no day open"** in the real form. The server side is built; the form does not use it. | Decided Dec 8 |
| 3 | **Photos** in booking. | Booking design |
| 4 | **Recognising a repeat customer by address** ("On file", prefilled zones, card on file). | Decided Nov 23 |
| 5 | **A far Season Pass visit getting its day and exact time two weeks before.** The old run gives it a day and a stacked time. | Rule: exact time, picked or told |
| 6 | **Add July inspection** in the real account shows made-up sample days and saves no choice. | Decided Dec 1 |
| 7 | The July preference is not saved at checkout; a renewal asks for preferences again. | Dec 3 list |
| 8 | "Open your account" at the end of a booking. | Prototype |

**Different**

| # | What |
|---|---|
| 9 | The old Season Pass checkout still uses the Nov 30 rule and seed dates, not the Dec 1 rule and Settings. |
| 10 | The server still **accepts** a reschedule with a day and no time. The screens always send a time, but the rule is not enforced. | 
| 11 | The Google calendar link is all-day even when a time is booked. |

**Matches:** booking a single service with a day and exact time, held while you finish; consent with no checkbox; Reschedule with a day **and an exact time**; Cancel; account photos; Details; sign-in; pay page.

---

## 6. Reports

Research is in `2026-12-14-reports-research.md`. Short version:

- **Today:** one page, no date range, no filters, no export. It mixes Jobber history (by invoice date) with app payments (by day paid) in one chart, and still says "owed" and "bill".
- **Jobber:** about 20 reports. Every one has a date range, a column picker and a CSV export.
- **Recommended first five:** who owes us and how late; money in by month against last year; revenue by service and town; quotes and requests turning into work; Season Pass health and renewals.
- **Six questions for you** are at the end of that document, each with a recommended answer. I will ask them one at a time.

---

## 7. The team phone app

Still a prototype only (Stage 5). Not reviewed here.

---

## Suggested order

1. **Scheduler brain** (section 1, items 1 to 8, 10 to 13). Needs from you: a Mapbox account, and where Jev runs.
2. **Things that could embarrass you with a real customer:** the renewal email that does not send, no unsubscribe link, the undelivered-text check that never runs, the 5 am day-before text, the stale email copy.
3. **Office gaps you decided:** Contact by, Archive and Do not service, New quote buttons, Create job from a request, Active state, Home rows.
4. **Reports**, after your six answers.
5. **Customer side** (section 5), before any door opens.
6. Deposits, Merge, request photos.

---

## Not checked

- No screen was clicked for sections 2 to 5; this is from the code.
- Production settings and data were not read.
- Whether the prototype Customers list has columns the real one lacks.
- A few long plan documents were searched, not read end to end (customer-side design, portal v2 design, the two Nov 25 admin audits).
- The reviewers' findings in sections 2 to 5 are theirs; I re-checked the scheduler items, the single scheduled job, and the Reschedule time myself.
