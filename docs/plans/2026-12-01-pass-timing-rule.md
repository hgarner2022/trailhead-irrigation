# Season Pass timing rule (Dec 1 2026)

Hannah: "probably less than 2 weeks out or something, I don't know". We schedule a visit about two weeks before it anyway, so the same two weeks decides whether a customer picks a day now.

## The rule

1. **Which visits a pass holds:** the next two visits of the season order (spring turn-on, fall blowout) whose window has not closed, counted from the day it is bought. The July inspection is an add-on only, and is the next July not yet closed.
2. **How each visit is booked:** if the visit's window is open now or opens within **14 days** (`EXACT_WITHIN_DAYS`), the customer picks an **exact day** on the calendar ("We'll send you the time the day before."). Otherwise they give a **timing preference** (Our recommended, Early season, Late season, with the month under each) and we schedule it about two weeks before and tell them the day.
3. One constant, `EXACT_WITHIN_DAYS` in `src/lib/booking/pass-visits.ts`, read by the booking form, the account's add-inspection dialog and the walk. Settings has no screen for it; changing it is a code change.

Windows are the scheduler's own (`defaultWindows`): turn-on Apr 15 to May 31, inspection Jul 1 to 31, blowout Oct 1 to Nov 15.

## What a pass bought in each month holds

| Bought | Spring turn-on | Fall blowout | Next spring's turn-on |
|---|---|---|---|
| January to Mar 31 | preference | preference | not held |
| Apr 1 to May 31 | exact day (window opens Apr 15; open from then) | preference | not held |
| Jun 1 to Sep 16 | closed, not held | preference | preference |
| Sep 17 to Nov 15 | closed, not held | exact day (window opens Oct 1) | preference |
| Nov 16 to Dec 31 | next season's, preference | next season's, preference | (this is it) |

The July inspection add-on, same rule: bought Jan to Jun 16 it is a preference (window opens Jul 1); Jun 17 to Jul 31 an exact day; Aug to Dec the next July, a preference.

## Same rule from the account

"Add July inspection" on the pass page: if July is open or opens within 14 days the customer picks a day on the calendar, otherwise a timing preference (Early, Mid or Late July). The add-on shows as a visit on the pass with that day or preference.

## Open questions for Hannah

1. **Renewal and billing.** A July buyer already holds next spring's turn-on. What does the January renewal cover: only the blowout that follows, or does it start a new season whose turn-on is already booked? Who is charged for that turn-on, and when?
2. **Pass name.** A July buyer's pass is "Season Pass 2027" but holds a spring 2028 visit (shown with its year). Is that the name you want?
3. **The real checkout.** The old checkout rule (`passKindsOn`, owner decision Nov 30: no next-spring visit mid-season) still sells the two cases differently. Switching it is real-site work.
4. **Inspection preference** needs a stored value like the other two (a data model field). Not built; the prototype keeps it in the form.
5. **Nov 1 to 15.** The blowout window is still open, so a buyer then gets this year's blowout (a day) plus next spring's turn-on, not next season's both. Confirm.
