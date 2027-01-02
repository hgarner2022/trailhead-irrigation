# Close a day, and move a day's visits: research and a design to review

January 1, 2027. A Storybook prototype exists (Screens / Schedule prototype / Close a day); nothing is wired to the real Schedule. For Hannah's review first.

Her answer to the question at the end (Jan 1): **both choices**, a day she picks and Unscheduled. Her second answer (Jan 1): **yes, one press may text them all.** Keep "Move and text the customers"; each customer gets the text for their own visit. "Move without texting" stays under the arrow.

**Built Jan 1, 2027** (her "Yes, build it"): live on the Schedule's Day view for an admin. How it works is in `docs/notes/schedule.md`.

## The problem

It rains, or Ryan is sick, or it is a holiday. Today the office has two gaps:

1. **No way to close a day.** The app can already treat a day as closed for everyone (customers are not offered it, the Schedule draws it as time off), but no screen can set it. It is a setting with no button.
2. **No way to move a day's visits together.** Each visit is moved one at a time. In the simulated season, moving the 19 visits of a rained-out October 13 was 19 separate moves. And because the day was not closed, 4 customers rescheduled themselves straight back into it.

## What other apps do

- **Jobber: "Move Visits".** On the schedule, More Actions, Move Visits: pick the day, pick the day to move them to. It can be narrowed to one person. Every visit keeps its time and its person. Jobber does not tell the customers: its own advice is one email to everyone booked that day.
- **Housecall Pro: bulk actions.** Select up to 15 jobs on the calendar and reschedule them in one action, with a "Notify customers" box. A holiday is an "event" with every employee on it.
- **ServiceTitan: mass reschedule.** Select appointments, Bulk Edit, Move.
- **Nobody picks the new times for you.** Every app found has a person choose where the visits go. Lawn companies also keep a spare day each week for make-ups.

## What we already have (nothing new needed underneath)

- Closed days are stored and obeyed (`settings.closedDates`, saved through `settings.update`): no customer, booking form or office suggestion is offered a closed day, and the Schedule draws it as everyone's time off. Only the button is missing.
- Moving one visit (`visits.move`) already warns about problems before it moves, never texts unless asked, and can text the customer the existing words: "Your fall blowout is now Thu, Oct 14 at 9:30 am." with one optional line from the office.

## The design

### 1. Close a day

On the Schedule, a day's heading gets a small menu with **Close this day**.

- It asks once: "Close Wednesday, October 13? Nobody is booked on a closed day." with the count of visits on it.
- A closed day shows as closed on the Schedule, and customers can no longer pick it.
- **Open this day** in the same menu undoes it.
- Closing a day moves nothing and texts nobody by itself.

### 2. Move a day's visits (Jobber's way)

The same menu has **Move this day's visits**. It is also offered right after closing a day that has visits on it.

- Pick the day to move them to, on the calendar the app already uses. Closed days cannot be picked.
- Each visit keeps its time and its person.
- Before anything moves, the dialog lists what would go wrong ("2 visits would overlap", "Aaron is off that day"), in the words the single move already uses.
- The button is the choice the single move already has: **Move and text the customers**, with **Move without texting** under the arrow, and one optional line for the text ("Rained out today.").
- Each customer gets the existing moved text for their own visit. No new wording.
- Undo puts every visit back. Undo never texts.

### 3. What is deliberately left out

- The app does not choose new days or times for the visits. A person picks the day. (This is not Schedule all.)
- No weather forecast, no automatic closing.
- Yearly holidays (the same date every year) can wait: the data supports it, but it needs a small list somewhere in Settings and its own words.

## What the code check added (same day)

- **Confirmed:** a closed day is already skipped for customers, the booking form, the customer's own Reschedule and the office's Recommended times. The 4 customers went back into October 13 only because the day was emptied, not closed. So the order matters: close the day first, then move.
- **A closed day is drawn as each person's own time off today.** Nothing says "Closed", and pressing it opens that person's Time off dialog, where it cannot be removed. The build has to draw it as its own thing.
- **The office can still book onto a closed day,** with the warning "Ryan is off that day." That stays (the office may always book over a rule), but the warning should say the day is closed.
- **A word collision:** Settings already says "Closed days before the visit" for the customer's change cut-off. A closed day needs words that cannot be confused with it.
- **Earlier decisions this touches:**
  - Nov 25, 2026: a move never texts on its own. This design keeps that: a text goes only from the button that says so.
  - Dec 2, 2026 (phone app plan): Hannah dropped "bulk or mass text" and "rain-out" there. "Move and text the customers" sends one text per customer, each about their own visit, but it is many texts from one press. **Settled Jan 1, 2027: allowed here.** Hannah: "Yes, text them all. Keep Move and text the customers, each gets their own visit's text." The Dec 2 decision stands for the phone app; this is the office Schedule, and the text is the existing date-moved text, one per visit, never a typed broadcast.
- **Phones:** the day heading differs on a phone, so the menu also needs a place in the Schedule's top bar.

## Words to approve

- "Close this day" / "Open this day"
- "Move this day's visits"
- "Closed" as the word drawn on a closed day

## Question for Hannah

**When a whole day is rained out, where should its visits go?**

- **A. To one day you pick** (Jobber's way, the design above). Fast: one choice moves all 19. They land on top of whatever is already on that day, so a full day will show overlaps to sort out.
- **B. Into Unscheduled.** Nothing overlaps, and each visit shows its Recommended time there as it does now, but each one is scheduled by hand.
- **C. Both in the menu.**

My recommendation is C: "to a day you pick" for a quiet week, "into Unscheduled" in the October rush when no single day has room.

## Sources

- Jobber, Move Visits: https://help.getjobber.com/hc/en-us/articles/115010328727-Move-Visits
- Jobber community, mass reschedule: https://community.getjobber.com/discussions/job-details-scheduling/mass-reschedule/5442
- Jobber Academy, lawn care rain delays: https://getjobber.com/academy/lawn-care/lawn-care-rain-delays-what-to-spend-time-doing/
- Housecall Pro, bulk actions on the calendar: https://help.housecallpro.com/en/articles/13907740-bulk-actions-on-the-calendar
- Housecall Pro, events overview: https://help.housecallpro.com/en/articles/2795860-events-overview
- ServiceTitan, reschedule multiple appointments at once: https://help.servicetitan.com/docs/reschedule-multiple-appointments-at-once.md
- Our own: `docs/plans/2026-12-31-season-simulation.md` item 15
