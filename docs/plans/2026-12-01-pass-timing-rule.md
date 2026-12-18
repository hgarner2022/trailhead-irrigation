# Season Pass timing rule (Dec 1 2026)

Hannah: "probably less than 2 weeks out or something, I don't know". We schedule a visit about two weeks before it anyway, so the same two weeks decides whether a customer picks a day now.

## The rule

1. **Which visits a pass holds (Hannah, Dec 1 2026):** the pass runs on the calendar year and is named for it ("Season Pass 2027", visits listed beneath, never a date range). It holds this year's turn-on and blowout whose window has not closed, counted from the day it is bought; once the blowout window has closed (after Nov 15) nothing is left, so the pass is next year's and holds both of next season. The July inspection is an add-on, held only while this year's July has not closed. A buyer whose turn-on has passed is also asked next spring's turn-on timing: it is **not** part of the pass, it is carried into the January renewal, which covers the full next season (nothing is charged in January; each visit is charged after it happens).
2. **How each visit is booked:** if the visit's window is open now or opens within **14 days** (`timing.exactWithinDays`), the customer picks an **exact day and time** on the calendar (Hannah, Dec 1 2026: "If the calendar is up, a time should be there"; one rule wherever a `DayCalendar` is shown: the booking form's pass path, the single visit, Add inspection, Reschedule). This replaces the earlier "day only, time told the day before" idea for exact visits; "We'll send you the time the day before." now belongs only to a visit that truly has no time chosen. Still day-only until the real scheduler (7b): the Season Pass checkout's "Your days" step (`checkout-days-step.tsx`, `state.days` and `passes.create` carry a day), `pass-page-model.ts` `timeLaterLine` for a scheduled visit with no time, `words.ts`/`window-told` (a window is told the day before, only for visits booked without a time). Otherwise they give a **timing preference** (Our recommended, Early season, Late season, with the month under each) and we schedule it about two weeks before and tell them the day.
3. **N is backend data (Hannah, Dec 1 2026: "this should always be backend data, not hard coded").** `settings.seasonPass.exactWithinDays` (default 14, whole days 1 to 60) is edited in Settings › Services › Season Pass timing, together with the turn-on's "Our recommended" span (May 1 to 15 until saved), and read through `seasonTiming` (`src/lib/settings/season-windows.ts`) by the booking form, the account's add-inspection dialog, the scheduler and the walk.

The windows are each service's bookable dates in Settings › Services, read through the same `seasonTiming`; the seed (`defaultWindows`) is only what an empty database and Storybook start with: turn-on Apr 15 to May 31, inspection Jul 1 to 31, blowout Oct 1 to Nov 15. A test (`season-literals.test.ts`) fails when a season date is written in code outside the seed, tests and fixtures. The month words ("Early May") are derived from these dates, never typed.

## What a pass bought in each month holds

| Bought | Spring turn-on | Fall blowout | Next spring's turn-on (renewal, not held) |
|---|---|---|---|
| January to Mar 31 | preference | preference | not asked |
| Apr 1 to May 31 | exact day (window opens Apr 15; open from then) | preference | not asked |
| Jun 1 to Sep 16 | closed, not held | preference | preference asked |
| Sep 17 to Nov 15 | closed, not held | exact day (window opens Oct 1) | preference asked |
| Nov 16 to Dec 31 | the pass is next year's: preference | next year's: preference | (this is it) |

The July inspection add-on, same rule, this year only: bought Jan to Jun 16 it is a preference (window opens Jul 1); Jun 17 to Jul 31 an exact day; from Aug 1 it is not offered with the pass (see open question 2).

## Same rule from the account

"Add July inspection" on the pass page: if July is open or opens within 14 days the customer picks a day on the calendar, otherwise a timing preference (Early, Mid or Late July). The add-on shows as a visit on the pass with that day or preference. (Dec 17 2026: the calendar's days and times are the server's open times for the yard, `passes.inspectionDays`, on the saved timing; `passes.addInspection` books the picked day and time as chosen by the customer or keeps the preference on the inspection visit.)

## Settled (Hannah, Dec 1 2026)

- Calendar-year term; the name stays "Season Pass 2027" with its visits beneath; a Nov 1 to 15 buyer gets this fall's blowout as a day and the spring turn-on through the renewal with the preference taken at purchase. If no blowout day is open, the booking's day step says so before the card, as it does for any visit with no open day.

## Open questions for Hannah

1. ~~Does the blowout window hard-close Nov 15?~~ **Settled (Dec 1 2026): it is backend data.** The window is the blowout service's bookable dates in Settings (Nov 15 only until changed); a window that ends Nov 30 gives a Nov 20 buyer this fall's blowout (story "Blowout window to Nov 30, day").
2. **Settled (Hannah, Dec 1 2026): the July inspection renews only if the customer chose it** in the first place; a pass without it renews without it. Still open: can a customer add NEXT July's inspection after this July has closed? Until decided, an add-on bought after July is not offered with the pass.
3. **Words needed:** one sentence saying next spring's turn-on is scheduled with the renewal. The form shows only its name ("Spring turn-on 2028") and the existing scheduling line until Hannah gives it.
4. **The real checkout** still runs the old rule (`passKindsOn`); switching it is real-site work. The inspection preference also needs a stored field.

## Real build (what still reads the seed)

The prototype and the live code both go through `seasonTiming`; a caller handed no timing reads the seed (`DEFAULT_TIMING`). To finish when the booking form and pass page are wired: (1) the booking route loads `loadSeasonTiming`'s inputs (service rows, `settings.windows`, `settings.seasonPass`) and passes `catalogue` and `seasonPass` to `BookingForm`; (2) the account pass page passes `timing` to `PassActions`/`AddInspectionDialog`, and the display words (`preferenceLabel`, `timingLine`, `waitingDay`, `TimingChoice`, `PassCard`, `SeasonLine`, `pass-image`, `events/words`, `messages.ts`, the checkout `OrderSummary`) take the same `timing` where they read a month; (3) `makePassRows` and the checkout's `passKindsOn` (legacy) pass the loaded timing (they read the seed for the month label and the close day); (4) `scheduleVisits` already reads `settings.windows` and `settings.seasonPass`; the real `settings.get` answers `seasonPass`; (5) the pass season roll (`PASS_SEASON_ROLLS`, Nov 1) is the checkout's own rule and is not yet a setting.
