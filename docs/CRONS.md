# Scheduled jobs (crons)

`vercel.json` holds two crons. Both are once a day, because the project is on Vercel's Hobby plan.

| Cron | UTC | Colorado, summer (MDT) | Colorado, winter (MST) | Does |
|---|---|---|---|---|
| `/api/cron/daily` | `0 11 * * *` | 5 am | 4 am | Office and housekeeping only: reads each person's Jobber calendar feed; flags visits nobody closed (Late); never schedules a visit (the automatic Schedule run was switched off Dec 15 2026); the crew note to the owner and admins; removes unpaid pending passes older than an hour; queues card-expiring emails (60 days ahead); drains the queue; then the upkeep steps below. |
| `/api/cron/customer-hour` | `0 15 * * *` | 9 am | 8 am | The timed customer messages only: the day-before text (email when there is no mobile number) for tomorrow's visits and the two-weeks-out text for visits 14 days out; then drains the queue so they go; then reads each person's Jobber calendar a second time (after the texts, so a slow answer never holds one up); then the upkeep steps below. |

**Upkeep steps** (`upkeepAfterDrain`, `src/app/api/cron/scheduled-steps.ts`, run after the drain by both, so at least twice a day): Home's texts-paused row follows the `TEXTS_PAUSED` switch; properties with no point get a lookup queued (50 a run); Twilio is asked about texts with no final delivery report. A failure in one step never stops the others; each is reported to error reporting with its step name (`texts-paused-row`, `queue-geocodes`, `delivery-check`).

**A step that fails never stops the ones after it** (`cronSteps`, same file): each step of `daily` and `customer-hour` (and of `/feed` and `/schedule`) runs whatever the one before it did, a failure is reported to error reporting with its step name and remembered, and the queue is always drained at the end. When any step failed the route answers **500** with `failedSteps` (the names) beside the usual counts, so Vercel's log shows a failed cron; otherwise 200 as before. One visit whose message cannot be queued is reported (`daily-messages`, step `day-before` or `date-confirm`) and left out; the other customers still get theirs.

**The drain in a cron goes on past one batch** (50 items) until nothing is due or the route's time is used (`drain`'s `budgetMs`; the routes may run 60 seconds, `maxDuration`, and give their work 45). A drain after a request still takes one batch.

`/api/cron/drain`, `/feed` and `/schedule` are not scheduled; they stay for running one part by hand with the secret (`Authorization: Bearer <CRON_SECRET>`).

**Jobber calendars** (`queueFeedReads`, step `read-feeds`) are read by both runs. A calendar that cannot be read keeps its last good copy and is tried again at the next run; when it has not been read for a day (`settings.jobberCalendar.alertHours`), or never was, its queue task fails and Home lists it. Between the two runs an offer reads a calendar again when the last good read is older than 30 minutes (`refreshMinutes`), waiting at most four seconds.

## The customer hour and daylight saving

A cron is fixed in UTC and cannot follow the clock change. `15:00 UTC` is **9 am in summer** (daylight time) and **8 am in winter**. The design says 9 am the day before (`docs/plans/2026-11-18-messages-design.md` section 4); winter texts therefore go an hour earlier. Making it 9 am all year needs a second cron to change in March and November, or a plan that runs schedules in a time zone.

## Vercel limits (checked Dec 14 2026, https://vercel.com/docs/cron-jobs/usage-and-pricing)

- Hobby: 100 cron jobs per project, minimum interval **once per day** (a more frequent expression fails the deploy), precision **per hour (plus or minus 59 minutes)**: a cron at `0 15` runs any time from 15:00 to 15:59 UTC. So the day-before text goes between 9 and 10 am in summer and 8 and 9 am in winter.
- Pro: 100 cron jobs, once a minute, per-minute precision.

## A visit booked for tomorrow after the customer hour

The run reads tomorrow's visits once a day, so a customer who books (or moves a visit) for tomorrow after 15:00 UTC would never get the day-before message. `dayBeforeIfRunPassed` (`src/lib/messaging/day-before.ts`) queues it at that moment, under the run's own key, from the booking form, its Season Pass path and the customer's Reschedule. A visit the office makes or moves for tomorrow does not queue one.

## A sender that dies

A queue item claimed for more than 15 minutes (`CLAIM_MINUTES`) is given back by the next drain. A message whose sending cannot be confirmed ends as failed and shows on Home as a failed task.

## A message that comes round late

A day-before message or a reminder (`date-confirm`) is checked against its visit once more just before it is sent (`isStale`, `src/lib/messaging/send.ts`): when the visit is no longer scheduled, was moved off the day the message was queued for, or that day is today or earlier in Mountain time (a retry on the visit's own morning would say "tomorrow"), the row is kept as `skipped` with the error `stale` and nothing is sent in its place.

## Once only

Every customer message has its own key per visit and day (`<visit id>-<day>` for the day-before, `date-confirm:<visit id>`), so however many times either run goes, in whatever order, or by hand, a visit is queued once. `src/lib/scheduling/server/daily.test.ts` ("the two scheduled runs") holds this.
