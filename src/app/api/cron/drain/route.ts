import "server-only"
import { reportError, reportStep, reporting } from "@/lib/sentry/report"
import { timingSafeEqual } from "node:crypto"
import { db } from "@/db"
import { readCronSecret } from "@/lib/env"
import { enqueueMissingGeocodes } from "@/lib/geocode"
import { refreshDeliveryAll } from "@/lib/messaging/delivery-refresh"
import { expirePendingPasses } from "@/lib/pass/server/create"
import { syncTextsPausedAlert } from "@/lib/messaging/paused"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"

export const dynamic = "force-dynamic"
/** Seconds this function may run before the platform stops it (the most the Hobby plan gives). */
export const maxDuration = 60
/** The drain's share of those seconds; the steps around it are short. */
const DRAIN_MS = 40_000

function authorised(request: Request): boolean {
  let secret: string
  try { secret = readCronSecret() } catch { return false }
  const given = Buffer.from(request.headers.get("authorization") ?? "")
  const want = Buffer.from(`Bearer ${secret}`)
  return given.length === want.length && timingSafeEqual(given, want)
}

/** Drains the queue again (the `after()` drain after a webhook can fail) and first removes checkouts nobody paid for within the hour. */
async function run(request: Request) {
  if (!authorised(request)) return Response.json({ error: "unauthorized" }, { status: 401 })
  const database = db()
  // A purge error must never stop the drain (a constant line only: no customer data in the log).
  let expired = 0
  try {
    expired = await expirePendingPasses(database, new Date())
  } catch (error) {
    console.error("cron: purge of unpaid checkouts failed")
    reportError(error, "cron-drain", { step: "purge-unpaid-checkouts" })
  }
  // Home's row about paused texts follows the switch: raised while it is on, removed when it is off. Never stops the drain.
  try {
    await syncTextsPausedAlert(database, new Date())
  } catch (error) {
    console.error("cron: texts-paused row failed")
    reportError(error, "cron-drain", { step: "texts-paused-row" })
  }
  // Properties with no point yet get a lookup queued (50 a pass); a failure here never stops the drain either.
  let geocoding = 0
  try {
    geocoding = await enqueueMissingGeocodes(database, new Date())
  } catch (error) {
    console.error("cron: queuing property lookups failed")
    reportError(error, "cron-drain", { step: "queue-geocodes" })
  }
  // Batch after batch until nothing is due or the time is used (a drain after a request still takes one batch).
  const result = await reportStep("cron-drain", "drain-queue", () => drain(database, handlers, undefined, undefined, DRAIN_MS))
  // Ask Twilio about texts with no final delivery report once a pass; an error here never fails the drain.
  let deliveryChecked = 0
  try {
    deliveryChecked = await refreshDeliveryAll(database)
  } catch (error) {
    console.error("cron: delivery check failed")
    reportError(error, "cron-drain", { step: "delivery-check" })
  }
  return Response.json({ expired, geocoding, deliveryChecked, ...result })
}

export const GET = reporting("cron-drain", run)
