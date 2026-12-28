import "server-only"
import { db } from "@/db"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { customerMessages } from "@/lib/scheduling/server/daily"
import { reporting } from "@/lib/sentry/report"
import { cronAuthorised, cronSteps, NO_UPKEEP, NOTHING_DRAINED, queueFeedReads, upkeepAfterDrain } from "../scheduled-steps"

const NOTHING_QUEUED = { dayBefore: 0, dateConfirm: 0 }
/** Time kept back from the drain for the calendar read and the upkeep after it. */
const AFTER_DRAIN_MS = 10_000

export const dynamic = "force-dynamic"
/** Seconds this function may run before the platform stops it (the most the Hobby plan gives). */
export const maxDuration = 60

/**
 * The second scheduled job: ONLY the customer messages that are timed (the day-before text, or email, and the two-weeks-out text), then the drain that sends them,
 * then a second read of the Jobber calendars and the upkeep steps. `vercel.json` runs it at 15:00 UTC, which is 9:00 am in Colorado during daylight time and 8:00 am in winter: a cron is fixed in UTC and cannot
 * follow the clock change. Vercel's Hobby plan also runs a cron any time in the hour it names (15:00 to 15:59 UTC), so a text goes out between 9 and 10 am in summer and 8 and 9 in
 * winter. Idempotent: each message has its own key per visit and day, so this run, a hand run, `/api/cron/daily` (which no longer queues them) or a repeat send nothing twice.
 */
async function run(request: Request) {
  if (!cronAuthorised(request)) return Response.json({ error: "unauthorized" }, { status: 401 })
  const database = db()
  const now = new Date()
  // Every step has its turn whatever the one before it did (`cronSteps`): a failure in the queueing is reported and the drain still sends what did get queued; the answer is 500 when any failed.
  const steps = cronSteps("cron-customer-hour")
  const queued = await steps.step("customer-messages", NOTHING_QUEUED, () => customerMessages(database, now))
  // Batch after batch until nothing is due or the time is used, less a reserve for the steps after it.
  const drained = await steps.step("drain-queue", NOTHING_DRAINED, () => drain(database, handlers, undefined, undefined, Math.max(1_000, steps.left() - AFTER_DRAIN_MS)))
  // The Jobber calendars are read a second time a day, after the texts have gone so a slow answer never holds one up.
  const feedPeople = await steps.step("read-feeds", 0, async () => {
    const people = await queueFeedReads(database, now)
    if (people) await drain(database, handlers)
    return people
  })
  const upkeep = await steps.step("upkeep", NO_UPKEEP, () => upkeepAfterDrain(database, "cron-customer-hour", now))
  return steps.answer({ ...queued, feedPeople, ...upkeep, ...drained })
}

export const GET = reporting("cron-customer-hour", run)
