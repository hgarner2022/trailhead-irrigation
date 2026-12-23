import "server-only"
import { db } from "@/db"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { customerMessages } from "@/lib/scheduling/server/daily"
import { reportError, reportStep, reporting } from "@/lib/sentry/report"
import { cronAuthorised, queueFeedReads, upkeepAfterDrain } from "../scheduled-steps"

export const dynamic = "force-dynamic"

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
  const queued = await reportStep("cron-customer-hour", "customer-messages", () => customerMessages(database, now))
  const drained = await reportStep("cron-customer-hour", "drain-queue", () => drain(database, handlers))
  // The Jobber calendars are read a second time a day, after the texts have gone so a slow answer never holds one up; a failure never stops the upkeep after it.
  let feedPeople = 0
  try {
    feedPeople = await queueFeedReads(database, now)
    if (feedPeople) await drain(database, handlers)
  } catch (error) {
    console.error("cron: reading the Jobber calendars failed")
    reportError(error, "cron-customer-hour", { step: "read-feeds" })
  }
  const upkeep = await upkeepAfterDrain(database, "cron-customer-hour", now)
  return Response.json({ ...queued, feedPeople, ...upkeep, ...drained })
}

export const GET = reporting("cron-customer-hour", run)
