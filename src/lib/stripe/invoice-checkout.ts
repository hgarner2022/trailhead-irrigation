import "server-only"
import { and, eq } from "drizzle-orm"
import type Stripe from "stripe"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { noCardFormLine, noInvoiceLine } from "@/lib/settings/company"
import { loadCompany } from "@/lib/settings/server/company"
import { signToken, verifyToken } from "@/lib/messaging/tokens"
import { arrivedFor, invoiceAmount, invoiceStatus } from "@/lib/money/invoice"
import { paidDay } from "@/lib/money/record"
import { loadTaxRule } from "@/lib/money/tax-rule"
import { jobOwed } from "@/lib/money/words"
import { toCents } from "./client"
import { ensureStripeCustomer } from "./customer"
import { applyInvoicePayment } from "./invoice-payment"

export type StartBillPayment = { ok: true; url: string } | { ok: false; message: string }


/**
 * Whether an invoice can be paid now, and the one sentence when it cannot: paid or canceled, paid by check, Venmo or cash in the meantime, part paid another way, or nothing to
 * pay. The amount a payable invoice asks is always its frozen total. The pay page's card form and its card-on-file tap both read it, so they never disagree.
 */
export async function invoicePayable(db: Database, invoice: typeof s.invoice.$inferSelect, now: Date): Promise<{ ok: true } | { ok: false; message: string }> {
  const status = invoiceStatus(invoice, paidDay(now))
  if (status === "paid") return { ok: false, message: "This invoice is already paid." }
  if (status === "cancelled") return { ok: false, message: "This invoice was canceled." }
  const org = invoice.organizationId
  const [lines, payments] = await Promise.all([
    db.select().from(s.lineItem).where(and(eq(s.lineItem.jobId, invoice.jobId), eq(s.lineItem.organizationId, org))),
    db.select().from(s.charge).where(and(eq(s.charge.jobId, invoice.jobId), eq(s.charge.organizationId, org))),
  ])
  // Money that arrived another way (a check, Venmo or cash) while the page was open: covered is paid, and part of it needs a new amount from the office.
  // The job owes its lines with their sales tax at today's rate, which can differ from the rate the invoice froze (the office edited it), so what the job owes alone proves nothing:
  // only payments recorded for this invoice since it was made count against it (`arrivedFor`). Otherwise it is payable at its frozen total.
  const owed = jobOwed(lines.filter((l) => !l.cancelledAt), payments, await loadTaxRule(db, org))
  const arrived = arrivedFor(invoice, payments)
  if (owed <= 0 || (invoice.total > 0 && arrived >= invoice.total)) return { ok: false, message: "This invoice is already paid." }
  if (arrived > 0) return { ok: false, message: "Part of this invoice was paid another way. Please call us for the new amount." }
  // A line lowered or removed since the invoice was sent: it must not ask for more than the work now comes to. The same lines before tax, so a changed tax rate alone proves nothing.
  const named = new Set(invoice.lines.flatMap((l) => (l.visitId ? [l.visitId] : [])))
  const whole = invoice.lines.some((l) => !l.visitId)
  const current = invoiceAmount(lines.filter((l) => !l.cancelledAt && (l.visitId ? named.has(l.visitId) : whole)))
  if (current < invoiceAmount(invoice.lines)) return { ok: false, message: "This invoice has changed. Please call us for the new amount." }
  if (invoice.total <= 0) return { ok: false, message: "There is nothing to pay on this invoice." }
  return { ok: true }
}

/**
 * The pay page's button: opens a Stripe Checkout Session in payment mode for the invoice's total and returns the address to send the
 * customer to. The token is checked here again (the action is reachable by anyone). An invoice that is paid or canceled, or whose job
 * was paid by check, Venmo or cash in the meantime, opens nothing. The card is kept only when the customer ticks Stripe's own "Save my payment method for future use" box (`saved_payment_method_options.payment_method_save`,
 * unticked by default; it needs the Stripe `customer` the session already has, so a pass holder or a customer with a card gets the same box), and
 * both it and its payment intent carry the invoice id so the webhook finds the invoice. The session's id is stored on the invoice.
 */
export async function startBillPayment(db: Database, stripe: Stripe, input: { invoiceId: string; token: string | null; origin: string; now?: Date }): Promise<StartBillPayment> {
  const now = input.now ?? new Date()
  if (!verifyToken("invoice-pay", input.invoiceId, input.token)) return { ok: false, message: "This link didn't work. Use the link in your text or email." }
  const [invoice] = await db.select().from(s.invoice).where(eq(s.invoice.id, input.invoiceId))
  if (!invoice) return { ok: false, message: noInvoiceLine(await loadCompany(db)) }
  const payable = await invoicePayable(db, invoice, now)
  if (!payable.ok) return payable
  const org = invoice.organizationId
  try {
    // One card form per invoice, as a quote's deposit has: the form it already opened is read first, so a second tab or a press after coming back never opens a second form to pay on.
    if (invoice.stripeCheckoutSessionId) {
      const prior = await stripe.checkout.sessions.retrieve(invoice.stripeCheckoutSessionId)
      // Paid a moment ago and the webhook has not landed: written now, the one way the webhook writes it, and said.
      if (prior.payment_status === "paid") {
        await applyInvoicePayment(db, stripe, org, prior, input.origin, now)
        return { ok: false, message: "This invoice is already paid." }
      }
      if (prior.status === "open" && prior.url) return { ok: true, url: prior.url }
    }
    const customer = await ensureStripeCustomer(db, stripe, invoice.customerId, now, org)
    const metadata = { purpose: "invoice", invoiceId: invoice.id }
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer,
        // Only a card: a saved bank debit could not be charged off-session.
        allowed_payment_method_types: ["card"],
        line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: toCents(invoice.total), product_data: { name: `Trailhead invoice ${invoice.number}` } } }],
        // Stripe shows its own unticked save box; no setup_future_usage, so nothing is kept unless it is ticked.
        saved_payment_method_options: { payment_method_save: "enabled" },
        payment_intent_data: { metadata },
        metadata,
        success_url: `${input.origin}/pay/${invoice.id}/paid`,
        cancel_url: `${input.origin}/pay/${invoice.id}?token=${signToken("invoice-pay", invoice.id)}`,
      },
      // Two presses of the button in one minute open one session.
      { idempotencyKey: `bill-${invoice.id}-${Math.floor(now.getTime() / 60_000)}` },
    )
    if (!session.url) return { ok: false, message: noCardFormLine(await loadCompany(db, org)) }
    await db.update(s.invoice).set({ stripeCheckoutSessionId: session.id, updatedAt: now }).where(and(eq(s.invoice.id, invoice.id), eq(s.invoice.organizationId, org)))
    return { ok: true, url: session.url }
  } catch (error) {
    console.error("Could not open the card form for an invoice", error instanceof Error ? error.message : "unknown error")
    return { ok: false, message: noCardFormLine(await loadCompany(db, org)) }
  }
}

/**
 * The customer is back from Stripe before Stripe's notice has arrived: the card form this invoice opened is read, and if it was paid the payment is written now, the one way the webhook
 * writes it (`applyInvoicePayment`, safe to run twice). Nothing is charged here.
 */
export async function settleFromCardForm(db: Database, stripe: Stripe, invoiceId: string, origin: string, now = new Date()): Promise<boolean> {
  const [invoice] = await db.select().from(s.invoice).where(eq(s.invoice.id, invoiceId))
  if (!invoice?.stripeCheckoutSessionId) return false
  const session = await stripe.checkout.sessions.retrieve(invoice.stripeCheckoutSessionId)
  if (session.payment_status !== "paid") return false
  await applyInvoicePayment(db, stripe, invoice.organizationId, session, origin, now)
  return true
}
