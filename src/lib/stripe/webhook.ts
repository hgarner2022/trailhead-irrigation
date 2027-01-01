import "server-only"
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm"
import type Stripe from "stripe"
import { callApi } from "@/api/core/call"
import { passesActivate } from "@/api/v1/passes/handlers"
import { applyQuoteDeposit } from "@/api/v1/quotes/deposit"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { ctxForJob } from "@/lib/admin/api-ctx"
import { clearedCardColumns } from "@/lib/customer/card"
import { visitName } from "@/lib/events/names"
import { recordEventSafe } from "@/lib/events/record"
import { linesOfVisit, visitPrice } from "@/lib/jobs/lines"
import { loadTaxRule } from "@/lib/money/tax-rule"
import { paidDay } from "@/lib/money/record"
import { baseData, cardWords } from "@/lib/messaging/data"
import { queueMessage } from "@/lib/messaging/queue"
import { resolvePassJobAnywhere } from "@/lib/pass/server/resolve"
import { enqueue } from "@/lib/queue"
import { applyCardUpdate, createCardUpdateSession } from "./card-update"
import { applyInvoicePayment } from "./invoice-payment"
import { applyInvoiceCardIntent } from "./invoice-card-on-file"

export type ReceiveResult = { status: 200; queued: boolean } | { status: 400 | 503; error: string }

export const WEBHOOK_NOT_CONFIGURED = "webhook not configured"

/** The organization an event belongs to, read from the pass (its job, named by the job id or an old pass id in the metadata), payment method or charge it names; null for an event we do not act on. */
export async function organizationOfEvent(db: Database, event: Stripe.Event): Promise<string | null> {
  const obj = event.data.object as unknown as { id?: string; metadata?: Record<string, string> | null }
  const passId = obj.metadata?.passId
  const invoiceId = obj.metadata?.invoiceId
  const quoteId = obj.metadata?.quoteId
  if (event.type === "checkout.session.completed" || event.type.startsWith("payment_intent.")) {
    // A quote's deposit session and its payment intent both carry the quote's id (`startQuoteDeposit` sets it on each).
    if (quoteId) {
      const [quote] = await db.select({ org: s.quote.organizationId }).from(s.quote).where(eq(s.quote.id, quoteId))
      if (quote) return quote.org
    }
    // An invoice's session and its payment intent both carry the invoice id (the pay page sets it on each).
    if (invoiceId) {
      const [bill] = await db.select({ org: s.invoice.organizationId }).from(s.invoice).where(eq(s.invoice.id, invoiceId))
      if (bill) return bill.org
    }
    if (passId) {
      const pass = await resolvePassJobAnywhere(db, passId)
      if (pass) return pass.organizationId
    }
    // A card link sent to a customer with no pass (the account's "Update your card", the customer page's Send card link, a one-off visit's declined card) names our customer, not a pass.
    if (event.type === "checkout.session.completed" && obj.metadata?.purpose === "card-update" && obj.metadata.customerId) {
      const [owner] = await db.select({ org: s.customer.organizationId }).from(s.customer).where(eq(s.customer.id, obj.metadata.customerId))
      if (owner) return owner.org
    }
    if (event.type.startsWith("payment_intent.") && obj.id) {
      const [c] = await db.select({ org: s.charge.organizationId }).from(s.charge).where(eq(s.charge.stripePaymentIntentId, obj.id))
      if (c) return c.org
      // A visit's charge carries the visit: a one-off's names no pass, and one whose function died has no payment intent on its row yet.
      if (obj.metadata?.visitId) {
        const [v] = await db.select({ org: s.visit.organizationId }).from(s.visit).where(eq(s.visit.id, obj.metadata.visitId))
        if (v) return v.org
      }
    }
    return null
  }
  if (event.type === "payment_method.detached" && obj.id) {
    const [owner] = await db.select({ org: s.customer.organizationId }).from(s.customer).where(eq(s.customer.stripePaymentMethodId, obj.id))
    return owner?.org ?? null
  }
  return null
}

/**
 * The webhook route's work: verify the signature on the raw body, then queue the event on its id. A replayed event
 * finds its id taken and queues nothing. An event of a kind we do not use, or for a pass we do not know, is answered 200.
 */
export async function receiveStripeEvent(db: Database, stripe: Stripe, secret: string | undefined, body: string, signature: string | null): Promise<ReceiveResult> {
  if (!secret) return { status: 503, error: WEBHOOK_NOT_CONFIGURED }
  let event: Stripe.Event
  try {
    if (!signature) throw new Error("No Stripe-Signature header")
    event = stripe.webhooks.constructEvent(body, signature, secret)
  } catch (error) {
    return { status: 400, error: error instanceof Error ? error.message : "Bad signature" }
  }
  const organizationId = await organizationOfEvent(db, event)
  if (!organizationId) return { status: 200, queued: false }
  return { status: 200, queued: await enqueue(db, organizationId, "stripe-webhook", event.id, { event: event as unknown as Record<string, unknown> }) }
}

/** The `stripe-webhook` queue handler body: one verified event, by type. Each branch is safe to run twice. */
export async function handleStripeEvent(db: Database, stripe: Stripe, organizationId: string, event: Stripe.Event, origin: string, now = new Date()): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object
      if (session.metadata?.purpose === "card-update") await applyCardUpdate(db, stripe, session.id, now, organizationId)
      else if (session.metadata?.purpose === "invoice") await applyInvoicePayment(db, stripe, organizationId, session, origin, now)
      // A quote's deposit: the payment is what approves the quote (one job, once) and is written on that job.
      else if (session.metadata?.purpose === "quote") await applyQuoteDeposit(await ctxForJob(organizationId, { database: () => db, now: () => now }), stripe, session, origin)
      else if (session.metadata?.purpose === "pass-setup" && session.metadata.passId) {
        const ctx = await ctxForJob(organizationId, { database: () => db, now: () => now })
        await callApi(ctx, passesActivate, { id: session.metadata.passId, setupSessionId: session.id })
      }
      return
    }
    case "payment_intent.succeeded":
    case "payment_intent.payment_failed": {
      const intent = event.data.object
      const [charge] = await db.select().from(s.charge).where(and(eq(s.charge.stripePaymentIntentId, intent.id), eq(s.charge.organizationId, organizationId)))
      // An invoice paid with the card on file whose page never wrote the payment (it died after Stripe said yes): written here the one way the page writes it.
      if (!charge && event.type === "payment_intent.succeeded") await applyInvoiceCardIntent(db, stripe, organizationId, intent, origin, now)
      // A visit's charge whose function has not written Stripe's answer (it died, or is writing it now): the payment intent goes on the pending attempt, and the resume the charge queued finishes it from there.
      if (!charge && intent.metadata?.visitId && intent.metadata.attempt)
        await db
          .update(s.charge)
          .set({ stripePaymentIntentId: intent.id, updatedAt: now })
          .where(and(eq(s.charge.organizationId, organizationId), eq(s.charge.visitId, intent.metadata.visitId), eq(s.charge.attempt, Number(intent.metadata.attempt)), eq(s.charge.status, "pending"), isNull(s.charge.stripePaymentIntentId)))
      if (!charge) return
      if (event.type === "payment_intent.succeeded" && charge.status !== "succeeded") {
        // A row written before payments carried their job (a pending attempt from the old charge) is completed from its visit; paid_on is the day the money arrived.
        const [visit] = charge.visitId ? await db.select({ jobId: s.visit.jobId, customerId: s.visit.customerId, kind: s.visit.kind }).from(s.visit).where(and(eq(s.visit.id, charge.visitId), eq(s.visit.organizationId, organizationId))) : []
        await db
          .update(s.charge)
          .set({ status: "succeeded", failureMessage: null, paidOn: paidDay(now), jobId: charge.jobId ?? visit?.jobId ?? null, customerId: charge.customerId ?? visit?.customerId ?? null, updatedAt: now })
          .where(eq(s.charge.id, charge.id))
        // Only the run that completes the pending row writes the event, so a redelivery adds none.
        await recordEventSafe(db, { organizationId, about: "payment", aboutId: charge.id, customerId: charge.customerId ?? visit?.customerId, jobId: charge.jobId ?? visit?.jobId, visitId: charge.visitId, kind: "payment.succeeded", detail: { amount: charge.amount, method: charge.method, ...(visit ? { name: visitName(visit.kind) } : {}) }, who: "system", at: now })
      } else if (event.type === "payment_intent.payment_failed" && charge.status === "pending") {
        const message = intent.last_payment_error?.message ?? "The payment failed"
        await db.update(s.charge).set({ status: "failed", failureMessage: message, updatedAt: now }).where(eq(s.charge.id, charge.id))
        // Only the run that moves the payment from pending to failed writes the event, so a redelivery adds none.
        const [owner] = charge.visitId ? await db.select({ kind: s.visit.kind, jobId: s.visit.jobId, customerId: s.visit.customerId }).from(s.visit).where(and(eq(s.visit.id, charge.visitId), eq(s.visit.organizationId, organizationId))) : []
        await recordEventSafe(db, { organizationId, about: "payment", aboutId: charge.id, customerId: charge.customerId ?? owner?.customerId, jobId: charge.jobId ?? owner?.jobId, visitId: charge.visitId, kind: "payment.failed", detail: { amount: charge.amount, message, ...(owner ? { name: visitName(owner.kind) } : {}) }, who: "system", at: now })
      }
      return
    }
    case "payment_method.detached": {
      const method = event.data.object
      const ofOrg = eq(s.customer.organizationId, organizationId)
      // The customer holds the card; a card that is not theirs any more (a card update detaches the old one) changes nothing and nobody is told.
      const [customer] = await db.select().from(s.customer).where(and(eq(s.customer.stripePaymentMethodId, method.id), ofOrg))
      if (!customer) return
      await db.update(s.customer).set({ ...clearedCardColumns, updatedAt: now }).where(and(eq(s.customer.id, customer.id), ofOrg))
      await recordEventSafe(db, { organizationId, about: "customer", aboutId: customer.id, customerId: customer.id, kind: "card.removed", detail: { brand: customer.cardBrand, last4: customer.cardLast4 }, who: "system", at: now })
      // The pass that speaks for the customer is their newest active one: a job with a season, sold and not canceled.
      const held = await db
        .select({ pass: s.job })
        .from(s.job)
        .where(and(eq(s.job.organizationId, organizationId), eq(s.job.customerId, customer.id), isNotNull(s.job.season), isNotNull(s.job.soldOn), isNull(s.job.cancelledAt)))
        .orderBy(desc(s.job.createdAt))
      const row = held[0]
      if (!row || !customer.email) return
      const link = customer.stripeCustomerId ? (await createCardUpdateSession(stripe, { passId: row.pass.id, customerId: customer.stripeCustomerId, origin })).url : null
      // What the customer's passes (one per home) have left to charge: the lines of its visits that are not done, cancelled or skipped.
      const [rule, ahead, lines] = await Promise.all([
        loadTaxRule(db, organizationId),
        db.select({ id: s.visit.id, status: s.visit.status }).from(s.visit).where(inArray(s.visit.jobId, held.map((h) => h.pass.id))),
        db.select().from(s.lineItem).where(and(eq(s.lineItem.organizationId, organizationId), inArray(s.lineItem.jobId, held.map((h) => h.pass.id)))),
      ])
      const left = ahead.filter((v) => !["completed", "cancelled", "skipped"].includes(v.status)).reduce((sum, v) => sum + visitPrice(linesOfVisit(lines, v.id), rule), 0)
      await queueMessage(db, {
        organizationId, customerId: customer.id, kind: "card-expiring", key: `pm-${method.id}`,
        data: { ...baseData(origin, customer), card: cardWords(customer), cardState: "was removed or has expired", left, updateUrl: link },
      })
      return
    }
    default:
      return
  }
}
