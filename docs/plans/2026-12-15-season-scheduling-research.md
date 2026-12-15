# Scheduling a whole season of Season Pass visits: research

Dec 15 2026. Nothing here is built. This is the research Hannah asked for before any design: how the best apps do it, how our own app works today, and the decisions that are hers. The earlier plan (`2026-12-15-season-pass-renewal.md`) and pull request 349 are on hold.

## The job to be done

> "Every year, turn a few hundred Season Pass visits into a good schedule: each customer near the time they prefer, towns grouped so the truck is not zig-zagging, nobody surprised, and Ryan in control."

Three people, three needs:
- **Customer:** "My sprinklers are looked after every year at about the time I asked for, I am told the day and time, and I can change it."
- **Ryan:** "I can see everything that needs a day, fill my weeks town by town, and trust that nothing is forgotten."
- **Office:** "Counts on my screens mean 'needs me now', not 'exists somewhere in the future'."

## Part 1. How the best apps do it

Sources are each vendor's own help pages, read Dec 15 2026, listed at the end. Where a page could not be read it is marked unverified.

### When is next year's work created?

| App | What it does |
|---|---|
| Jobber | Creates every visit up front to the job's end date. No renewal: a person extends the end date. Warns that long schedules slow things down. |
| Housecall Pro, service plans | Holds each visit as "due" in a month and year. A job is only made when someone schedules it. A plan can "continue until cancelled". |
| Housecall Pro, recurring jobs | Rolling: always about a year ahead, extended automatically. |
| ServiceTitan | Generates "recurring service events" automatically up to about a year ahead. Memberships renew by a daily batch job. |
| GorillaDesk | Makes the next one when the current one is completed or canceled. |
| LMN, PestPac | A person presses a button to roll contracts into the next season or month. |

**Norm:** the work exists about a year ahead, or as "due" visits, without anyone re-entering it. Both "a daily job" and "when the last one is completed" are normal.

### Where does work with no day wait?

| App | Name | Where |
|---|---|---|
| Jobber | Unscheduled visits | A drawer on the Schedule. Mostly one-offs, because recurring visits are dated at creation. |
| Housecall Pro | Unscheduled Visits | Its own table on the Service Plans page, ordered by due month, overdue on top. Apart from the calendar. |
| ServiceTitan | Recurring Service Events | Its own screen under Follow Up, apart from the dispatch board. The date is a target, "when to schedule". |
| Service Autopilot | Waiting List | Its own screen. |

**Norm:** recurring work that is not due yet lives on **its own list, keyed by a due month or target date**, apart from the calendar and from today's to-do counts. No product was found that mixes it into "needs action today".

### How does the office give it a day?

- Jobber: drag from the drawer onto the calendar.
- Housecall Pro: a calendar button on the row, with **suggested times** beside the schedule, ranked by closeness to jobs already booked.
- ServiceTitan: open the row and "Book Job", or tick many and "Book Events". Its newest tool: **filter (dates, zone, type), select on a map, see a preview, adjust, then Apply**. Nothing changes until Apply, and it counts what "could not be placed".
- FieldRoutes (pest control): "Fill Routes" fills gaps with best-fit due services; the vendor's own advice is that a person reviews afterwards.

### How is the customer's preferred timing shown?

- The norm is a **due month or target date as a sortable column**, with **filters** (date range, service, town or zip, zone).
- Pest-control tools store a preferred day and time on the subscription.
- No product was found that documents a chip or colour for something like "Early May". So our "Preference" is richer than most, and showing it well is ours to design.

### Who picks the day?

- Office assigns: Jobber, FieldRoutes, PestPac.
- Customer is prompted to get in touch: Housecall Pro (reminders from 2 months to 1 day before a visit is due).
- Both: ServiceTitan (office books, or the customer self-books and the booking is matched to the waiting event).

### Year to year, for the customer

"Continue until cancelled" is a standard option (Housecall Pro, ServiceTitan). Jobber has no auto-renewal at all.

### Three patterns worth copying

1. **A "due" list of its own**, ordered by when each visit is due, kept out of today's counts.
2. **Filter, then place**, with a map alongside: by town, by due date.
3. **Suggestions and previewed batches, never a blind button**: a suggested time per visit (Housecall Pro), or pick a batch, preview, adjust, Apply (ServiceTitan).

## Part 2. How our own app works today

A read-only audit of the code on `main`, Dec 15 2026.

### What already works

- One live rule finds open days and times (`offerFor`): hours, drive time, time off, the service's dates. It is used by booking, the checkout, the customer's Reschedule and the office's suggestions.
- The Schedule has an Unscheduled list, a map with unscheduled pins, day headers with open time and towns, Time off, and Find a time in New job.
- The customer's account shows a visit with no day as its Preference and "We'll schedule it about two weeks before and tell you the day and time."

### What is wrong or missing, ranked

1. **An old automatic scheduler is live.** A correction: on Dec 15 I told Hannah it was not switched on. It is. The daily job (`queueDueRuns` in `src/lib/scheduling/server/daily.ts`) starts it once per season, a few weeks before a season opens. It places pass visits with the OLD rule and **texts each customer their day, with nobody pressing anything**. That contradicts "Ryan places them" and "nothing texts a customer unless a button is pressed".
2. **That old scheduler also works badly.** It runs once, places roughly the first day's worth, and never runs again, so most visits are left behind. If the saved season dates carry last year's year it silently does nothing and still blocks a later run.
3. **It tells the customer a day without a time**, against "a visit with a day has an exact time".
4. **Ryan cannot see the Preference where he schedules.** Not on the Unscheduled row, not in the Schedule dialog, not in Find a time.
5. **Suggestions ignore the Preference** and do not scale: at most the first 50 rows, each worked out alone, so many rows can be suggested the same slot.
6. **The list cannot tell "due now" from "not due yet".** "Unscheduled (N)" on the Schedule and "Unscheduled jobs" on Reports count every pass visit with no day.
7. **The list's sorts do nothing useful on live**: every row gets today as its date, so Oldest and Newest are both just by name.
8. **Two scheduling rules, three meanings of "full", two sources of season dates.**
9. **The customer's Reschedule ignores their own Preference**: it offers the soonest days.
10. **Nothing gives a far visit its day two weeks before.** The sentence the customer reads promises it; only a person can do it today.

### Decided earlier, not built

Jev (the scheduling helper), the far visit's day and exact time two weeks before, Rain out and running late. Built since: Time off, Find a time, Mapbox road times (only when its key is set).

## Part 3. What this points to

Not a design yet. The direction the research supports:

- **A Season Pass visit is "due" in a time of year** (its Preference), not "unscheduled". It waits on a list of its own, ordered by due time, and only counts as needing Ryan when its time is near.
- **Ryan fills his weeks from that list**: filter by town and due time, see the map and how full each day is, take the app's suggestion per visit or place a small batch he has previewed. Never one button for everything.
- **The customer is told the day and exact time** when it is placed, and can change it.
- **One scheduling rule** for everything, reading the Preference everywhere.
- **The old automatic scheduler goes.**
- **Words locked**: Preference (Hannah, Dec 15 2026). The rest of the word list is part of the design.

## Part 4. Decisions for Hannah, one at a time

1. Switch off the old automatic scheduler now? **Yes (Hannah, Dec 15 2026). Done: the daily job no longer starts it.**
2. When are next year's visits made? **When both of this year's are done (Hannah, Dec 15 2026).**
3. Does a pass visit show as "needs a day" only when its time is near? **Not Hannah's to decide ("I have no idea. Research this."). Decided from the research: yes. Future visits stay off Ryan's to-do until about a month before their Preference, matching the norm (a separate due list) and the lead time the app already used (four weeks for spring). A setting, changeable.**
4. Who picks the day: Ryan always, or may the customer pick from a link when their time is near?
5. How much may the app do in one go: one visit at a time with a suggestion, or a previewed batch for one town and week?
6. When the customer changes the day themselves, are they offered days near their Preference or any open day?
7. The word list.

## Sources

Jobber: [recurring jobs](https://help.getjobber.com/en/articles/create-a-recurring-job/), [schedule overview](https://help.getjobber.com/en/articles/schedule-overview-new-schedule/), [route optimization](https://help.getjobber.com/en/articles/route-optimization-new-schedule/).
Housecall Pro: [schedule service plan visits](https://help.housecallpro.com/en/articles/3075085-schedule-service-plan-visits), [edit recurring jobs](https://help.housecallpro.com/en/articles/2845351-edit-recurring-jobs), [plan renewals](https://help.housecallpro.com/en/articles/6879916-service-plan-renewals), [scheduling suggestions](https://help.housecallpro.com/en/articles/8124459-service-plan-scheduling-suggestions).
ServiceTitan: [manage recurring service events](https://help.servicetitan.com/docs/manage-recurring-service-events), [memberships](https://help.servicetitan.com/docs/grow-recurring-revenue-with-memberships), [self-booking of recurring services](https://help.servicetitan.com/docs/book-recurring-service-appointments-with-scheduling-pro), [bulk assign and optimize](https://help.servicetitan.com/v1/docs/assign-and-optimize-jobs-in-bulk-with-advanced-route-optimization).
Others: [GorillaDesk recurring jobs](https://intercom.help/gorilladesk/en/articles/1089485-recurring-jobs), [LMN jobs FAQ](https://intercom.help/lmn/en/articles/15939028-jobs-faq), [FieldRoutes routing tips](https://fieldroutes.com/blog/routing-tips-from-markus-konietzka).
Unverified (pages could not be read): Service Autopilot's waiting list details, PestPac's order generation, Aspire's board, OptimoRoute's weekly planning.
