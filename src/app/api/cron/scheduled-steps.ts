import "server-only"
import { timingSafeEqual } from "node:crypto"
import type { Database } from "@/db/types"
import { readCronSecret } from "@/lib/env"
import { enqueueMissingGeocodes } from "@/lib/geocode"
import { peopleWithFeed } from "@/lib/jobber-feed"
import { refreshDeliveryAll } from "@/lib/messaging/delivery-refresh"
import { syncTextsPausedAlert } from "@/lib/messaging/paused"
import { enqueue } from "@/lib/queue"
import { reportError } from "@/lib/sentry/report"

/** The cron secret check every cron route uses: `Authorization: Bearer <CRON_SECRET>`; no secret set means nobody is let in. */
export function cronAuthorised(request: Request): boolean {
  let secret: string
  try { secret = readCronSecret() } catch { return false }
  const given = Buffer.from(request.headers.get("authorization") ?? "")
  const want = Buffer.from(`Bearer ${secret}`)
  return given.length === want.length && timingSafeEqual(given, want)
}

/** Queues a read of every person's Jobber calendar (one per person per five-minute slot); the caller's next drain runs them. Both scheduled runs do it. */
export async function queueFeedReads(database: Database, now: Date = new Date()): Promise<number> {
  const slot = Math.floor(now.getTime() / 300_000)
  const people = await peopleWithFeed(database)
  for (const p of people) await enqueue(database, p.organizationId, "jobber-feed-sync", `${p.id}:${slot}`, { personId: p.id })
  return people.length
}

/**
 * The three upkeep steps `/api/cron/drain` has always done and that no schedule ran: Home's texts-paused row follows the switch, properties with no point
 * get a lookup queued, and Twilio is asked about texts with no final delivery report. Both scheduled runs (`daily`, `customer-hour`) call this after their
 * drain, so each happens at least twice a day. A failure in one never stops the next or the run (a constant log line only: no customer data in it); each is
 * reported with its own step name, as the drain route does.
 */
export async function upkeepAfterDrain(database: Database, where: string, now: Date = new Date()): Promise<{ geocoding: number; deliveryChecked: number }> {
  try {
    await syncTextsPausedAlert(database, now)
  } catch (error) {
    console.error("cron: texts-paused row failed")
    reportError(error, where, { step: "texts-paused-row" })
  }
  let geocoding = 0
  try {
    geocoding = await enqueueMissingGeocodes(database, now)
  } catch (error) {
    console.error("cron: queuing property lookups failed")
    reportError(error, where, { step: "queue-geocodes" })
  }
  let deliveryChecked = 0
  try {
    deliveryChecked = await refreshDeliveryAll(database)
  } catch (error) {
    console.error("cron: delivery check failed")
    reportError(error, where, { step: "delivery-check" })
  }
  return { geocoding, deliveryChecked }
}
