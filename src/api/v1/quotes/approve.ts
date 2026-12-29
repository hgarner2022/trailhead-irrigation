import "server-only"
import { and, asc, eq, isNotNull, isNull, notInArray } from "drizzle-orm"
import * as s from "@/db/schema"
import { recordEvent, whoOf } from "@/lib/events/record"
import { bringBackForNewWork } from "@/lib/customers/bring-back"
import { insertLines } from "@/lib/jobs/write-lines"
import { canQuote, quoteStateOf } from "@/lib/quotes/rules"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { today } from "../shared"
import { alertDecided } from "./alert"
import { loadQuote, type QuoteRow } from "./queries"
import { peopleOf, queueQuoteMessage } from "./send"

/** The words a refused decision answers with, by what the quote is now. */
export function closedWords(quote: QuoteRow): string {
  const state = quoteStateOf(quote)
  if (state === "declined") return "This quote was declined."
  if (state === "approved") return "This quote was already approved."
  return "This quote is no longer open."
}

/** The job the quote was made from, unless it was canceled since: approved work goes on a job of its own then, never on a canceled one nobody looks at. */
async function openJobOf(ctx: Ctx, quote: QuoteRow): Promise<string | null> {
  if (!quote.jobId) return null
  const [job] = await ctx.db.select({ cancelledAt: s.job.cancelledAt }).from(s.job).where(and(eq(s.job.id, quote.jobId), eq(s.job.organizationId, ctx.organizationId)))
  return job?.cancelledAt ? null : quote.jobId
}

/**
 * Makes sure the approved quote has its job, once however often it is called and whoever calls: the job's id was fixed when the quote was approved (`quote.job_id`), so a second call, a
 * race, or a retry after a failure partway lands on the same job row and the same lines.
 *  - A job made from nothing (the usual case): inserted with that id, `sold_on` today, the quote's dates and id, and the quote's frozen lines as its lines.
 *  - A job that already existed (`quotes.createFromJob`, a job that was waiting for a quote): attached, claimed by the one update that only a job with no quote passes; its unpriced
 *    lines (and a visit's own line) are canceled and the quote's frozen lines become its lines, on the job's first live visit when it has one (so that visit is priced at the quote and is collected
 *    for it), so the job carries the prices the customer agreed to.
 */
async function ensureJob(ctx: Ctx, quote: QuoteRow): Promise<string> {
  const org = ctx.organizationId
  const jobId = quote.jobId!
  const day = quote.decidedOn ?? today(ctx)
  const lines = quote.lines.map((l) => ({ name: l.name, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, taxable: l.taxable, ...(l.serviceKey ? { serviceKey: l.serviceKey } : {}) }))
  const [existing] = await ctx.db.select().from(s.job).where(and(eq(s.job.id, jobId), eq(s.job.organizationId, org)))
  if (existing) {
    if (existing.quoteId) return jobId
    const [attached] = await ctx.db
      .update(s.job)
      .set({ soldOn: existing.soldOn ?? day, quoteSentOn: quote.sentOn, quoteAcceptedOn: day, quoteId: quote.id, updatedAt: ctx.now })
      .where(and(eq(s.job.id, jobId), isNull(s.job.quoteId)))
      .returning({ id: s.job.id })
    if (attached) {
      await ctx.db.update(s.lineItem).set({ cancelledAt: ctx.now, updatedAt: ctx.now }).where(and(eq(s.lineItem.jobId, jobId), isNull(s.lineItem.cancelledAt)))
      // The quote's lines are what the job's visit is paid for: they go on its (first live) visit, as the visit's own line did, so the visit's price, Done and Collect read the quote's total. A job
      // with no visit yet keeps them on the job until a visit is added.
      const [visit] = await ctx.db.select({ id: s.visit.id }).from(s.visit).where(and(eq(s.visit.jobId, jobId), notInArray(s.visit.status, ["cancelled", "skipped"]))).orderBy(asc(s.visit.createdAt), asc(s.visit.id)).limit(1)
      await insertLines(ctx.db, { organizationId: org, jobId, now: ctx.now, asQuoted: true }, visit ? lines.map((l) => ({ ...l, visitId: visit.id })) : lines)
      await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: jobId, customerId: quote.customerId, jobId, kind: "job.sold", detail: { source: existing.source, name: quote.serviceName, quote: quote.number }, who: whoOf(ctx), at: ctx.now })
    }
    return jobId
  }
  const [made] = await ctx.db
    .insert(s.job)
    .values({ id: jobId, organizationId: org, customerId: quote.customerId, propertyId: quote.propertyId, source: quote.requestId ? "site" : "office", soldOn: day, quoteSentOn: quote.sentOn, quoteAcceptedOn: day, quoteId: quote.id, createdAt: ctx.now })
    .onConflictDoNothing()
    .returning({ id: s.job.id })
  if (made) {
    await bringBackForNewWork(ctx.db, { organizationId: org, customerId: quote.customerId, who: whoOf(ctx), now: ctx.now })
    await insertLines(ctx.db, { organizationId: org, jobId, now: ctx.now, asQuoted: true }, lines)
    await recordEvent(ctx.db, { organizationId: org, about: "job", aboutId: jobId, customerId: quote.customerId, jobId, kind: "job.sold", detail: { source: quote.requestId ? "site" : "office", name: quote.serviceName, quote: quote.number }, who: whoOf(ctx), at: ctx.now })
  }
  return jobId
}

export interface Approved {
  quote: QuoteRow
  jobId: string
  /** this call is the one that approved it (a repeat, a race lost to another approval and a retry answer false) */
  fresh: boolean
}

/**
 * Approves a Sent quote and makes its job, exactly once. The quote becomes Approved in one update that only a Sent, undecided, unreplaced, unarchived quote passes, and that update also fixes the
 * job's id, so a double tap, two calls at once and a retry after a failure partway all land on one job. `by` is `customer` for the customer's own tap or the person who marked it after a call.
 * `depositPaid` says the deposit arrived with the approval (the card payment that approved it, or the office recording it), so the confirmation says it was received.
 * `tell` queues the one confirmation message (by the customer's mobile or email, through the queue's consent, practice-mode and paused-number rules); a customer's own approval raises the
 * Home row and the email to the owners and admins, a decision the office made itself raises neither. Called again on an approved quote it finishes anything left undone and changes nothing else.
 */
export async function approveQuote(ctx: Ctx, quoteId: string, o: { by: "customer" | "staff"; tell: boolean; depositPaid?: boolean }): Promise<Approved> {
  const org = ctx.organizationId
  const quote = await loadQuote(ctx, quoteId)
  const state = quoteStateOf(quote)
  if (state === "approved") {
    // already decided: a repeat is the same answer, after finishing a job that a failure left unmade
    return { quote, jobId: quote.jobId ? await ensureJob(ctx, quote) : "", fresh: false }
  }
  if (!canQuote(state, "approve")) throw new ApiError("conflict", closedWords(quote))
  const jobId = (await openJobOf(ctx, quote)) ?? crypto.randomUUID()
  const [claimed] = await ctx.db
    .update(s.quote)
    .set({ outcome: "approved", decidedOn: today(ctx), decidedBy: o.by === "customer" ? "customer" : whoOf(ctx), jobId, updatedAt: ctx.now })
    .where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, org), isNotNull(s.quote.sentOn), isNull(s.quote.outcome), isNull(s.quote.replacedByQuoteId), isNull(s.quote.archivedAt)))
    .returning()
  if (!claimed) {
    // someone decided at the same moment: if it was an approval it is the same answer, anything else is refused with its words
    const [now] = await ctx.db.select().from(s.quote).where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, org)))
    if (now && quoteStateOf(now) === "approved") return { quote: now, jobId: now.jobId ? await ensureJob(ctx, now) : "", fresh: false }
    throw new ApiError("conflict", closedWords(now ?? quote))
  }
  const made = await ensureJob(ctx, claimed)
  await recordEvent(ctx.db, { organizationId: org, about: "quote", aboutId: claimed.id, customerId: claimed.customerId, jobId: made, kind: "quote.approved", detail: { number: claimed.number, total: claimed.total, by: claimed.decidedBy, ...(claimed.depositAmount ? { deposit: claimed.depositAmount } : {}) }, who: whoOf(ctx), at: ctx.now })
  if (o.tell) await queueQuoteMessage(ctx, "quote-approved", claimed, `quote-approved-${claimed.id}`, { depositPaid: o.depositPaid })
  if (o.by === "customer") {
    const { customer } = await peopleOf(ctx, claimed)
    await alertDecided(ctx, claimed, [customer.firstName, customer.lastName].filter(Boolean).join(" "), "approved", made)
  }
  return { quote: claimed, jobId: made, fresh: true }
}

/**
 * The customer declines a Sent quote: no job, no message to the customer (Hannah, Dec 8 2026), one Home row and one email to the owners and admins. Done once, by the same kind of
 * single update; a repeat of a decline is the same answer.
 */
export async function declineQuote(ctx: Ctx, quoteId: string): Promise<QuoteRow> {
  const org = ctx.organizationId
  const quote = await loadQuote(ctx, quoteId)
  const state = quoteStateOf(quote)
  if (state === "declined") return quote
  if (!canQuote(state, "decline")) throw new ApiError("conflict", closedWords(quote))
  const [claimed] = await ctx.db
    .update(s.quote)
    .set({ outcome: "declined", decidedOn: today(ctx), decidedBy: "customer", updatedAt: ctx.now })
    .where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, org), isNotNull(s.quote.sentOn), isNull(s.quote.outcome), isNull(s.quote.replacedByQuoteId), isNull(s.quote.archivedAt)))
    .returning()
  if (!claimed) {
    const [now] = await ctx.db.select().from(s.quote).where(and(eq(s.quote.id, quote.id), eq(s.quote.organizationId, org)))
    if (now && quoteStateOf(now) === "declined") return now
    throw new ApiError("conflict", closedWords(now ?? quote))
  }
  await recordEvent(ctx.db, { organizationId: org, about: "quote", aboutId: claimed.id, customerId: claimed.customerId, jobId: claimed.jobId, kind: "quote.declined", detail: { number: claimed.number, total: claimed.total }, who: whoOf(ctx), at: ctx.now })
  const { customer } = await peopleOf(ctx, claimed)
  await alertDecided(ctx, claimed, [customer.firstName, customer.lastName].filter(Boolean).join(" "), "declined", null)
  return claimed
}
