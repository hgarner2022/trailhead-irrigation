import "server-only"
import { db } from "@/db"
import { readAppUrl } from "@/lib/env"
import { queueCardExpiryMessages } from "@/lib/pass/server/card-expiry"
import { createCardUpdateSession } from "@/lib/stripe/card-update"
import { getStripe } from "@/lib/stripe/client"
import { peopleWithFeed } from "@/lib/jobber-feed"
import { expirePendingPasses } from "@/lib/pass/server/create"
import { drain, enqueue } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { reportError, reportStep, reporting } from "@/lib/sentry/report"
import { daily } from "@/lib/scheduling/server/daily"
import * as s from "@/db/schema"
import { mountainDay } from "@/api/v1/shared"
import { carryPassesOn } from "@/lib/pass/server/carry-on"
import { cronAuthorised, upkeepAfterDrain } from "../scheduled-steps"

export const dynamic = "force-dynamic"

/**
 * The early scheduled job (11:00 UTC, 5 am in Colorado in summer, 4 am in winter): everything for the office and housekeeping, in order: read every person's Jobber calendar feed,
 * run the daily pass (unclosed visits, the crew note; it never schedules a visit), expire unpaid checkouts, make next season's Season Pass for each pass whose visits are all finished (no message), queue the card-expiring emails (sixty days ahead), drain the
 * queue, then the upkeep steps (texts-paused row, property lookups, Twilio delivery reports). The customer's day-before and two-weeks-out texts are NOT here: they go at the
 * customer hour from `/api/cron/customer-hour`. Vercel's Hobby plan allows daily crons only, any time in the hour named, and the clock change moves nothing (see `docs/CRONS.md`).
 * Nothing here touches invoices: an overdue invoice sits on Home until someone presses Remind. The other routes stay for running one part by hand with the secret.
 */
async function run(request: Request) {
  if (!cronAuthorised(request)) return Response.json({ error: "unauthorized" }, { status: 401 })
  const database = db()
  const slot = Math.floor(Date.now() / 300_000)
  const people = await reportStep("cron-daily", "read-feeds", () => peopleWithFeed(database))
  await reportStep("cron-daily", "queue-feed-sync", async () => {
    for (const p of people) await enqueue(database, p.organizationId, "jobber-feed-sync", `${p.id}:${slot}`, { personId: p.id })
  })
  const feed = await reportStep("cron-daily", "drain-feed", () => drain(database, handlers))
  const schedule = await reportStep("cron-daily", "daily-scheduling", () => daily(database, new Date(), "office"))
  // A purge error must never stop the queue work after it (a constant line only: no customer data in the log).
  let expired = 0
  try {
    expired = await expirePendingPasses(database, new Date())
  } catch (error) {
    console.error("cron: purge of unpaid checkouts failed")
    reportError(error, "cron-daily", { step: "purge-unpaid-checkouts" })
  }
  // A Season Pass carries on by itself: next season's pass once this season's visits are all finished, with no day, no message and no charge. A failure never stops the queue work after it.
  let carriedOn = 0
  try {
    const now = new Date()
    for (const { id } of await database.select({ id: s.organization.id }).from(s.organization)) carriedOn += await carryPassesOn(database, { organizationId: id, today: mountainDay(now), now })
  } catch (error) {
    console.error("cron: carrying Season Passes on failed")
    reportError(error, "cron-daily", { step: "carry-passes-on" })
  }
  const origin = readAppUrl()
  const cardExpiring = await reportStep("cron-daily", "card-expiry-messages", () => queueCardExpiryMessages(database, async ({ passId, stripeCustomerId }) => (await createCardUpdateSession(getStripe(), { passId, customerId: stripeCustomerId, origin })).url, origin))
  const drained = await reportStep("cron-daily", "drain-queue", () => drain(database, handlers))
  const upkeep = await upkeepAfterDrain(database, "cron-daily")
  return Response.json({ feedPeople: people.length, feed, ...schedule, expired, carriedOn, cardExpiring, ...upkeep, ...drained })
}

/** A failed step raises an error event naming the step (read-feeds, daily-scheduling, drain-queue, ...), then the request fails as before. */
export const GET = reporting("cron-daily", run)
