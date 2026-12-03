# Every customer place that picks or shows a day (Dec 3 2026)

> **The walk's storyline (Dec 3 2026, `docs/review/2026-12-03-customer-run-through/README.md`).** One customer, Andrea Dalton, 480 Briggs St, Erie CO 80516, 8 zones, Visa ending 4242, (970) 555-0123, andrea.dalton@example.com. Today is Wednesday, April 14, 2027. She has a spring turn-on booked for Wednesday, April 28 at 10:30 am, a repair done April 8 with a $145 invoice due April 22, a paid repair from last November, and no Season Pass. What she books or buys in the walk is in every later step; a Reschedule moves the day and the time everywhere; every amount is the catalogue's for 8 zones ($145 turn-on, $145 repair, $115 fall blowout). Each Prototype-only situation states its own today in that README.

The owner's rule: if a visit has a day it has an EXACT time, picked by the customer when they book, shown at once everywhere. Season Pass: the visit whose season is open or near (inside `exactWithinDays`) takes a DAY AND TIME; the far visit takes a PREFERENCE and is given a day and exact time about two weeks before. A one-off takes a day and an exact time. Never a window, never "We'll text you the time the day before" for a time someone picked.

Screenshot pairs in this folder: `home-phone-375`, `home-phone-320` (before and after: the heading, and the pass card now agrees with the next visit), `days-phone-375-before` (the old checkout, days only). Method: read every customer screen's code and stories; looked at the ones changed at 375 and 1280 (and 320 for headings with a time).

## Part 1. The audit (before this change)

| # | Surface (prototype story ids / wired file) | Picks | Then shows | Verdict before |
|---|---|---|---|---|
| 1 | Booking form, a one-off (`customer-booking-form--day-*`, `--booked-*`, `--confirm-*`; `src/app/(booking)/booking/_screens/booking-day.tsx`) | day + time (`DayCalendar` timed, `TimeChips`) | "Tuesday, May 4 at 10:30 am" on Review and Booked | OK |
| 2 | Booking form, Season Pass path (`customer-booking-form-season-pass--april-day-*`, `--october-day-*`, `--*-preference-*`, `--*-confirm-*`) | near visit: day + time; far visit: `TimingChoice` preference | Review rows "Tue, May 4, 10:30 am" and "Preference: Our recommended, mid October"; booked card the same | OK (stale comments said "a day only": fixed) |
| 3 | Booking form, signed-in short path and "A customer we know" (`customer-signed-in-booking--*`, `customer-a-customer-we-know--*`) | day + time | same as 1 | OK |
| 4 | Season Pass checkout, "Your days" (`screens-checkout--days`, `--phone-days`, `--walkthrough*`; `checkout-days-step.tsx`) | DAYS ONLY (`timed={false}`) for all three visits, with a first-day preselect; the far visits also got days | "Tuesday, May 4" and "We'll send you the time the day before." (done step, step line) | WRONG |
| 5 | Checkout done step (`screens-checkout--done`, `--phone-done`; `checkout-next.ts`) | n/a | day + "the time the day before"; a far visit "Ryan sets the day" | WRONG (follows 4) |
| 6 | Renewal (`screens-checkout--renewal`; the booking form's renewal path in `customer-walkthrough-clickable--*`) | checkout renewal: days only; booking-form renewal: OK | days only | WRONG (checkout) / OK (booking form) |
| 7 | Account Reschedule, `Screens/Account` stories (`screens-account--home-*`, `--visit-*`) | DAY ONLY (stories passed `days`) | "Moved to Friday, April 30." "We sent you the new day. We'll send you the time the day before." | WRONG |
| 8 | Account Reschedule, `Screens/Account day and time` (`screens-account-day-and-time--*`) | day + time | "Moved to {day} at {time}." | OK |
| 9 | `Blocks/RescheduleSheet` and `Blocks/VisitPage` stories | day-only twin was the default (`blocks-reschedulesheet--open-phone`, `blocks-visitpage--*`) | as 7 | WRONG |
| 10 | Wired account pages (`src/app/(account)/account/page.tsx`, `visits/[visitId]/page.tsx`, `pass/page.tsx`: `days` and `changeMyDay`) | DAY ONLY | day only | WRONG, cannot be fixed in the UI: `visits.pick` takes no start (Part 3, item 3) |
| 11 | Add the July inspection from the account (`blocks-addinspectiondialog--day`, `--preference`; `AddInspectionDialog.tsx`) | within the exact window: day + time (Add disabled until a time); else a preference | "{day} at {time}" / "Preference: ..." | OK |
| 12 | Account Home, Visits list, visit page, Season Pass tab (`screens-account--*`, `screens-account-season-pass-purchase--*`, `screens-passpage--*`) | n/a | exact time for a visit with a chosen time (Dec 3 time-at-once); preference for a far visit | OK, but the DATA disagreed (see 13) |
| 13 | Account fixtures: pass card vs jobs (`screens-account--home-phone`) | n/a | the card read the admin snapshot pass: "May 3 ✓", "July", 6 zones; the next visit said "Wednesday, April 28 at 10:30 am", 8 zones; `aprilPass` had the blowout "Early" while `passJob` said "Our recommended" | WRONG (one customer, two stories) |
| 14 | The next-visit heading at 375 and 320 | n/a | "Wednesday, April / 28 at 10:30 am" (broke inside the date) | WRONG |
| 15 | Customer walkthrough (`customer-walkthrough-clickable--walkthrough`, the 15 steps and the "Prototype only" situations) | booking form (OK), Reschedule timed (OK) | the pass card on Home and the Season Pass tab read the snapshot pass (13) | WRONG (data only) |
| 16 | Messages and emails (`messages-*`, `src/emails/*`) | n/a | the time at once when chosen (time-at-once) | OK |

## Part 2. What changed, per surface

| Surface | Change | Story ids (look at 375 and 1280) |
|---|---|---|
| Checkout "Your days" (4, 5, 6) | The visit open now (`exactKindsOf`: the booking form's `nextVisitPlan` rule) asks a DAY AND TIME on the one `DayCalendar` with `TimeChips` (the soonest day selected, no time chosen for the customer, "Pick a time." when Continue is pressed without one); a far visit asks only `TimingChoice` and its one sentence (`SCHEDULE_NOTE`). The tapped start goes to `passes.create` in the existing `days[].start`; the far visit sends no day. The order summary and the done step say "{day} at {time}" (done step: `timeChosen`) and, for a far visit, "Preference: Our recommended, mid October" plus the one scheduling sentence. `offerDaysWith` now hands the screen every open start. The old "Checkout day and time" story (both visits timed) was removed: it is now the real step. | `screens-checkout--days`, `--phone-days`, `--renewal`, `--done`, `--phone-done`, `--walkthrough` (+ `--walkthrough-test`) |
| Reschedule (7, 9) | Every `Screens/Account` story passes `offers` and `onRescheduleTime`: the sheet is the timed one ("Pick another day and time", "Move it to {day} at {time}", "Moved to {day} at {time}."). `Blocks/RescheduleSheet` and `Blocks/VisitPage` default to timed; the day-only twins are hidden (`DayOnly*`, still run by the story tests) because the live account page still needs them. | `screens-account--visit-booked-*`, `--home-*`, `blocks-reschedulesheet--open-*`, `--moved-phone`, `--no-day-phone`, `blocks-visitpage--*` |
| Account data (13, 15) | `passOf(job)` (account-fixtures) reads the pass card, the Season Pass tab and the walkthrough's `passFor(jobs)` off the pass JOB: one customer, the same visits, days, times, preferences, zones and number. `aprilPass` is `passOf(passJob)`; the blowout is "Our recommended, mid October" everywhere. A Reschedule in the walkthrough moves the card with it. | `screens-account--home-phone`/`-laptop`, `screens-account-day-and-time--*`, `screens-account-season-pass-purchase--*`, `customer-walkthrough-clickable--walkthrough` |
| Headings with a time (14) | New block `DayAtTime`: the line breaks between the day and "at 10:30 am", never inside the date. Used by the next-visit card and the Season Pass tab headline. Checked at 320, 375 and 1280. | `blocks-dayattime--phone`, `--laptop`, `--day-only`, `screens-account--home-phone` |
| Booking form (1, 2, 3) | No behavior change (already right). Stale comments that said a pass visit takes "a day only, as the checkout asks" were corrected. | unchanged |
| July inspection (11) | No change (already right). Covered by a new test. | unchanged |
| Wired pages (10) | NOT changed on purpose (see below). | n/a |

Tests: `src/lib/portal/customer-time.test.tsx` (checkout, Reschedule, the inspection add-on, the coherent account: each picks a day and a time and finds "{day} at {time}" on the next screen and none of `timeLaterLine`), the changed checkout tests, `src/lib/no-time-ranges.test.tsx` and `src/lib/portal/time-at-once.test.tsx` unchanged and green.

## What I could not make true in the UI (Part 3 has the backend list)

- The live account pages still offer a day-only Reschedule: `visits.pick` writes `startTime: null` (`src/api/v1/visits/handlers.ts:323`). Passing a time through would show something the server throws away, so the live pages are untouched and the day-only sheet stays for them.
- `bookings.create` is `notImplemented` (`src/api/v1/bookings/handlers.ts:37`): the booking form's time is kept in the story's state only.
- The checkout's far July inspection holds its preference in the browser only (`passes.create` has no inspection preference). Renewals carry no preferences.
- No stored "time was chosen" fact exists, so a tapped time can be restacked by `orderDay` and the checkout's start is only as good as that.

Everything above, with file and line, size and what breaks if skipped, is in `docs/plans/2026-12-03-exact-time-backend-changes.md`.
