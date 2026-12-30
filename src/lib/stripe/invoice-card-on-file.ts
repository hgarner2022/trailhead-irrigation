import "server-only"
import { and, eq } from "drizzle-orm"
import type Stripe from "stripe"
import { emitEvent } from "@/api/v1/webhooks/deliver"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { CONTACT_NOBODY_REASON } from "@/lib/contact-nobody"
import { recordEventSafe } from "@/lib/events/record"
import { cardWords } from "@/lib/messaging/data"
import { recordPaymentRow } from "@/lib/money/record"
import { isCardError, stripeMoneyBlockedNow, toCents } from "./client"
import { invoicePayable } from "./invoice-checkout"
import { markInvoicePaid, queueInvoiceReceipt } from "./invoice-payment"
import { paidCardOf } from "./kept-card"

// An open invoice paid with the card on file: the customer's one tap on the pay page ("Pay $145 with Visa ending 4242", `invoices.payWithSavedCard`) and the office's
// "Charge the card" on the invoice page (`invoices.chargeCard`). One path for both, one off-session charge of exactly the invoice's frozen total, and one way the money
// is written (`settleInvoiceCardPayment`, which the Stripe webhook also runs, so a payment whose page died after Stripe said yes is still written once).

/** The metadata purpose of the payment intent, which the webhook reads to finish a payment the page did not write. */
export const INVOICE_CARD_PURPOSE = "invoice-card"

/**
 * One charge per invoice, card and attempt: a double tap, a retry after a lost answer and the office pressing while the customer taps all send this key, so Stripe
 * makes one payment. A new card, or a press after a decline (`declines`, read from the invoice's story), is a new key, so it is tried afresh: Stripe answers a
 * repeated key with the old decline for a day.
 */
export const invoiceCardKey = (invoiceId: string, paymentMethodId: string, declines = 0) => `invoice-${invoiceId}-card-${paymentMethodId}${declines ? `-${declines}` : ""}`

export type InvoiceCardOutcome =
  | { ok: true; paymentId: string }
  | { ok: false; reason: "not-payable" | "no-card" | "declined" | "blocked"; message: string }

export interface InvoiceCardInput {
  organizationId: string
  invoiceId: string
  origin: string
  now: Date
  /** who pressed, as stored on the events: the office person's email, or `customer` for the pay page */
  who: string
}

/**
 * Charges the customer's card on file for an open invoice. Refused, with nothing charged or written, when the invoice cannot be paid now (`invoicePayable`: paid,
 * canceled, paid another way, nothing to pay), when the customer has no card Stripe holds, and in practice mode with a live key. A decline writes no payment row
 * (the invoice stays open and the card form is still there) and one `payment.failed` line on the invoice's story. Anything else Stripe throws (a network fault)
 * is thrown, and pressing again sends the same idempotency key.
 */
export async function chargeInvoiceOnFile(db: Database, stripe: Stripe, input: InvoiceCardInput): Promise<InvoiceCardOutcome> {
  const { organizationId, now } = input
  const [invoice] = await db.select().from(s.invoice).where(and(eq(s.invoice.id, input.invoiceId), eq(s.invoice.organizationId, organizationId)))
  if (!invoice) throw new Error(`Invoice ${input.invoiceId} not found`)
  const payable = await invoicePayable(db, invoice, now)
  if (!payable.ok) return { ok: false, reason: "not-payable", message: payable.message }
  const [customer] = await db.select().from(s.customer).where(and(eq(s.customer.id, invoice.customerId), eq(s.customer.organizationId, organizationId)))
  if (!customer?.stripePaymentMethodId || !customer.stripeCustomerId) return { ok: false, reason: "no-card", message: "This customer has no card on file. Pick another way." }
  // Practice mode with a live Stripe key: nothing is charged and nothing is written (docs/PRACTICE_MODE.md).
  if (stripeMoneyBlockedNow()) return { ok: false, reason: "blocked", message: CONTACT_NOBODY_REASON }

  const declines = await db.select({ id: s.event.id }).from(s.event).where(and(eq(s.event.organizationId, organizationId), eq(s.event.aboutId, invoice.id), eq(s.event.kind, "payment.failed")))
  let intent: Stripe.PaymentIntent
  try {
    intent = await stripe.paymentIntents.create(
      {
        amount: toCents(invoice.total),
        currency: "usd",
        customer: customer.stripeCustomerId,
        payment_method: customer.stripePaymentMethodId,
        off_session: true,
        confirm: true,
        description: `Trailhead invoice ${invoice.number}`,
        metadata: { purpose: INVOICE_CARD_PURPOSE, invoiceId: invoice.id },
        expand: ["latest_charge"],
      },
      { idempotencyKey: invoiceCardKey(invoice.id, customer.stripePaymentMethodId, declines.length) },
    )
  } catch (error) {
    if (!isCardError(error)) throw error
    await recordDecline(db, organizationId, invoice, error.message, input.who, now)
    return { ok: false, reason: "declined", message: error.message }
  }
  // A card that needs its holder to confirm (3D Secure) is not charged off-session; the card form is where that happens.
  if (intent.status !== "succeeded") {
    await recordDecline(db, organizationId, invoice, "The card needs the customer to confirm it", input.who, now)
    return { ok: false, reason: "declined", message: "The card needs the customer to confirm it" }
  }
  const latest = intent.latest_charge
  const receiptUrl = typeof latest === "object" && latest ? (latest.receipt_url ?? null) : null
  const paymentId = await settleInvoiceCardPayment(db, stripe, organizationId, { invoiceId: invoice.id, intentId: intent.id, amount: invoice.total, receiptUrl, origin: input.origin, now, who: input.who })
  return paymentId ? { ok: true, paymentId } : { ok: false, reason: "not-payable", message: "This invoice is already paid." }
}

async function recordDecline(db: Database, organizationId: string, invoice: typeof s.invoice.$inferSelect, message: string, who: string, now: Date) {
  await recordEventSafe(db, { organizationId, about: "invoice", aboutId: invoice.id, customerId: invoice.customerId, jobId: invoice.jobId, kind: "payment.failed", detail: { amount: invoice.total, message, invoiceNumber: invoice.number }, who, at: now })
}

/**
 * Writes a succeeded card-on-file payment of an invoice: the payment row on the job (no visit, unique on its payment intent), `payment.succeeded` once, the card's
 * failed mark cleared, the receipt (keyed by the row), the invoice marked paid and any card form it opened on Stripe closed so it cannot be paid twice. Safe to run any
 * number of times for one payment intent, in any order with the page: only the run that inserts the row emits the event, and every later step is a no-op the second
 * time. Returns the payment row's id, or null when the invoice is gone.
 */
export async function settleInvoiceCardPayment(
  db: Database,
  stripe: Stripe,
  organizationId: string,
  input: { invoiceId: string; intentId: string; amount: number; receiptUrl: string | null; origin: string; now: Date; who: string },
): Promise<string | null> {
  const { now } = input
  const [invoice] = await db.select().from(s.invoice).where(and(eq(s.invoice.id, input.invoiceId), eq(s.invoice.organizationId, organizationId)))
  if (!invoice) return null
  const inserted = await recordPaymentRow(db, {
    organizationId, jobId: invoice.jobId, visitId: null, customerId: invoice.customerId, amount: input.amount, method: "card_on_file", status: "succeeded",
    stripePaymentIntentId: input.intentId, receiptUrl: input.receiptUrl, now,
  })
  const [row] = inserted ? [inserted] : await db.select().from(s.charge).where(and(eq(s.charge.stripePaymentIntentId, input.intentId), eq(s.charge.organizationId, organizationId)))
  if (!row) return null
  const [customer] = await db.select().from(s.customer).where(and(eq(s.customer.id, invoice.customerId), eq(s.customer.organizationId, organizationId)))
  if (inserted) {
    await emitEvent(db, organizationId, "payment.succeeded", { paymentId: row.id, jobId: invoice.jobId, invoiceId: invoice.id, amount: row.amount, method: "card_on_file" }, {
      about: "payment", aboutId: row.id, customerId: invoice.customerId, jobId: invoice.jobId, who: input.who, at: now,
      detail: { amount: row.amount, method: "card_on_file", invoiceNumber: invoice.number },
    })
    // The card went through, so it is not a failed card any more (as a visit's charge clears it).
    if (customer?.cardFailedAt) await db.update(s.customer).set({ cardFailedAt: null, updatedAt: now }).where(and(eq(s.customer.id, customer.id), eq(s.customer.organizationId, organizationId)))
  }
  if (customer) await queueInvoiceReceipt(db, organizationId, invoice, row, customer, cardWords(customer), input.origin, now)
  const marked = await markInvoicePaid(db, organizationId, invoice, row.id, input.intentId, "card_on_file", input.who, now)
  if (marked && invoice.stripeCheckoutSessionId) await closeCardForm(stripe, invoice.stripeCheckoutSessionId)
  return row.id
}

/** Closes the card form the customer may still have open on Stripe; best effort (a session already completed or expired says so and changes nothing). */
async function closeCardForm(stripe: Stripe, sessionId: string) {
  try {
    await stripe.checkout.sessions.expire(sessionId)
  } catch (error) {
    console.error("Could not expire the invoice's Checkout session", error instanceof Error ? error.message : "unknown error")
  }
}

/**
 * The webhook's half: a `payment_intent.succeeded` for an invoice's card-on-file charge that the page never wrote (it crashed, or the answer was lost) is written here
 * the same way. Reads the card receipt from Stripe. Anything already written makes this a no-op.
 */
export async function applyInvoiceCardIntent(db: Database, stripe: Stripe, organizationId: string, intent: Stripe.PaymentIntent, origin: string, now: Date): Promise<void> {
  const invoiceId = intent.metadata?.invoiceId
  if (intent.metadata?.purpose !== INVOICE_CARD_PURPOSE || !invoiceId || intent.status !== "succeeded") return
  const { receiptUrl } = await paidCardOf(stripe, intent.id).catch(() => ({ receiptUrl: null }))
  await settleInvoiceCardPayment(db, stripe, organizationId, { invoiceId, intentId: intent.id, amount: Math.round(intent.amount / 100), receiptUrl, origin, now, who: "system" })
}
