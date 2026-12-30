import "server-only"
import { customerStreet } from "@/lib/admin/address-needed"
import { and, eq, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import { readAppUrl } from "@/lib/env"
import { recordEvent, whoOf } from "@/lib/events/record"
import { baseData } from "@/lib/messaging/data"
import { messageChannel, queueMessage, type MessageKind } from "@/lib/messaging/queue"
import { canQuote, depositOfQuote, depositProblem, quoteMoney, quoteStateOf } from "@/lib/quotes/rules"
import type { QuoteData } from "@/emails/types"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { today } from "../shared"
import { loadQuote, quoteLinkOf, taxRuleFor, type QuoteRow } from "./queries"

/** The message's arguments: the frozen lines, the tax, the total, the deposit when the quote asks for one (and whether it was received), the number and the signed quote link. */
export function quoteData(origin: string, customer: { firstName: string; email: string | null }, quote: QuoteRow, address: string, o: { depositPaid?: boolean } = {}): QuoteData {
  return {
    ...baseData(origin, customer), number: quote.number, serviceName: quote.serviceName, address,
    lines: quote.lines.map((l) => ({ name: l.name, amount: l.quantity * l.unitPrice, quantity: l.quantity, unitPrice: l.unitPrice })),
    ...(quote.tax > 0 ? { tax: quote.tax } : {}), total: quote.total, ...(quote.depositAmount ? { deposit: quote.depositAmount, ...(o.depositPaid ? { depositPaid: true } : {}) } : {}), quoteUrl: quoteLinkOf(quote) ?? `${origin}/quote/${quote.number}`,
  }
}

/** The customer and the street of a quote: what its messages and its page are about. */
export async function peopleOf(ctx: Ctx, quote: Pick<QuoteRow, "customerId" | "propertyId">) {
  const org = ctx.organizationId
  const [[customer], [property]] = await Promise.all([
    ctx.db.select().from(s.customer).where(and(eq(s.customer.id, quote.customerId), eq(s.customer.organizationId, org))),
    ctx.db.select().from(s.property).where(and(eq(s.property.id, quote.propertyId), eq(s.property.organizationId, org))),
  ])
  if (!customer || !property) throw notFound("Customer")
  return { customer, property }
}

/** Queues one quote message (a text by the customer's mobile, else email) with the key given, once. Returns whether a row was added. */
export async function queueQuoteMessage(ctx: Ctx, kind: Extract<MessageKind, "quote" | "quote-reminder" | "quote-approved">, quote: QuoteRow, key: string, o: { depositPaid?: boolean } = {}): Promise<boolean> {
  const { customer, property } = await peopleOf(ctx, quote)
  return queueMessage(ctx.db, { organizationId: ctx.organizationId, customerId: customer.id, kind, key, data: quoteData(readAppUrl(), customer, quote, customerStreet(property.address), o) as unknown as Record<string, unknown> })
}

/**
 * Sends a Draft quote: at least one line has a price, the lines and what they come to (the tax by Settings › Billing, per line) are fixed as they are now, it is sent today
 * (Mountain), the deposit (when one was set) is fixed as whole dollars against that total (more than $0, never above it), and one message with the quote link goes out by the customer's mobile or email. `tell: false` is "Send without telling" (Ryan called and will hand over the link himself).
 * Done once: the Draft becomes Sent in one update that only a Draft passes, so two presses send one message. A customer who cannot be reached is refused before anything is written.
 */
export async function sendQuote(ctx: Ctx, quoteId: string, tell: boolean): Promise<QuoteRow> {
  const quote = await loadQuote(ctx, quoteId)
  const state = quoteStateOf(quote)
  if (!canQuote(state, "send")) throw new ApiError("conflict", state === "sent" ? "This quote was already sent" : "Only a draft quote can be sent")
  if (!quote.lines.some((l) => l.unitPrice > 0)) throw new ApiError("unprocessable", "Price at least one line before sending the quote.", [{ path: "lines", message: "A priced line is needed" }])
  const { customer } = await peopleOf(ctx, quote)
  const channel = await messageChannel(ctx.db, customer, "quote")
  if (tell && !channel) throw new ApiError("unprocessable", `${customer.firstName} has no mobile or email to send the quote to.`)
  const money = quoteMoney(quote.lines, await taxRuleFor(ctx))
  // The deposit is against the total as the quote computes it (the lines with their sales tax), and is fixed as dollars with the lines.
  const problem = depositProblem(money.total, quote)
  if (problem) throw new ApiError("unprocessable", problem, [{ path: "deposit", message: problem }])
  const [sent] = await ctx.db
    .update(s.quote)
    .set({ ...money, depositAmount: depositOfQuote(money.total, quote), sentOn: today(ctx), sentVia: tell ? (channel === "sms" ? "text" : "email") : "none", updatedAt: ctx.now })
    .where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, ctx.organizationId), isNull(s.quote.sentOn), isNull(s.quote.archivedAt)))
    .returning()
  if (!sent) throw new ApiError("conflict", "This quote was already sent")
  if (tell) await queueQuoteMessage(ctx, "quote", sent, `quote-${sent.id}`)
  await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "quote", aboutId: sent.id, customerId: sent.customerId, jobId: sent.jobId, kind: "quote.sent", detail: { number: sent.number, total: sent.total, via: sent.sentVia, ...(sent.depositAmount ? { deposit: sent.depositAmount } : {}) }, who: whoOf(ctx), at: ctx.now })
  return sent
}

/**
 * Sends the customer a reminder of a quote that is waiting: one message with the quote link, key `quote-<id>-<today>`, so two presses in a day send one. Only a Sent quote is reminded,
 * only when a person presses the button (nothing reminds on its own). Says so when the customer has neither a mobile nor an email to reach.
 */
export async function remindQuote(ctx: Ctx, quoteId: string): Promise<QuoteRow> {
  const quote = await loadQuote(ctx, quoteId)
  if (!canQuote(quoteStateOf(quote), "remind")) throw new ApiError("conflict", "Only a quote that is waiting for an answer can be reminded")
  const { customer } = await peopleOf(ctx, quote)
  const key = `quote-${quote.id}-${today(ctx)}`
  const queued = await queueQuoteMessage(ctx, "quote-reminder", quote, key)
  if (!queued) {
    const [already] = await ctx.db.select({ id: s.messageLog.id }).from(s.messageLog).where(and(eq(s.messageLog.customerId, customer.id), eq(s.messageLog.kind, "quote-reminder"), eq(s.messageLog.key, key)))
    if (!already) throw new ApiError("unprocessable", `${customer.firstName} has no mobile or email to send the reminder to`)
    return quote
  }
  await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "quote", aboutId: quote.id, customerId: quote.customerId, jobId: quote.jobId, kind: "quote.reminded", detail: { number: quote.number }, who: whoOf(ctx), at: ctx.now })
  return quote
}
