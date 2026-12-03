# No arrival windows (Dec 3 2026)

Hannah: "We never tell a customer 2-hour windows. That was something we got rid of a long time ago, and if it's lingering, it's wrong."

The rule: a visit has a DAY and, when booked with one, an EXACT START TIME ("10 am"). Never a range such as "between 8 and 10 am" or "10 am to 12 pm".

Method: read the files named in the brief, then grepped `src`, `docs`, `CLAUDE.md` and `public` for `window`, `between N`, `N to N am/pm`, `two hours`, `120`, `told`, `arrive`. The Nov 19 pass (commit ae5ddc8a, "every window phrase replaced by the exact time in words, texts, emails and tests") already moved every live text, email, account page and checkout card to the exact start (`timeText`, `whenText`, `timePhrase`, `{time}`). What was left is below. Nothing here touches a database, a migration or the field app.

## Not this (stays)

"Window" also means the SEASON window: turn-on Apr 15 to May 31, blowout Oct 1 to Nov 15, `settings.windows`, `defaultWindows`, `windowAt`, `isInWindow`, `RECOMMENDED_SPAN`, `season-windows.ts`, `services-window.ts` (`windowWords`, `inBookableWindow`), `bookable_from/to`, `SeasonWindow`, `schedule_run.window`, `service.window`, `visit.window` (the MONTH a pass visit lands in: "May", "July", "October"; the `PassVisit.window` and `VisitOut.window` API field) and "the customer's 24-hour window" (the change cut-off). None of these is an arrival range. Listed once here; not touched.

## A. Customer-reaching, wired code (changed)

| # | file:line | what the customer saw | surface | status |
|---|---|---|---|---|
| 1 | `src/emails/calendar.ts` (`googleCalendarUrl`, `icsFile`) | A visit with a time was added to their calendar as a two-hour event: sample 8:00 am visit = `20270505T080000/20270505T100000`, .ics `DTEND` two hours after `DTSTART` | Google Calendar link and .ics in the date, day-before, booking and purchase emails, the account visit and pass pages, `/api/visits/[id]/calendar.ics` | wired |
| 2 | `src/emails/editable.ts` `migratePlaceholders` / `templateProblem` | A saved Settings › Messages template that still has `{window}` (the placeholder before Nov 19, glossary "8 to 10 am") fails the placeholder rule, so `overridesOf` silently ignores the saved row and the shipped words go out; if it were filled it would print "{window}" | texts and emails from saved templates | wired |
| 3 | `src/lib/scheduling/summary.ts` `twoHourWindow` + `daily.ts:15` import, `daily.ts:36` comment | Nothing: the function is imported and never called, but it is the only code that builds "8 to 10 am" and its comment says the day-before text gives "the two-hour window" | dead code that documents the wrong rule | wired (dead) |
| 4 | `src/lib/portal/words.ts:124-158` (`windowTold`, `window` on `DayLineFacts`, comments "never promise a window again", "can never be told a window") | The strings are already exact: "Wednesday, April 28 at 10:30 am" and "Ryan is coming." The word "window" is only in names and comments | account Home, visits, visit page | wired (names/comments only) |
| 5 | `src/api/v1/portal/schemas.ts:18-19`, `load.ts:124-125`, `PortalVisit.window`, `windowTold` | API fields `windowTold` and `window`. `window` already carries the exact start ("10:30 am"), never a range | customer API (`/api/v1/portal`), external contract | wired; names kept |
| 6 | `src/lib/messaging/data.ts:25-46`, `src/lib/portal/window-told.ts` | `startTime` and `who` are null until the day-before row exists, so date-set, date-moved and two-weeks texts and the checkout cards say the day only | all date texts, pass card, account | wired; behaviour kept (see "What `windowTold` gates") |
| 7 | `src/lib/scheduling/server/notify.ts:20`, `src/lib/events/words.ts:159` | Comments show the retired example "now 9 to 11 am"; the code writes "now at 9:00 am" and "Repair given a time, Mon, Nov 23 at 9:00 am" | date-moved text (customer), history (staff) | wired (comments only) |
| 8 | `src/lib/admin/fixtures/snapshot.json:16109` | A sent message body in the admin snapshot reads "Trailhead: Ryan is coming tomorrow, Mon May 3, between 9 and 11 for your turn-on. Reply if that no longer works." | admin Messages block / Notes and history, fixture only (an old live text, anonymised) | fixture |
| 9 | `src/app/(checkout)/season-pass/checkout/_screens/checkout-days.ts:9,63`, `CheckoutFlow.test.tsx:228` | `DayOffer.window` fixture is "8 to 10 am". The checkout card never draws it (the card states the day only) and the real server sends `timeText` ("8:00 am") | checkout "Your days" stories and tests | prototype/story |
| 10 | `src/app/_design-system/CustomerSystem.tsx:22` | The customer type specimen sample line reads "Between 8 and 10 am" | design-system page (customer type scale) | story |
| 11 | `src/app/(account)/account/_screens/AccountDayTime.stories.tsx:13,42` | Comment promises "Ryan arrives between 10:30 and 11:00 am" and "the arrival half hour"; the screen renders no such line | account stories | story (comments) |
| 12 | `src/app/_review/journeys-more.ts:43` | Review note: "The line says window, which means the two-hour window to a customer" | review journey notes | prototype |
| 13 | `src/api/v1/schedule/handlers.ts:174`, `handlers.test.ts:121` | `days[].window` is "The exact start, \"8:00 am\"" already; the test title says "each with a two-hour window" | `schedule.offerDays` API, checkout | wired (test title) |
| 14 | `src/emails/messages/voice.ts:22`, `design-rules.ts:43` | Already a rule ("no window or span of hours (exact times only)") for the message catalogue; it does not cover the shipped templates | the catalogue's voice test | wired, kept |

## B. Staff-facing, a range modelled from the start time (NOT changed this round)

Not told to a customer, but it is the same two-hour range as a concept in the office: `windowLabel(startTime, minutes = 120)` writes "8 to 10 am" from a start plus a length (visit LENGTH, 120 when the row says nothing). Left alone because it is the visit's span in the staff calendar and Today, shared with the field app (off limits for this builder). It is an open question below.

`src/lib/admin/jobs.ts:236-257` (`windowLabel`, `passVisitWhen`), `types.ts:313-319` (`window`, `windowMinutes`), `visit-panel-model.ts:33-36`, `today-model.ts:22-139` (`windowEnd`, "Past its window", `window` field), `passes-model.ts:68-84`, `data-grid-columns.tsx` (`visitDayText`), `PassSeason.tsx:23`, `TodayVisitRow.tsx`, `TodayGroup.stories.tsx`, `ToScheduleTray.tsx:35`, `find-a-time-model.ts` (`timeRange`), `time-grid-model.ts` (`rangeWords`), `VisitPeek`, `schedule-prototype-model.ts`, `time-grid-dnd.ts`, `field/field-actions.ts:26` (not touched), `docs/DATA_MODEL.md:126,130`.

## C. Docs that said it (changed)

`docs/DATA_MODEL.md:126,128,130,210,214`, `docs/UX_WRITING.md:15,32`, `docs/DESIGN.md` (no range lines for a customer), `CLAUDE.md` ("The customer account, v2", "Step 4, Move").

## What `windowTold` gates today

`windowTold(db, org, visits)` is true for a visit when a `message_log` row of kind `day-before` with key `<visit id>-<its present day>` exists. Where it matters:

1. `loadVisitFacts` (`messaging/data.ts`): `startTime` and `who` are null until told, so the date-set, date-moved and two-weeks-out texts and emails, the booking email and the purchase email state the day only. The day-before message passes `told: true` and is the first to carry the time and who is coming.
2. Portal API (`portal/load.ts`): `window` is null until told (unless the visit was booked at a time), and `who` shows only when told.
3. Account timeline and visit page (`timeline.ts`, `visit-page.ts`, `words.ts`): the time and the person's first name.
4. Admin: `timeBooked` (`move-rules.ts`) is true when told, or for a one-off with a start time; a booked time makes the Move dialog always text the customer and greys "Move without texting". `visits.move` refuses `notify: false` for it.

With exact times this gate decides WHEN a customer first learns their time (the evening before), not whether a range is shown. This round only removes the range wording and derivation; the gate, the field names and the API contract are unchanged.

Open question for Hannah: when a visit is booked with an exact time (the customer picked "10 am" in the booking form or the office gave a time), should the customer see that time at once (date-set text, account, calendar), instead of waiting for the day-before text? Today a one-off booked at a time already shows it (`window` is not gated for it); a Season Pass visit's start time is only an estimate until told.

## Before and after (every customer-visible string changed)

| where it shows | before | after | copied from |
|---|---|---|---|
| Google Calendar link and .ics for a timed visit (emails, account visit and pass pages, `/api/visits/[id]/calendar.ics`) | an entry two hours long (8:00 am visit ends 10:00 am) | the entry runs the visit's own minutes: `visit.duration_minutes`, else the service's catalogue `slotMinutes` for its kind and zone count (`src/lib/services.ts`, e.g. 60 up to 8 zones for the turn-on, 90 for the inspection), else 120 (`DEFAULT_VISIT_MINUTES`, the same default the office uses in `windowLabel` and `visit.duration_minutes` "two hours when empty") | `serviceFor`, `slotMinutes` |
| Reschedule sheet with no open day (account Home, visit page) | "No open days left in this window. Text Ryan." | "No open days left. Text Ryan." | the same sentence, one phrase removed ("window" here was the date range, and read as an arrival window to a customer) |
| Saved Settings › Messages template that still has `{window}` | the row was ignored (unknown placeholder) and the shipped words went out | the row works: `, {window}` and `at {window}` read as "at {time}", so it prints "Friday, May 7 at 8:00 am"; a visit with a day and no time prints the day only | the shipped `{time}` placeholder and the existing " at {time}" removal in `fillTemplate` |
| Admin customer fixture, a sent date-set text (`customer-fixtures.ts:99`) | "Trailhead: Ryan is coming Thu, Nov 19. We'll text your window the day before." | "Trailhead: Ryan is coming Thu, Nov 19. We'll text you the time the day before." | `timeLaterLine` in `src/lib/portal/channel-words.ts` |
| Admin snapshot, an old sent message (`snapshot.json:16109`) | "...Mon May 3, between 9 and 11 for your turn-on." | "...Mon May 3, at 9:00 am for your turn-on." | `timeText` |
| Design-system page, customer type specimen | "Between 8 and 10 am" | "Tuesday at 8 am" | the `{day} at {time}` pattern |
| Checkout stand-in offers (stories, tests; never drawn on a card) | `window: "8 to 10 am"` | `window: "8:00 am"` (what the server already sends) | `timeText` |

Dead code and wording that only documented the range: `twoHourWindow` (and its test) removed; comments in `daily.ts`, `notify.ts`, `events/words.ts`, `words.ts`, `visit-page.ts`, `checkout-days.ts`, the AccountDayTime story and the review journey note; `docs/DATA_MODEL.md`, `docs/UX_WRITING.md`, `docs/DESIGN.md`, `CLAUDE.md`.

New test: `src/lib/no-time-ranges.test.tsx` renders every customer text (first and later), every live and proposed email (subject, words, html), every Settings default filled with a timed visit, the calendar entry words and the account Home and Visits screens (time told, not told, inside the cut-off, a one-off) and the checkout stand-in offers, and fails on `TIME_RANGE` (`src/emails/messages/voice.ts`, now also the voice rule): "window", "between 8 and 10", "8 to 10 am", "8 am to 12 pm", "8-10 am", "8:00 am - 10:00 am".

## Needs Hannah's words

1. **"We'll text you the time the day before."** (`timeLaterLine`, `src/lib/portal/channel-words.ts`; account Home, Visits, visit page, Reschedule, the checkout done step, the pass page, the booking confirmation's neighbours; also `We text you a reminder the day before.` in the booking email and "We remind you the day before." in the date emails). These sentences promise when the exact time will arrive. They were the window's sentence ("We'll text your window the day before.") and were already reworded to "the time" on Nov 19, so they are true to the exact-time rule. If a visit is now booked with an exact time at once, "the day before" may be the wrong promise. Options: (a) keep as is; (b) "We'll text you the time." (drops the promised day). Not changed.
2. **Reschedule sheet with nothing open**: "No open days left. Text Ryan." I removed "in this window" with no replacement. If you want a reason, it needs your words.
3. **Settings › Messages `{window}`**: it no longer appears in the placeholder list (it was replaced by `{time}` on Nov 19, so nothing on screen to relabel). Saved rows that still carry `{window}` now work as above. Say if you would rather they be shown as a warning in Settings.
4. **Staff screens** still draw a visit's span "8 to 10 am" from start plus length (section B). A staff-only calendar convention, not told to a customer. Decide whether the admin should say "8:00 am" (start only) everywhere, and the field app with it (it reads `windowLabel`, so that change belongs with the field builder).
5. **When does a customer first learn the exact time?** (see `windowTold` above.)

## Contract notes

`PortalVisit.window` and `windowTold`, `schedule.offerDays` `days[].window`, `VisitOut.window` (a MONTH), `PassVisit.window` (a month), `visit.window`, `schedule_run.window` and `settings.windows` keep their names. `PortalVisit.window` and `offerDays.window` already carry the exact start ("10:30 am"); none carries a range. The only new field is the optional `VisitFacts.minutes` (calendar length), additive.

## Gates

`npx tsc --noEmit` clean; `npm run check:design` ok; `npm run test:gate` 82/82; `npm test` 4512 passed, 1 failed (`src/api/v1/passes/checkout.test.ts` "expirePendingPasses", fails the same on the untouched base: not this change); story suites for account, checkout, `RescheduleSheet`, design-system, admin customer design, emails, walkthrough flows, review and booking: 34 files, 544 tests passed.
