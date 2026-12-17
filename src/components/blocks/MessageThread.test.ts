import { describe, expect, it } from "vitest"
import type { MessageKind as QueuedKind } from "@/lib/messaging/queue"
import type { MessageKind } from "@/lib/admin/types"
import { KIND_NAMES, messageMeta } from "./MessageThread"

// Every kind the app can queue has a label on the Messages block: an unlabeled kind once read "undefined".
const QUEUED: Record<QueuedKind, true> = {
  "purchase-confirmation": true, "booking-confirmation": true, "date-set": true, "date-moved": true, "day-before": true, "date-confirm": true, "on-the-way": true, receipt: true, refund: true,
  "card-failed": true, "card-expiring": true, cancelled: true, "visit-cancelled": true, "visit-cancelled-by-us": true, note: true, invoice: true, "invoice-reminder": true, quote: true, "quote-reminder": true, "quote-approved": true,
}

describe("the Messages block labels", () => {
  it("has a label for every kind the app queues", () => {
    for (const kind of Object.keys(QUEUED)) expect(KIND_NAMES[kind as MessageKind], kind).toMatch(/\S/)
  })
  it("still labels a renewal offer stored from before it was retired (Dec 16 2026), so an old row never reads undefined", () => {
    expect(KIND_NAMES.renewal).toBe("Renewal")
  })
  it("reads a refund receipt as Refund receipt", () => {
    expect(messageMeta({ id: "m", clientId: "c", channel: "email", kind: "refund", body: "x", at: "2026-11-10T19:00:00Z", status: "sent" })).toMatch(/^Refund receipt · email · /)
  })
  it("reads a customer's cancel text as Visit canceled", () => {
    expect(messageMeta({ id: "m", clientId: "c", channel: "sms", kind: "visit-cancelled", body: "x", at: "2026-11-10T19:00:00Z", status: "sent" })).toMatch(/^Visit canceled · text · /)
  })
  it("reads a text as Sent until Twilio reports it, then Delivered or Not delivered with the reason", () => {
    const text = { id: "m", clientId: "c", channel: "sms" as const, kind: "date-set" as const, body: "x", at: "2026-11-10T19:00:00Z", status: "sent" as const }
    expect(messageMeta(text)).toMatch(/ · Sent$/)
    expect(messageMeta({ ...text, deliveryStatus: "sending" })).toMatch(/ · Sent$/)
    expect(messageMeta({ ...text, deliveryStatus: "delivered" })).toMatch(/ · Delivered$/)
    expect(messageMeta({ ...text, deliveryStatus: "undelivered", deliveryError: "30007" })).toMatch(/ · Not delivered: Filtered by the carrier$/)
  })
  it("reads a message kept as not sent (practice mode, paused texts) as Not sent, never undefined", () => {
    for (const channel of ["email", "sms"] as const) {
      expect(messageMeta({ id: "m", clientId: "c", channel, kind: "receipt", body: "x", at: "2026-11-10T19:00:00Z", status: "skipped" })).toMatch(/ · Not sent$/)
    }
  })
  it("never puts a delivery word on an email", () => {
    expect(messageMeta({ id: "m", clientId: "c", channel: "email", kind: "receipt", body: "x", at: "2026-11-10T19:00:00Z", status: "sent", deliveryStatus: "delivered" })).toMatch(/ · Sent$/)
  })
})
