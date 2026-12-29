import "server-only"
import { db } from "@/db"
import { readAppUrl } from "@/lib/env"
import { queueCardExpiryMessages } from "@/lib/pass/server/card-expiry"
import { createCardUpdateSession } from "@/lib/stripe/card-update"
import { getStripe } from "@/lib/stripe/client"
import { expirePendingPasses } from "@/lib/pass/server/create"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { reporting } from "@/lib/sentry/report"
import { daily, type DailyResult } from "@/lib/scheduling/server/daily"
import * as s from "@/db/schema"
import { mountainDay } from "@/api/v1/shared"
import { carryPassesOn } from "@/lib/pass/server/carry-on"
import { cronAuthorised, cronSteps, NO_UPKEEP, NOTHING_DRAINED, queueFeedReads, upkeepAfterDrain } from "../scheduled-steps"

const NOTHING_DAILY: DailyResult = { dayBefore: 0, dateConfirm: 0, notClosed: 0, summaries: 0 }

export const dynamic = "force-dynamic"
/** Seconds this function may run before the platform stops it (the most the Hobby plan gives). */
export const maxDuration = 60

/**
 * The early scheduled job (11:00 UTC, 5 am in Colorado in summer, 4 am in winter): everything for the office and housekeeping, in order: read every person's Jobber calendar feed,
 * run the daily pass (unclosed visits, the crew note; it never schedules a visit), expire unpaid checkouts, make next season's Season Pass for each pass whose visits are all finished (no message), queue the card-expiring emails (sixty days ahead), drain the
 * queue, then the upkeep steps (texts-paused row, property lookups, Twilio delivery reports). The customer's day-before and two-weeks-out texts are NOT here: they go at the
 * customer hour from `/api/cron/customer-hour`. Vercel's Hobby plan allows daily crons only, any time in the hour named, and the clock change moves nothing (see `docs/CRONS.md`).
 * A step that fails never stops the ones after it, and the queue is always drained at the end (`cronSteps`); the answer is then 500 and names the failed steps.
 * Nothing here touches invoices: an overdue invoice sits on Home until someone presses Remind. The other routes stay for running one part by hand with the secret.
 */
async function run(request: Request) {
  if (!cronAuthorised(request)) return Response.json({ error: "unauthorized" }, { status: 401 })
  const database = db()
  // Every step has its turn whatever the one before it did (`cronSteps`): a failure is reported with its name, the drain at the end always runs, and the answer is 500 when any failed.
  const steps = cronSteps("cron-daily")
  const feedPeople = await steps.step("read-feeds", 0, () => queueFeedReads(database))
  const feed = await steps.step("drain-feed", NOTHING_DRAINED, () => drain(database, handlers))
  const schedule = await steps.step("daily-scheduling", NOTHING_DAILY, () => daily(database, new Date(), "office"))
  const expired = await steps.step("purge-unpaid-checkouts", 0, () => expirePendingPasses(database, new Date()))
  // A Season Pass carries on by itself: next season's pass once this season's visits are all finished, with no day, no message and no charge.
  const carriedOn = await steps.step("carry-passes-on", 0, async () => {
    const now = new Date()
    let made = 0
    for (const { id } of await database.select({ id: s.organization.id }).from(s.organization)) made += await carryPassesOn(database, { organizationId: id, today: mountainDay(now), now })
    return made
  })
  const cardExpiring = await steps.step("card-expiry-messages", 0, () => {
    const origin = readAppUrl()
    return queueCardExpiryMessages(database, async ({ passId, stripeCustomerId }) => (await createCardUpdateSession(getStripe(), { passId, customerId: stripeCustomerId, origin })).url, origin)
  })
  // Batch after batch until nothing is due or the route's time is used, so a busy morning is not left at fifty items.
  const drained = await steps.step("drain-queue", NOTHING_DRAINED, () => drain(database, handlers, undefined, undefined, steps.left()))
  const upkeep = await steps.step("upkeep", NO_UPKEEP, () => upkeepAfterDrain(database, "cron-daily"))
  return steps.answer({ feedPeople, feed, ...schedule, expired, carriedOn, cardExpiring, ...upkeep, ...drained })
}

/** A failed step raises an error event naming the step (read-feeds, daily-scheduling, drain-queue, ...); the steps after it still run and the answer is 500 with `failedSteps`. */
export const GET = reporting("cron-daily", run)
