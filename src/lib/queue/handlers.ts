import "server-only"
import { personByAnyId } from "@/api/v1/people/handlers"
import { readAppUrl, readOptionalEnv } from "@/lib/env"
import { placePoint } from "@/lib/places/google-server"
import { cancelPassTask } from "@/lib/pass/server/cancel"
import { onboardPass } from "@/lib/pass/server/onboard"
import { chargeVisit } from "@/lib/pass/server/charge-visit"
import { sendBookerMessage, type BookerPayload } from "@/lib/messaging/booker"
import { sendMessageRow, sendStaffMessage, MAX_ATTEMPTS } from "@/lib/messaging/send"
import { getStripe } from "@/lib/stripe/client"
import { handleStripeEvent } from "@/lib/stripe/webhook"
import { geocodePersonStart, geocodeProperty } from "@/lib/geocode"
import { feedDown, syncPersonFeed } from "@/lib/jobber-feed"
import { loadSchedulingRules } from "@/lib/settings/server/scheduling"
import type Stripe from "stripe"
import type { QueueHandler, QueueKind } from "./index"

/** `jobber-feed-sync`: payload `{ personId }` (an old `truckId` payload from before people existed still resolves); reads that person's calendar feed into busy blocks.
 * A feed that cannot be read keeps its last good copy and is tried again at the next run; only one that never worked, or has not worked for the saved hours (a day), fails the task, which is what
 * puts "A jobber-feed-sync task ..." on Home. */
export const jobberFeedSync: QueueHandler = async (db, item) => {
  const { personId, truckId } = item.payload as { personId?: string; truckId?: string }
  const id = personId ?? truckId
  if (!id) return
  const person = await personByAnyId({ db, organizationId: item.organizationId }, id)
  if (!person) return
  try {
    await syncPersonFeed(db, person)
  } catch (error) {
    const { jobber } = await loadSchedulingRules(db, item.organizationId)
    if (await feedDown(db, person.id, jobber.alertHours)) throw error
  }
}

/** `geocode`: payload `{ propertyId }` (one lookup, cached on the property) or `{ personId, address }` (a person's start point, Settings, People). */
export const geocode: QueueHandler = async (db, item) => {
  const { propertyId, personId, address } = item.payload as { propertyId?: string; personId?: string; address?: string }
  const key = readOptionalEnv("GOOGLE_PLACES_KEY")
  const google = key ? { key, referer: readOptionalEnv("APP_URL") ?? "https://www.trailheadirrigation.com" } : null
  const deps = google ? { places: (query: string) => placePoint(google, query) } : {}
  if (personId && address) await geocodePersonStart(db, personId, address, deps)
  else if (propertyId) await geocodeProperty(db, propertyId, deps)
}

/** `pass-charge`: payload `{ visitId, afterCardUpdate?, retry?, resume? }`; the retries of a failed charge (after a card update, and the one three days on) and the finish of one left pending. A charge is never queued by Done: it starts only from a button. */
export const passCharge: QueueHandler = async (db, item) => {
  const { visitId, afterCardUpdate, retry, resume } = item.payload as { visitId: string; afterCardUpdate?: boolean; retry?: boolean; resume?: boolean }
  // A charge queued by the old Done (payload `{ visitId }` alone) is never run: only a person's press starts a first attempt.
  if (!afterCardUpdate && !retry) return
  await chargeVisit(db, getStripe(), visitId, { origin: readAppUrl(), afterCardUpdate, retry, resume })
}

/** `pass-onboard`: key is the pass's job id (an old pass id still resolves), payload `{ passId }`; raises the Home alert for a new pass (no Jobber call; see `onboardPass`). */
export const passOnboard: QueueHandler = async (db, item) => {
  const { passId } = item.payload as { passId: string }
  await onboardPass(db, passId, item.organizationId)
}

/** `pass-cancel`: key is the pass's job id (an old pass id still resolves), payload `{ passId }`; raises the Home alert for a canceled pass. No Jobber call: the routine removes the Jobber jobs (see `cancelPassTask`). */
export const passCancel: QueueHandler = async (db, item) => {
  const { passId } = item.payload as { passId: string }
  await cancelPassTask(db, passId, item.organizationId)
}

/** `stripe-webhook`: key is the Stripe event id, payload `{ event }`, the verified event the route stored. */
export const stripeWebhook: QueueHandler = async (db, item) => {
  const { event } = item.payload as { event: Stripe.Event }
  await handleStripeEvent(db, getStripe(), item.organizationId, event, readAppUrl())
}

/**
 * `message`: payload `{ messageId }` sends that queued `message_log` row through Resend or Twilio (see `sendMessageRow`);
 * payload `{ staff: true, kind, to, data }` sends a note to the office (see `queueStaffMessage`); payload `{ booker: true, ... }` sends
 * the person who booked at an address on file under another email their confirmation (see `queueBookerConfirmation`).
 */
export const message: QueueHandler = async (db, item) => {
  const payload = item.payload as { messageId?: string; staff?: boolean; kind?: string; to?: string; data?: Record<string, unknown>; channel?: "sms"; body?: string }
  const once = { key: item.id, ...(item.attempts > 1 ? { since: item.createdAt } : {}) }
  if ((item.payload as Partial<BookerPayload>).booker) return sendBookerMessage(db, item.organizationId, item.payload as unknown as BookerPayload, undefined, { ...once, final: item.attempts >= MAX_ATTEMPTS })
  if (payload.staff) return void (await sendStaffMessage({ kind: payload.kind ?? "", to: payload.to!, data: payload.data ?? {}, channel: payload.channel, body: payload.body }, undefined, once))
  await sendMessageRow(db, payload.messageId!, { final: item.attempts >= MAX_ATTEMPTS })
}

export const handlers: Partial<Record<QueueKind, QueueHandler>> = { "jobber-feed-sync": jobberFeedSync, geocode, "pass-charge": passCharge, "pass-onboard": passOnboard, "pass-cancel": passCancel, "stripe-webhook": stripeWebhook, message }
