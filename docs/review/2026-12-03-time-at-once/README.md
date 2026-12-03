# A time the customer picked is shown at once (Dec 3 2026)

Hannah's rule (settled): a Season Pass customer picks the DAY AND TIME for the visit whose season is open or near (buying in May: the spring turn-on) and a PREFERENCE (Early season / Our recommended / Late season) for the far visit (the fall blowout), which gets its day and time about two weeks before. A one-off booking picks a day and an exact time. So any visit with a booked exact time shows "Tuesday, May 5 at 10 am" at once, everywhere; only a visit with NO day yet shows its preference and the waiting words. A customer is never told a window or a range (`src/lib/no-time-ranges.test.tsx`).

What was wrong: `windowTold` (`src/lib/portal/window-told.ts`, true only once a `day-before` `message_log` row exists) gated every customer-visible time, because a pass visit's `visit.start_time` was only a stacked estimate. The gate also hid times the customer or the office had CHOSEN.

## Step 1. How a visit gets a start time today: chosen, or stacked?

"Can the code tell?" means: without a schema change, from the visit row and the `event` rows already written. The one fact that exists today is the newest `visit.scheduled` / `visit.moved` event: `placeVisit` writes `detail.startTime` on it only when a person gave a time (`src/api/v1/visits/handlers.ts:170`). A stored `start_time` that equals that event's `startTime` was chosen and is still intact; one that differs (or an event with no `startTime`) is an estimate.

| # | How the visit gets a start time | file:line | Stored `start_time` is | Can the code tell today? |
|---|---|---|---|---|
| 1 | Office Move dialog / Schedule dialog with a time (`visits.move` with `startTime`) | `src/api/v1/visits/handlers.ts:151` writes it after `orderDay`; `:163` texts it at once (`told: Boolean(input.startTime)`); `:170` puts `startTime` in the event | CHOSEN (by the office) | YES: newest `visit.moved`/`visit.scheduled` event has `detail.startTime` equal to the row. For a one-off it also survives `orderDay`; for a pass visit a later `orderDay` on that person and day can overwrite it, and then the equality fails, so it is not shown (honest) |
| 2 | Office New job with a day and time (`visits.create` -> `placeVisit`) | `src/api/v1/visits/office.ts:263` | CHOSEN (by the office) | YES, same event as row 1. A one-off with a time is also known by the existing `timeBooked` rule (`!isPass && startTime`, `src/lib/admin/move-rules.ts:9`), because nothing but a person writes a one-off's `start_time` |
| 3 | Office Move / drag / Place / Place all with a day only (`moveVisit` has no time argument) | `src/app/(admin)/admin/(shell)/actions.ts:68`; `placeVisit` `handlers.ts:147` sets `start_time` null, then `orderDay` | NULL for a one-off ("Any time"); an ESTIMATE for a pass visit (the stack, row 8) | YES: no `startTime` in the event, so not chosen |
| 4 | Customer Reschedule (`visits.pick`) | `src/api/v1/visits/handlers.ts:323` writes `startTime: null`; the event (`recordChange` `day-picked`) has no `startTime` | NULL at the pick, then an ESTIMATE if a pass visit | The customer picks a day only today (the pick writes no time, "no time is written in this step"). A customer-chosen time here needs step 7b |
| 5 | Season Pass checkout, days chosen by the customer (`passes.create` -> `holdChosenDays`) | `src/lib/pass/server/chosen-days.ts:57`; the step is days only (`checkout-days-step.tsx` `timed={false}`) | the ENGINE'S OFFER for the day (`chosen.start`, the start of the slot offered with the day), not something the customer chose; then `scheduleChosenDays` (`:111`) keeps it when the day is still open and `orderDay` (`:119`) restacks it | NO fact marks it chosen, and it is not: the customer picked a day. Never shown as a promise. The checkout is legacy (Dec 1: the booking form's pass path replaced it) |
| 6 | Renewal (`passes.renew` -> `holdChosenDays`) | `src/api/v1/passes/renew.ts:77` | same as row 5 | same as row 5 |
| 7 | Office sells a pass with days (`passes.sell` -> `holdOfficeDays`) | `src/lib/pass/server/chosen-days.ts:79`; `sell.ts:82` | the slot's offered start, or null when the typed day was not open | NOT chosen (the office types a day). No fact marks it |
| 8 | `orderDay` stacking | `src/lib/scheduling/server/order-day.ts:43` (pass visits only; a one-off keeps its own time or none, `:41`) | an ESTIMATE: from the person's start hour, each visit after the one before it | YES by absence: it is chosen only when the event says so (row 1). This change makes `orderDay` leave a chosen time alone |
| 9 | Scheduler run (`schedule.run`, nightly) | `src/lib/scheduling/server/run.ts:67` sets null, `:71` `orderDay` | an ESTIMATE (pass visits), NULL (one-offs) | YES: the event it writes has no `startTime` |
| 10 | Customer booking form (day and time, one-off and the near visit of a pass) | `bookings.create` is `notImplemented` (`src/api/v1/bookings/handlers.ts:34`); the form is Storybook only | the form holds `{ day, start }` (`DayTimePick`, `src/lib/booking/day-time.ts`) | nothing is stored yet: when it is wired it must write the time as chosen (see the backlog) |
| 11 | Visit moved by a person (`visits.move`) clears the time first | `handlers.ts:147` | NULL, then row 1 or row 3 | YES |

Summary. CHOSEN and knowable today: rows 1 and 2 (the office gave a time; a one-off keeps it, a pass visit keeps it until another `orderDay`). ESTIMATE: rows 3, 5, 6, 7, 8, 9. UNKNOWN until the real build: rows 4 and 10, because the customer's own pick of a time is not stored at all yet.

## What was changed because of the table

Wired (real code):
- `src/lib/portal/time-chosen.ts` (pure) and `timeChosen` / `timeShown` in `src/lib/portal/window-told.ts`: a time is SHOWN to a customer when the day-before text has told it OR when it was chosen (the rule above). `windowTold` itself is unchanged (it still means "the day-before text went out") and still gates `who` is coming.
- `loadVisitFacts` (`src/lib/messaging/data.ts`), the portal API (`src/api/v1/portal/load.ts`, `window`), and the pass page (`src/lib/pass/server/pass-page.ts`) read `timeShown`.
- `orderDay` keeps a chosen time (row 8).
- Words: see "Before and after" below.

Prototype only (Storybook fixtures and screens): the fixtures that stood for a visit the customer booked exactly now carry the exact time, and one fixture keeps the only case where a day has no chosen time (Ryan set the day).

## Before and after (every customer-visible string)

Every "after" is a string the product already had (`{day} at {time}`: `longDay`, `clock12`, `whenText`, `dayAtTime`); no copy was invented. A time appears only when it was CHOSEN; a visit with a day and no chosen time reads exactly as before.

| surface | before (a visit booked with a day AND a time) | after |
|---|---|---|
| Account Home, next visit card (`dayParts`) | heading "Wednesday, April 28", line "We'll text you the time the day before." | heading "Wednesday, April 28 at 10:30 am", no line |
| Visit page heading and sentence | "Wednesday, April 28. We'll text you the time the day before." | "Wednesday, April 28 at 10:30 am." |
| Visits list row (`rowOf`) | "Wed, Apr 28" | "Wed, Apr 28, 10:30 am" |
| Season Pass tab headline (`passHeadline`) | "Next up: spring turn-on, April 28." and "We'll text you the time the day before." | "Next up: spring turn-on, April 28 at 10:30 am." and no line |
| Season Pass tab visit line (`bookedWhen`) | "Wednesday, April 28" (the time only when a prototype `times` map was passed) | "Wednesday, April 28 at 10:30 am" from the visit's own `startTime` |
| Done step, "What happens next" (`nextLines`), for a visit with `timeChosen` | lead "Tuesday, May 4", text "Spring turn-on. We'll text you the time the day before. Ryan turns the water on..." | lead "Tuesday, May 4 at 10:00 am", text "Spring turn-on. Ryan turns the water on..."; the Google calendar entry starts at 10:00 |
| Booking confirmation email, text and html (live and proposed) | "Ryan will be there Wednesday, May 5 at 8:00 am. We text you a reminder the day before." / preheader "We text you a reminder the day before. Add it to your calendar below." | "Ryan will be there Wednesday, May 5 at 8:00 am." / preheader "Add it to your calendar below." (a booking with no time keeps both reminder sentences) |
| Date-set, date-moved, two-weeks-out texts and emails, booking email, purchase confirmation (`loadVisitFacts`) | a pass visit's time never appeared before the day-before text | the time appears at once when it was chosen (the existing `{time}` placeholder: "your spring turn-on is Wednesday, May 5 at 10:00 am."); a stacked time still reads as the day only |
| Portal API `PortalVisit.window` | null until the day-before row existed | "10:30 am" at once when chosen (`windowTold` still means the day-before text went out; `personFirstName` still waits for it) |

Unchanged on purpose: a visit with no day shows its preference and "We'll schedule it about two weeks before and tell you the day." (`waitingDay`); a day with no chosen time (Ryan set the day, a day-only Reschedule) shows the day and "We'll text you the time the day before."; the legacy checkout's days step (days only) keeps its line. Who is coming (`who`, `personFirstName`) stays with the day-before row: it is not something the customer picked.

## Where `timeLaterLine` and its siblings still live (item 5)

Reachable only for a visit with a day and no chosen time:
- `timeLaterLine` (`src/lib/portal/channel-words.ts`): `dayParts` (account Home, Visits, the visit page: a day set by Ryan, a day-only Reschedule), `passHeadline` (same), `RescheduleSheet` after a day-only pick (`visits.pick` writes no time), `nextLines` for a day with no `timeChosen`, and the legacy checkout days step (`checkout-days-step.tsx`, days only).
- "We text you a reminder the day before." and "We remind you the day before.": the booking confirmation email only for a booking with NO time (`booking-and-staff.ts`, `design/messages.ts`). "We remind you again the day before." in the two-weeks-out email (`date-messages.ts:49`, `design/messages.ts:78`) is a reminder that exists whatever the visit, not a promise of its time; unchanged.

In the prototype a day with no chosen time is still reachable (Ryan's Place and Place all give a day and no time), so the strings stay live; the stories that show it are named below.

## Story ids changed

Fixtures (`account-fixtures.ts`): `passJob` turn-on now has `window: "10:30 am"`, `oneOffJob` has `window: "1:00 pm"`, new `passJobDayOnly` keeps the day-only state.
- `Screens/Account` (`AccountScreens.stories.tsx`): HomePhone, HomeLaptop, HomeInvoiceSentPhone, HomeInvoiceSentLaptop, HomeInsideCutoffPhone, HomeInsideCutoffLaptop, HomeOneOffNoPassLaptop, VisitsPhone, VisitsLaptop, VisitsTwoPropertiesPhone, VisitsTwoPropertiesLaptop, VisitNoPhotosPhone, VisitNoPhotosLaptop, VisitBookedPhone, VisitBookedLaptop, VisitInsideCutoffPhone, VisitInsideCutoffLaptop, VisitOneOffPhone now show the time.
- `AccountDayTime.stories.tsx` and `PassPurchase.stories.tsx` and the customer walkthrough scenes (`PhoneScenes.tsx`): they read the same fixtures, so the same visits show the time; their `times` maps agree (10:30, 1:00 pm) and are ignored when the visit carries its time.
- `Blocks/NextVisitCard` (`NextVisitCard.stories.tsx`): BookedPhone, BookedLaptop, InsideCutoffPhone, InsideCutoffLaptop now "Wednesday, April 28 at 10:30 am" with no line; new DayOnlyPhone keeps the old day-only words.
- `Blocks/VisitPage` (`VisitPage.stories.tsx`): BookedPhone, BookedLaptop, InsideCutoffPhone, InsideCutoffLaptop, OneOffNoCardPhone, InstallPhone, PhotosPhone, PhotosLaptop, PhotosEmptyPhone, PhotoUploadFailedPhone, PhotoTooBigLaptop (all built on the base model) now show the time; new DayOnlyPhone keeps the old words.
- Booking form (`BookingForm*`, `BookingFormPass`): already stated the exact time of the exact visit and the preference of the far one (`booking-pass-model.ts`); no change, and no story shows "We'll text you the time the day before." (its play function asserts it is absent).
- Season Pass checkout (`CheckoutFlow` stories): days only today (`timed={false}`) and the stack's offered start is not a choice, so nothing there shows a time and the days step keeps its line; `Screens/Checkout day and time` (legacy, hidden) already picks a day and time.

## Tests

`src/lib/portal/time-chosen.test.ts` (the rule), `src/lib/portal/time-at-once.test.tsx` (Home, the visit page, Visits, a one-off, the Season Pass tab: time shown and no `timeLaterLine`; a day-only visit still says it; the far visit shows its preference and no time), `src/api/v1/portal/portal.test.ts` (the API: a chosen time at once and who still waits; a stacked pass time hidden until told, shown when its placement event recorded it, hidden again once the stack overwrites it), `src/lib/scheduling/server/order-day.test.ts` (a chosen pass time survives `orderDay`), `checkout-done.test.tsx` (the done step), `src/emails/templates.test.ts` (the booking confirmation). `src/lib/no-time-ranges.test.tsx` is unchanged and green.

## Real-build backlog (needs schema)

What is not knowable today, and so is NOT shown as a promise:
1. A customer-chosen time at Reschedule (`visits.pick`, `handlers.ts:323`) and at the booking form (`bookings.create`, not implemented): nothing stores the time. Needed: a stored fact `visit.time_booked` (boolean, or `visit.start_chosen_at` timestamp) written in the same update as `start_time` by `bookings.create`, `visits.pick` (with the `start` the customer taps), `visits.move` / `placeVisit` and `holdChosenDays` once the checkout asks a time; cleared with `start_time` when a visit is cleared or moved without a time; and read instead of the event-equality rule by every reader below. A migration and `src/db/schema.ts` change: out of bounds for this builder.
2. A pass visit's chosen time is only provable while the placement event's `startTime` still equals the row. `orderDay` now leaves it alone, but `visits.move` for a pass visit still calls `orderDay` first and writes the time after (`handlers.ts:149-151`), so two placements on one person-day can briefly restack the other: the `time_booked` fact removes the dance.
3. `holdChosenDays` (checkout, renewal) and `holdOfficeDays` (`passes.sell`) store the engine's offered start, not a choice. When the pass checkout (or the booking form's pass path, once wired) asks for a time, they must write it as booked.

Every reader that would switch from `timeChosen` (events) to the stored fact: `src/lib/portal/window-told.ts` (`timeChosen`, `timeShown`), `src/lib/messaging/data.ts` (`loadVisitFacts`), `src/api/v1/portal/load.ts` (`window`), `src/lib/pass/server/pass-page.ts`, `src/lib/scheduling/server/order-day.ts`, `src/lib/admin/move-rules.ts` (`timeBooked`) with `src/lib/admin/live.ts`, `src/lib/admin/shape.ts` and `src/api/v1/visits/handlers.ts:120` (the Move dialog's "always text" rule, which today still uses `windowTold` and the one-off rule, not `timeChosen`), the checkout's `passForDone` (`timeChosen` on `PassVisit`), and the admin's Time column.

Not done: the admin side (`timeBooked`, Move) was not switched to `timeChosen` (office screens are another builder's). The real `who` is still gated to the day-before row.
