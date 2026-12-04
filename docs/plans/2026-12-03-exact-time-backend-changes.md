# Exact time: every backend change the rule needs (Dec 3 2026)

The rule (the owner's, settled): if a visit has a day it has an EXACT time, picked by the customer when they book, and the customer sees it at once everywhere. Season Pass: the visit whose season is open or near (inside `exactWithinDays`) takes a day AND a time; the far visit takes only a timing preference (Early season / Our recommended / Late season) and is given a day and an exact time about two weeks before. A one-off takes a day and an exact time. Never a window, never "we'll text you the time the day before" for a time somebody picked.

The prototype (Storybook) now does all of this on every customer screen. This list is what the real build has to do so the real system matches it. Nothing here is built; nothing here touches the database, a migration or `src/db/schema.ts` in this change.

## In plain English (for the owner)

1. The system has no place to save "this time was picked by the customer", so today a time the customer taps can be lost or looked like a guess. We need one saved fact on every visit: "its time was chosen".
2. When a customer books a one-off online, the booking has to save the day and the time they tapped. Today the online booking is not connected at all (it is a drawing).
3. When a Season Pass is bought, the near visit has to save the day and time tapped, and the far visit has to save only the preference.
4. When a customer moves a visit from their account, the day AND the time they tapped must be saved. Today it saves only the day and wipes the time.
5. The tool that orders a person's day (it stacks visits from 9 o'clock) must never move a time somebody chose.
6. Two weeks before a far visit, the system has to give it a day and an exact time (not just a day), save it as given, and text it.
7. Every message, email, calendar file, and the account must read that saved fact, so the time shows at once instead of waiting for the evening-before text.
8. The 24-hour change cut-off has to count from the booked time, and the office must see and respect booked times when it moves a visit.
9. We need a way to hold a time for a few minutes while the customer finishes booking, so two people cannot take the same time.
10. A few smaller pieces (the July inspection's preference, renewals remembering preferences, the office's pass sale) have to carry the same rule.

## The list

Size: S is under a day, M is a few days, L is a week or more. "Breaks" says what goes wrong if it is skipped. File:line is where it reads or writes today (lines as of this branch).

### 1. A stored fact: the time was chosen (L, the foundation)

- **What changes.** `visit` gets `time_booked` (boolean) or `start_chosen_at` (timestamp), written in the same update as `start_time`, cleared with it. Migration plus `src/db/schema.ts` (`visit.startTime` is at `src/db/schema.ts:326`).
- **Why.** Today "was this time chosen?" is guessed from the newest placement event (`timeIsChosen`, `src/lib/portal/time-chosen.ts:13`; `timeChosen` and `timeShown`, `src/lib/portal/window-told.ts:39,53`). That guess is wrong after the day is restacked, and it cannot see a time the customer picked at all.
- **Reads/writes today.** Readers: `src/lib/messaging/data.ts:48-49` (`loadVisitFacts`), `src/api/v1/portal/load.ts:63`, `src/lib/pass/server/pass-page.ts:36`, `src/lib/scheduling/server/order-day.ts` (the `chosen` set), `src/lib/admin/shape.ts:233,256` and `src/lib/admin/live.ts:135,170` (`timeBooked`), `src/api/v1/visits/handlers.ts:120`. Writers: none (that is the gap).
- **Breaks if skipped.** Every item below stays a guess; a customer's chosen time can show as "the day only" or be overwritten.
- **Do after it:** switch each reader above from the event guess to the stored fact and delete `timeChosen`/`timeShown`/`timeIsChosen`.

### 2. `bookings.create` (L)

- **What changes.** The handler is `notImplemented` (`src/api/v1/bookings/handlers.ts:37`). It must create the customer (or find the address on file), property, job with its lines, and the visit with `scheduled_on`, `start_time`, the person (from the slot) and the stored "chosen" fact; queue the booking confirmation; write one `visit.scheduled` event by `customer`.
- **Why.** The booking form is the main door for a one-off and for a Season Pass. Its day-and-time step is done in the prototype (`src/app/(booking)/booking/_screens/*`), nothing is saved.
- **Breaks if skipped.** The customer picks a time that nobody keeps.
- **Needs:** the held-time piece (item 9) so the picked slot is still open when it is saved.

### 3. `visits.pick` takes a start (M)

- **What changes.** `visits.pick` (`src/api/v1/visits/handlers.ts:303`) accepts `start` ("HH:MM") with the day, checks the start is one of that day's open slots (`offers[].slots`), writes it with the chosen fact. Today it writes `startTime: null` (`handlers.ts:323`) and says "no time is written in this step".
- **Why.** Reschedule (`RescheduleSheet`, timed mode) is built and shown in the prototype; the live account page still draws the day-only sheet because the action cannot take a start (`src/app/(account)/account/page.tsx`, `actions.ts:28` `changeMyDay(visitId, day)`, `changeMyDayByLink` `actions.ts:52`, `account-data.ts:40` `loadDays` returns days only).
- **Then the account pages** pass `offers` (already returned by `visits.areaDays`, `handlers.ts:285`) and `onRescheduleTime`, and the day-only sheet mode (`RescheduleSheet` without `offers`) is deleted.
- **Also:** the date-moved text and email, the history line and the Home alert for staff must carry the new time (`queueDateMessage`, `handlers.ts:~325`; `alertCustomerChange`).
- **Breaks if skipped.** The customer can only move to a day; the time they had is lost and "the time the day before" comes back.

### 4. The Season Pass checkout and renewal keep what was tapped (M)

- **What changes.** `holdChosenDays` (`src/lib/pass/server/chosen-days.ts:57`, called from `src/api/v1/passes/handlers.ts:227` and `renew.ts:77`) already receives `start` per day and writes it, but (a) the checkout asked only for a day until now, (b) `scheduleChosenDays` (`chosen-days.ts:111`) keeps the time only if the offer is still open and then `orderDay` (`chosen-days.ts:119`) restacks it, and (c) it does not write the chosen fact. Write the fact, skip restacking for a chosen visit, and refuse a start that is not an open slot.
- **`offerDaysWith`** (`src/lib/pass/server/checkout.ts:198`) now passes each day's open starts (`times`) to the screen; that part is done in this change.
- **`passes.create` has no `inspectionPreference`** (`handlers.ts:209-211` takes the turn-on and blowout preferences only). The checkout's far July inspection holds its preference in the browser only. Add the field and store it (the account's add-on already does, `pass-page-model.ts:168`).
- **Renewals** carry no preferences: `RenewalPrefill` (`src/app/(checkout)/season-pass/checkout/_screens/checkout-submit.ts`) has none, so a renewal asks again. Carry the last season's preference per kind ("kept for every season").
- **Breaks if skipped.** The checkout shows a time the server restacks; a far inspection's preference is lost.
- **Note.** The website's pass entry already lands in the booking form's pass path (Dec 1), so this is mainly the renewal link and the flagged checkout.

### 5. `orderDay` never moves a chosen time (M)

- **What changes.** `orderDay` (`src/lib/scheduling/server/order-day.ts:43`) stacks a pass visit from the person's start hour unless the visit is in the `chosen` set. Make the chosen set the stored fact (item 1) and stack only the visits that are not chosen around the chosen ones (it already moves `minute` past a chosen visit, line ~52).
- **Also:** `visits.move` clears the time first (`handlers.ts:147`) then writes it (`151`), so two placements on one person-day can briefly restack each other; with the stored fact the dance goes away.
- **Breaks if skipped.** A time the customer picked is moved when anyone else is placed that day.

### 6. Two weeks before: a far visit is given a day AND an exact time (M)

- **What changes.** The scheduler run (`src/lib/scheduling/server/run.ts:67` sets `startTime: null`, `:71` `orderDay`) and the nightly `queueDueRuns` (`src/lib/scheduling/server/daily.ts:76`) place a far visit about two weeks before its season window. They must choose a slot with `offerFor` (the same rule that offers days), write the day AND the start with the stored fact set to "given", send the two-weeks-out text with the exact time, and the customer's signed link still offers Reschedule.
- **Why.** The owner's rule: the far visit "is given a day and exact time about two weeks before"; today the run gives a day and a stacked estimate.
- **Breaks if skipped.** The two-weeks-out message can only say a day; the visit has a day with no exact time, which is exactly what the rule forbids.

### 7. Messages, emails, calendar and the account read the stored fact (M)

- **What changes.** After item 1: `loadVisitFacts` (`src/lib/messaging/data.ts:25-60`) returns `startTime` whenever the fact is set; `PortalVisit.window` (`src/api/v1/portal/load.ts:124-127`) likewise; the pass page (`pass-page.ts:36`); the `.ics` and Google calendar entries (`src/emails/calendar.ts`, run for the visit's own minutes) start at that time; `timeLaterLine` (`src/lib/portal/channel-words.ts`) is then only for a day Ryan set with no time, and for the office's Place (item 11).
- **Day-before message.** It stays (a reminder), but it no longer introduces the time (it is already known); `windowTold` (`src/lib/portal/window-told.ts:16`) stops gating the time and keeps gating only `who` is coming (`messaging/data.ts:57`, "The person goes with the window"). Decide whether `who` should also be told at once; today it waits for the day-before text.
- **Breaks if skipped.** The prototype shows the time at once and the real account and texts still wait until the evening before.

### 8. The 24-hour change cut-off counts from the booked time (S to M)

- **What changes.** `cutoffAt` and `withinCutoff` (`src/lib/portal/change-day.ts:44,49,57`) use "midnight Mountain at the start of the day before the visit's day". With exact times the rule may count 24 hours back from the booked time. Owner decision first (the settled rule was the day before), then change `changeFor` (`change-day.ts:75`), the `visits.pick`/`cancelSelf` refusals, and the words ("Customer can change online until ...").
- **Breaks if skipped.** Nothing breaks; the rule stays "the day before". Only change it if the owner wants the clock rule.

### 9. Hold a time while the customer finishes booking: `schedule.hold` (L)

- **What changes.** A short hold (a few minutes) on the slot the customer tapped so two customers cannot take it, released on timeout or when the booking is saved. The design calls it `schedule.hold` (engine design 7b); it does not exist. Needs a store (a small table or a cache key per slot) and a release job.
- **Why.** The calendar shows a time as open; two customers can tap the same one.
- **Breaks if skipped.** The last booking to save wins and the other gets a refusal after they thought it was theirs; `bookings.create` and `visits.pick` must at least re-check the slot and refuse in plain words.

### 10. Office screens respect booked times (M)

- **What changes.** `timeBooked` (`src/lib/admin/move-rules.ts:9`) is "told or a one-off with a start" and drives the Move dialog's "always text" rule and `visits.move` refusing `notify: false` for a booked time (`handlers.ts:120-122`). Switch to the stored fact (item 1). The Move dialog's time list should offer only the day's open slots (`FindATime`); `visits.move` with a chosen time already texts it. Place and Place all give a day and **no** time (`placeFor`, "Any time"): by the rule a day set by the office with no time is the one allowed exception, so the office either picks a time or the customer's message says the time is to follow (that sentence is `timeLaterLine`, kept for exactly this case).
- **Also:** the admin Time column, the day's stop list and Today read the fact.
- **Breaks if skipped.** The office can move a customer's chosen time silently or without the "texts the customer" step.

### 11. `passes.sell` and the office's New job give a time (S)

- **What changes.** `holdOfficeDays` (`chosen-days.ts:79`, called from `src/api/v1/passes/sell.ts:82`) writes the slot's offered start (or null) with no choice. When the office types a day it should also take a time and write it as chosen; with no time it stays a day-only visit (item 10's exception).
- **Breaks if skipped.** The office's pass sale shows a day with no exact time.

### 12. The `exactWithinDays` rule reaches the server (S)

- **What changes.** The near/far split (`nextVisitPlan`, `src/lib/booking/pass-visits.ts`, with `timing.exactWithinDays` from `seasonTiming`) is a front-end rule today. `passes.create`, `bookings.create` and the add-inspection action must run the same rule and refuse a day for a far visit (or a preference for a near one) so a client cannot ask for the wrong kind.
- **Breaks if skipped.** A stale or edited request can book a far visit on a day, or leave a near visit with a preference and no time.

### 13. The step 7b leftovers in CLAUDE.md that are the same thing (M)

`CLAUDE.md` "Step 7a" lists what waits for 7b: the day-and-time screens on checkout and portal (this change does the screens), `schedule.hold` (item 9), `visits.pick` taking a start (item 3), "the 24-hour lock counted from the booked time" (item 8), the day headers' fill and towns reading the rule, Order the day leaving booked times alone (item 5), and the drops of `area`, `settings.windows`, `bufferPercent*` and `capacityFor`'s buffers (`slots.ts`, `schedule.ts`, `run.ts` still schedule with them). Those drops are the same project: while the old buffer rules still schedule, a stacked time and an offered slot can disagree.

## Order to build

1 (the fact) first. Then 3 and 2 with 9 (the customer picks and it is kept), then 5 and 4, then 7 (everything reads it), then 6, 10, 11, 12, and 8 last (decision). Items 1, 2, 3, 5, 7 are the ones the customer notices.

## What the prototype did NOT pretend

- The live account page still uses the day-only Reschedule (`src/app/(account)/account/page.tsx`, `visits/[visitId]/page.tsx`, `pass/page.tsx` pass `days` and `onReschedule`); only the stories pass `offers` and `onRescheduleTime`. Changing the live page before item 3 would show a time the server throws away.
- The checkout sends the tapped time in `days[].start` (the field already exists), but until items 1, 4 and 5 it can be restacked.
- `inspectionPreference` in the checkout is browser-only until item 4.

## Two-way texting (Dec 4 2026, from `2026-12-04-messages-two-way-research.md`; not built)

The phone app's Messages tab is a back-and-forth thread per customer, as Jobber's is. The prototype's replies are sample data. What the backend needs:

- **Store inbound texts.** `src/lib/messaging/inbound.ts` today acts only on STOP and START and drops everything else. Every inbound text becomes a `message_log` row (direction in, the body, Twilio's message id, the time), written by the Twilio webhook after its signature check.
- **Match by phone.** The sender's number is matched to a customer (and so to the customer's property and open visit); more than one match is the customer with the newest visit.
- **Unknown numbers.** A number with no customer is a thread of its own, titled with the number, until someone makes it a customer.
- **Unread, shared per organization.** One read marker per thread, set when anyone opens it and cleared by a new inbound text; "Mark as unread" sets it again. The Messages tab count is the number of unread threads the signed-in person may see (a tech: threads of customers on their own visits).
- **Sender on outbound texts typed by a person.** `message_log` records who typed it (the person), so the thread can say "Ryan"; automatic messages say Trailhead.
- **Push.** A notification for each new customer text with the customer's name and the words, opening that thread (the Push kinds in `push-model.ts`).
- **The office (desktop) gets the same conversation view**, so a reply Ryan reads in the field is read in the office.
- **STOP** keeps its handling and shows in the thread's composer area as the office's own sentence.
