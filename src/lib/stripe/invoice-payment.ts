import "server-only"
import { receiptLink } from "@/lib/portal/receipt-path"
import { and, eq, isNull } from "drizzle-orm"
import type Stripe from "stripe"
import { emitEvent } from "@/api/v1/webhooks/deliver"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { recordEventSafe } from "@/lib/events/record"
import { baseData, brandWords, emailLine, jobAddress, receiptNumber, visitWhoDay } from "@/lib/messaging/data"
import { billName } from "@/lib/money/bill-name"
import { queueMessage } from "@/lib/messaging/queue"
import { paidDay, recordPaymentRow } from "@/lib/money/record"
import { keepPaidCard, paidCardOf } from "./kept-card"

export type InvoicePaymentResult = "recorded" | "already-recorded" | "ignored"

/** "Visa ending 4242" from a Stripe card, the way the receipts say it. */

/**
 * An invoice's Checkout Session completed: writes the payment, marks the invoice paid, keeps the card on the customer and queues the receipt.
 * Safe to run any number of times for the same payment (a redelivered event, a second event for one session, a retry after a crash
 * half way): the payment row is unique on its Stripe payment intent, so only the run that inserts it emits `payment.succeeded`, and every
 * later step is a no-op the second time (the card already stored, the visits already stamped, the receipt keyed by the payment row,
 * the invoice's update only while it is unpaid). The database handle has no transactions, so the order is the guarantee: every Stripe call
 * first, then the payment row, then the event, then the steps that follow from the row, and the invoice's paid day last, so a retry after a
 * crash finds the invoice unpaid and finishes the work. An invoice canceled before the money arrived still gets the payment row (the money
 * is real and the customer is owed a receipt) and is left canceled: nothing reopens it.
 */
export async function applyInvoicePayment(db: Database, stripe: Stripe, organizationId: string, session: Stripe.Checkout.Session, origin: string, now = new Date()): Promise<InvoicePaymentResult> {
  const invoiceId = session.metadata?.invoiceId
  if (!invoiceId || session.metadata?.purpose !== "invoice" || session.payment_status !== "paid") return "ignored"
  const [invoice] = await db.select().from(s.invoice).where(and(eq(s.invoice.id, invoiceId), eq(s.invoice.organizationId, organizationId)))
  const intentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id
  if (!invoice || !intentId) return "ignored"
  const [taken] = await db.select({ id: s.charge.id }).from(s.charge).where(and(eq(s.charge.stripePaymentIntentId, intentId), eq(s.charge.organizationId, organizationId)))
  // Settled already: the row is there and the invoice is marked (or was canceled and is left alone).
  if (taken && (invoice.paidOn || invoice.cancelledAt)) return "already-recorded"

  // The card, Stripe's receipt and the customer's choice at Stripe's "Save my payment method for future use" box, which the invoice session offers unticked (`paidCardOf`).
  const card = await paidCardOf(stripe, intentId)
  const { method, receiptUrl, cardKept } = card

  const inserted = await recordPaymentRow(db, {
    organizationId, jobId: invoice.jobId, visitId: null, customerId: invoice.customerId, amount: invoice.total, method: "card_now", status: "succeeded",
    stripePaymentIntentId: intentId, receiptUrl, now,
  })
  const [row] = inserted ? [inserted] : await db.select().from(s.charge).where(and(eq(s.charge.stripePaymentIntentId, intentId), eq(s.charge.organizationId, organizationId)))
  if (!row) return "ignored"
  if (inserted) await emitEvent(db, organizationId, "payment.succeeded", { paymentId: row.id, jobId: invoice.jobId, invoiceId: invoice.id, amount: row.amount, method: "card_now" }, {
      about: "payment", aboutId: row.id, customerId: invoice.customerId, jobId: invoice.jobId, who: "system", at: now,
      detail: { amount: row.amount, method: "card_now", invoiceNumber: invoice.number, cardKept },
    })

  const [customer] = await db.select().from(s.customer).where(and(eq(s.customer.id, invoice.customerId), eq(s.customer.organizationId, organizationId)))
  // Keep the card only when the customer ticked Stripe's box; a customer who declined keeps whatever card they had, and it is never cleared here.
  if (customer) await keepPaidCard(db, stripe, organizationId, customer, card, session, now)
  if (customer) await queueInvoiceReceipt(db, organizationId, invoice, row, customer, method?.card ? brandWords(method.card.brand, method.card.last4) : null, origin, now)
  await markInvoicePaid(db, organizationId, invoice, row.id, intentId, "card_now", "system", now)
  return inserted ? "recorded" : "already-recorded"
}

type InvoiceRow = typeof s.invoice.$inferSelect

/** The receipt for a card payment of a whole invoice (the pay page's card form, or the card on file): keyed by the payment row, so a second run queues nothing. */
export async function queueInvoiceReceipt(db: Database, organizationId: string, invoice: InvoiceRow, row: { id: string; amount: number }, customer: typeof s.customer.$inferSelect, card: string | null, origin: string, now: Date): Promise<void> {
  await queueMessage(db, {
    organizationId, customerId: customer.id, kind: "receipt", key: `payment-${row.id}`,
    data: {
      ...baseData(origin, customer), amount: row.amount, serviceName: billName(invoice.lines), address: await jobAddress(db, invoice.jobId), paidOn: paidDay(now), invoiceNumber: invoice.number, number: receiptNumber(row.id), ...(await visitWhoDay(db, invoice.lines.find((l) => l.visitId)?.visitId)),
      lines: invoice.lines.map(emailLine), subtotal: invoice.amount, tax: invoice.tax, total: invoice.total, card, nextLine: "", receiptUrl: receiptLink(origin, row.id),
    },
  })
}

/** Marks the invoice paid by this payment, only while it is unpaid and not canceled; only the run that marks it writes `invoice.paid`, so a second run adds none. */
export async function markInvoicePaid(db: Database, organizationId: string, invoice: InvoiceRow, paymentId: string, intentId: string, how: "card_now" | "card_on_file", who: string, now: Date): Promise<boolean> {
  if (invoice.cancelledAt) return false
  const settled = await db.update(s.invoice).set({ paidOn: paidDay(now), paymentId, stripePaymentIntentId: intentId, updatedAt: now }).where(and(eq(s.invoice.id, invoice.id), eq(s.invoice.organizationId, organizationId), isNull(s.invoice.paidOn), isNull(s.invoice.cancelledAt))).returning({ id: s.invoice.id })
  if (settled.length) await recordEventSafe(db, { organizationId, about: "invoice", aboutId: invoice.id, customerId: invoice.customerId, jobId: invoice.jobId, kind: "invoice.paid", detail: { number: invoice.number, total: invoice.total, how }, who, at: now })
  return settled.length > 0
}
