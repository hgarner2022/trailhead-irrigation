import "server-only"
import { customerStreet } from "@/lib/admin/address-needed"
import { and, eq, isNull } from "drizzle-orm"
import type Stripe from "stripe"
import * as s from "@/db/schema"
import { noCardFormLine } from "@/lib/settings/company"
import { loadCompany } from "@/lib/settings/server/company"
import { readAppUrl } from "@/lib/env"
import { baseData, brandWords, receiptNumber } from "@/lib/messaging/data"
import { queueMessage, queueStaffMessage } from "@/lib/messaging/queue"
import { quoteUrl } from "@/lib/messaging/tokens"
import { paidDay, recordPaymentRow } from "@/lib/money/record"
import { receiptLink } from "@/lib/portal/receipt-path"
import { canQuote, quoteStateOf } from "@/lib/quotes/rules"
import { toCents } from "@/lib/stripe/client"
import { ensureStripeCustomer } from "@/lib/stripe/customer"
import { keepPaidCard, paidCardOf } from "@/lib/stripe/kept-card"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { emitEvent } from "../webhooks/deliver"
import { approveQuote, closedWords } from "./approve"
import { loadQuote, type QuoteRow } from "./queries"
import { peopleOf } from "./send"

// The deposit of a quote, paid by card from the quote page (docs/plans/2026-12-08-requests-and-quotes-data-model.md, build step 6). The customer's "Approve and pay $300" opens a Stripe
// Checkout Session in payment mode for exactly the deposit fixed when the quote was sent, as the invoice pay page does (`src/lib/stripe/invoice-checkout.ts`): a card only, Stripe's own
// unticked save box, the quote's id on the session and on its payment intent. The quote counts as approved only when the payment went through: `applyQuoteDeposit` (run by the webhook, and
// again when the customer comes back from Stripe's page, whichever is first) approves it through the one approve path and writes the deposit as a payment row on the job that approval made.
// A closed card page changes nothing. Nothing here refunds anything: money that arrives for a quote that is no longer open is recorded and the office is told (decision 7).

/** The alert kind on Home for a deposit that arrived for a quote that was no longer open (or already had its deposit). */
export const QUOTE_DEPOSIT_ALERT = "quote-deposit"

const dollars = (n: number) => `$${n.toLocaleString("en-US")}`

/** What a deposit's receipt and Stripe's card page call it: the prototype's line on Stripe's page ("Deposit for quote Q-2026-0007"). */
export const depositName = (number: string) => `Deposit for quote ${number}`

/**
 * The receipt's own arguments for a deposit: one line, the deposit, so the receipt says what was paid and never that the whole quote is. The receipt's lead reads
 * "Your <serviceName> at <street> is paid.", so the name is the same phrase in lower case.
 */
export function depositReceipt(quote: Pick<QuoteRow, "number">, amount: number) {
  return { serviceName: `deposit for quote ${quote.number}`, lines: [{ name: depositName(quote.number), amount }], subtotal: amount, tax: 0, total: amount }
}

export type StartDeposit = { url: string } | { approved: QuoteRow }


/** A Stripe call for the card page that did not go through (Stripe not answering, practice mode with a live key): no page is opened, the pay page's own sentence is the answer, and nothing is written. */
async function orNoForm<T>(ctx: Ctx, what: string, call: () => Promise<T>): Promise<T> {
  try {
    return await call()
  } catch (error) {
    console.error(`Could not ${what} for a quote's deposit`, error instanceof Error ? error.message : "unknown error")
    throw new ApiError("unprocessable", noCardFormLine(await loadCompany(ctx.db, ctx.organizationId)))
  }
}

/**
 * Opens (or hands back) the card page for a Sent quote's deposit. One live session per quote: the session the quote already holds is read first, so a second press, a second tab and a press
 * after coming back from Stripe never open a second page to pay on. That session paid means the deposit is in: it is applied here and the approved quote is the answer. Still open, its address
 * is the answer again. Only when it expired (or none was made) is a new one opened, on an idempotency key of the quote and the minute. A quote with no deposit, or one that is no longer open,
 * is refused with its words; a quote already approved answers itself.
 */
export async function startQuoteDeposit(ctx: Ctx, stripe: Stripe, quoteId: string): Promise<StartDeposit> {
  const quote = await loadQuote(ctx, quoteId)
  const state = quoteStateOf(quote)
  if (state === "approved") return { approved: quote }
  if (!canQuote(state, "approve")) throw new ApiError("conflict", closedWords(quote))
  if (!quote.depositAmount) throw new ApiError("conflict", "This quote asks for no deposit. Approve it instead.")
  const origin = readAppUrl()
  if (quote.stripeCheckoutSessionId) {
    // A failure to read the session is a failure to open the form: never a second session beside one that may have been paid.
    const held = quote.stripeCheckoutSessionId
    const prior = await orNoForm(ctx, "read the card page", () => stripe.checkout.sessions.retrieve(held))
    if (prior.payment_status === "paid") {
      await applyQuoteDeposit(ctx, stripe, prior, origin)
      return { approved: await loadQuote(ctx, quote.id) }
    }
    if (prior.status === "open" && prior.url) return { url: prior.url }
  }
  const link = quoteUrl(origin, quote.id, quote.number)
  const metadata = { purpose: "quote", quoteId: quote.id }
  const amount = quote.depositAmount
  const session = await orNoForm(ctx, "open the card page", async () => stripe.checkout.sessions.create(
    {
      mode: "payment",
      customer: await ensureStripeCustomer(ctx.db, stripe, quote.customerId, ctx.now, ctx.organizationId),
      // Only a card, as on an invoice: a saved bank debit could not be charged off-session.
      allowed_payment_method_types: ["card"],
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: toCents(amount), product_data: { name: depositName(quote.number) } } }],
      // Stripe shows its own unticked save box; no setup_future_usage, so nothing is kept unless it is ticked.
      saved_payment_method_options: { payment_method_save: "enabled" },
      payment_intent_data: { metadata },
      metadata,
      // Back to the quote's own page either way. `paid` only asks the page to read the session at once; it proves nothing.
      success_url: `${link}&paid=1`,
      cancel_url: link,
    },
    // Two presses of the button in one minute open one session.
    { idempotencyKey: `quote-deposit-${quote.id}-${Math.floor(ctx.now.getTime() / 60_000)}` },
  ))
  if (!session.url) throw new ApiError("unprocessable", noCardFormLine(await loadCompany(ctx.db, ctx.organizationId)))
  await ctx.db.update(s.quote).set({ stripeCheckoutSessionId: session.id, updatedAt: ctx.now }).where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, ctx.organizationId)))
  return { url: session.url }
}

/**
 * The customer came back from Stripe's page (or the page is read with a session on the quote): reads the session the quote holds and, when Stripe says it was paid, applies it at once, so the
 * page shows Approved without waiting for the webhook. Anything else (no session, not paid, Stripe not answering) changes nothing and the quote is answered as it stands.
 */
export async function settleQuoteDeposit(ctx: Ctx, stripe: Stripe, quoteId: string): Promise<QuoteRow> {
  const quote = await loadQuote(ctx, quoteId)
  if (quoteStateOf(quote) !== "sent" || !quote.depositAmount || !quote.stripeCheckoutSessionId) return quote
  try {
    const session = await stripe.checkout.sessions.retrieve(quote.stripeCheckoutSessionId)
    if (session.payment_status === "paid") await applyQuoteDeposit(ctx, stripe, session, readAppUrl())
  } catch (error) {
    console.error("Could not read a quote's deposit session", error instanceof Error ? error.message : "unknown error")
  }
  return loadQuote(ctx, quote.id)
}

export type QuoteDepositResult = "recorded" | "already-recorded" | "ignored"

/**
 * A quote's deposit session was paid: approves the quote (the one approve path: one job, once), writes the deposit as a payment row on that job, keeps the card when the customer ticked
 * Stripe's box, and queues the receipt. Run by the webhook and by the customer's return from Stripe's page, in either order and any number of times: the approval is one atomic claim, the
 * payment row is unique on its Stripe payment intent (only the run that inserts it emits `payment.succeeded`), the receipt is keyed by the payment row and the quote takes its payment id
 * only while it has none. The database handle has no transactions, so the order is the guarantee: every Stripe read first, then the approval (which fixes the job), then the row, then what
 * follows from the row; a retry after a crash half way finishes the work.
 *
 * A quote that is no longer open when the money arrives (revised, archived or declined at the same moment) gets no job: the money is a payment row on the customer, the receipt still goes,
 * and Home and the owners' email say so. The same alert is raised when the quote already had a deposit payment (a second card page paid, or the office had recorded it by hand).
 * Nothing is refunded automatically.
 */
export async function applyQuoteDeposit(ctx: Ctx, stripe: Stripe, session: Stripe.Checkout.Session, origin: string): Promise<QuoteDepositResult> {
  const org = ctx.organizationId
  const now = ctx.now
  const quoteId = session.metadata?.quoteId
  if (!quoteId || session.metadata?.purpose !== "quote" || session.payment_status !== "paid") return "ignored"
  const [quote] = await ctx.db.select().from(s.quote).where(and(eq(s.quote.id, quoteId), eq(s.quote.organizationId, org)))
  const intentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id
  if (!quote || !intentId) return "ignored"
  // What Stripe took, in whole dollars: the session's own total, which is the deposit the quote fixed when it was sent.
  const amount = typeof session.amount_total === "number" && session.amount_total > 0 ? Math.round(session.amount_total / 100) : quote.depositAmount
  if (!amount) return "ignored"
  const [taken] = await ctx.db.select({ id: s.charge.id, jobId: s.charge.jobId }).from(s.charge).where(and(eq(s.charge.stripePaymentIntentId, intentId), eq(s.charge.organizationId, org)))
  // Settled already: the row is there and the quote names it.
  if (taken && quote.depositPaymentId === taken.id) return "already-recorded"

  const card = await paidCardOf(stripe, intentId)

  // The approval, by the customer whose payment this is. A quote already approved answers its job; one that is no longer open has none.
  let jobId: string | null = taken?.jobId ?? null
  let closed = false
  if (!taken) {
    try {
      const approved = await approveQuote(ctx, quote.id, { by: "customer", tell: true, depositPaid: true })
      jobId = approved.jobId || null
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error
      closed = true
    }
  }

  const inserted = await recordPaymentRow(ctx.db, { organizationId: org, jobId, visitId: null, customerId: quote.customerId, amount, method: "card_now", status: "succeeded", stripePaymentIntentId: intentId, receiptUrl: card.receiptUrl, now })
  const [row] = inserted ? [inserted] : await ctx.db.select().from(s.charge).where(and(eq(s.charge.stripePaymentIntentId, intentId), eq(s.charge.organizationId, org)))
  if (!row) return "ignored"
  if (inserted)
    await emitEvent(ctx.db, org, "payment.succeeded", { paymentId: row.id, ...(jobId ? { jobId } : {}), quoteId: quote.id, amount: row.amount, method: "card_now" }, {
      about: "payment", aboutId: row.id, customerId: quote.customerId, jobId, who: "system", at: now,
      detail: { amount: row.amount, method: "card_now", quoteNumber: quote.number, deposit: true, cardKept: card.cardKept },
    })

  const { customer, property } = await peopleOf(ctx, quote)
  await keepPaidCard(ctx.db, stripe, org, customer, card, session, now)
  await queueMessage(ctx.db, {
    organizationId: org, customerId: customer.id, kind: "receipt", key: `payment-${row.id}`,
    data: { ...baseData(origin, customer), amount: row.amount, ...depositReceipt(quote, row.amount), address: customerStreet(property.address), paidOn: paidDay(now), number: receiptNumber(row.id), card: card.method?.card ? brandWords(card.method.card.brand, card.method.card.last4) : null, nextLine: "", receiptUrl: receiptLink(origin, row.id) },
  })

  // The quote names the payment that paid its deposit, once: a second payment for the same quote never replaces the first.
  const named = await ctx.db.update(s.quote).set({ depositPaymentId: row.id, stripePaymentIntentId: intentId, updatedAt: now }).where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, org), isNull(s.quote.depositPaymentId))).returning({ id: s.quote.id })
  const [after] = named.length ? [{ depositPaymentId: row.id }] : await ctx.db.select({ depositPaymentId: s.quote.depositPaymentId }).from(s.quote).where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, org)))
  const extra = after?.depositPaymentId !== row.id
  if (closed || !jobId || extra) await alertUnmatchedDeposit(ctx, quote, [customer.firstName, customer.lastName].filter(Boolean).join(" "), row, extra && !closed && Boolean(jobId))
  return inserted ? "recorded" : "already-recorded"
}

/** The Home line for money nobody was waiting for. */
export const unmatchedDepositMessage = (name: string, quote: Pick<QuoteRow, "number">, amount: number, second: boolean) =>
  second ? `Second deposit received on quote ${quote.number}: ${name} paid ${dollars(amount)}. Refund it by hand.` : `Deposit received on a quote that is no longer open: ${name} paid ${dollars(amount)} on quote ${quote.number}. Refund it by hand.`

/**
 * Tells the office about a deposit that could not be what approves its quote (decision 7): one Home row (`admin_alert`, kind `quote-deposit`, keyed by the payment so each such payment
 * is one row) and one email to the owners and admins. Never a text, and nothing is refunded.
 */
async function alertUnmatchedDeposit(ctx: Ctx, quote: Pick<QuoteRow, "id" | "number">, name: string, payment: { id: string; amount: number; jobId: string | null }, second: boolean): Promise<void> {
  const message = unmatchedDepositMessage(name, quote, payment.amount, second)
  await ctx.db.insert(s.adminAlert).values({ organizationId: ctx.organizationId, kind: QUOTE_DEPOSIT_ALERT, key: `${quote.id}:${payment.id}`, jobId: payment.jobId, message }).onConflictDoNothing()
  await queueStaffMessage(ctx.db, ctx.organizationId, "admin-alert", `quote-deposit:${payment.id}`, { origin: readAppUrl(), title: message.replace(/\.$/, ""), detail: message, path: `/admin/quotes/${encodeURIComponent(quote.id)}` })
}
