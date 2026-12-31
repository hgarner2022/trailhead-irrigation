import "server-only"
import { receiptLink } from "@/lib/portal/receipt-path"
import { and, asc, eq, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import { readAppUrl } from "@/lib/env"
import { visitName } from "@/lib/events/names"
import { recordEventSafe, whoOf } from "@/lib/events/record"
import { loadJobKind } from "@/lib/jobs/kind-load"
import { lineTax } from "@/lib/jobs/tax"
import { setVisitLinePrice } from "@/lib/jobs/write-lines"
import { baseData, jobAddress, receiptLines, receiptNumber, visitWhoDay } from "@/lib/messaging/data"
import { queueMessage } from "@/lib/messaging/queue"
import { arrivedFor } from "@/lib/money/invoice"
import { paidDay, recordPaymentRow, visitBalance } from "@/lib/money/record"
import { loadTaxRule } from "@/lib/money/tax-rule"
import { jobOwed } from "@/lib/money/words"
import { kindName } from "@/lib/pass/server/messages"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { expireCheckoutSession } from "../invoices/cancel"
import { openInvoiceOf } from "../invoices/queries"
import { emitEvent } from "../webhooks/deliver"

export const RECEIVED_BY = { check: "check", venmo: "Venmo", cash: "cash" } as const
export type ReceivedBy = keyof typeof RECEIVED_BY

export interface OfficePayment {
  jobId: string
  visitId?: string | null
  /** whole dollars received */
  amount: number
  method: ReceivedBy
  reference?: string | null
  paidOn?: string
  /** what the receipt says the money was for, when it is not the visit or the job as a whole (a quote's deposit: its own name and its one line) */
  receipt?: { serviceName: string; lines: { name: string; amount: number }[]; subtotal: number; tax: number; total: number }
}

/**
 * Money that covers an open invoice settles it: when what has arrived for it (`arrivedFor`) reaches its total, or the job owes nothing, the invoice's paid day is the day the money arrived (the payment's own
 * `paid_on`, so the invoice and its payment never count in two different months) and its payment is this row, so Home, Remind, the pay page and the money lines stop treating it as owed. Only the job's own
 * open invoice, only while it is unpaid and not canceled; a part payment leaves the invoice open (the pay page then refuses it, and the office sends a new one).
 * Other work waiting on the job does not keep a covered invoice open.
 */
async function settleOpenBill(ctx: Ctx, jobId: string, row: { id: string; method: string; paidOn: string | null }, customerId: string) {
  const org = ctx.organizationId
  const [lines, payments] = await Promise.all([
    ctx.db.select().from(s.lineItem).where(and(eq(s.lineItem.jobId, jobId), eq(s.lineItem.organizationId, org))),
    ctx.db.select().from(s.charge).where(and(eq(s.charge.jobId, jobId), eq(s.charge.organizationId, org))),
  ])
  const open = await openInvoiceOf(ctx.db, org, jobId)
  if (!open) return
  if (arrivedFor(open, payments) < open.total && jobOwed(lines.filter((l) => !l.cancelledAt), payments, await loadTaxRule(ctx.db, org)) > 0) return
  const settled = await ctx.db.update(s.invoice).set({ paidOn: row.paidOn ?? paidDay(ctx.now), paymentId: row.id, updatedAt: ctx.now }).where(and(eq(s.invoice.jobId, jobId), eq(s.invoice.organizationId, org), isNull(s.invoice.paidOn), isNull(s.invoice.cancelledAt))).returning({ id: s.invoice.id, number: s.invoice.number, total: s.invoice.total, session: s.invoice.stripeCheckoutSessionId })
  // The card form the customer may still have open is closed too, so the invoice is not paid twice.
  for (const b of settled) {
    await expireCheckoutSession(b.session)
    await recordEventSafe(ctx.db, { organizationId: org, about: "invoice", aboutId: b.id, customerId, jobId, kind: "invoice.paid", detail: { number: b.number, total: b.total, how: row.method }, who: whoOf(ctx), at: ctx.now })
  }
}

/** The price that, with its sales tax, comes to `amount`: the money taken is the visit's total. Where the rounding skips that exact total, the one a dollar under, so nothing is left unpaid. */
async function priceBeforeTax(ctx: Ctx, visitId: string, amount: number): Promise<number> {
  const rule = await loadTaxRule(ctx.db, ctx.organizationId)
  const [line] = await ctx.db.select().from(s.lineItem).where(and(eq(s.lineItem.visitId, visitId), isNull(s.lineItem.cancelledAt))).orderBy(asc(s.lineItem.createdAt), asc(s.lineItem.id)).limit(1)
  if (!line?.taxable || !rule.collectsSalesTax || rule.salesTaxPercent <= 0) return amount
  const total = (price: number) => price + lineTax({ quantity: 1, unitPrice: price, taxable: true }, rule)
  let price = Math.floor(amount / (1 + rule.salesTaxPercent / 100))
  while (total(price + 1) <= amount) price++
  return price
}

/**
 * Money the office was handed (check, Venmo or cash) as a succeeded payment row on the job: the one path under
 * `payments.record` and Done's "paid by" choices. A visit with no price yet takes the amount as its
 * price (its line). For a visit with a price it refuses what the rows would make wrong: a visit already paid in full, and an amount
 * above what is still unpaid on it (refused, not clamped: the record must say what was really handed over, so a stale panel or a
 * double submit writes nothing); the receipt is queued; the events are emitted.
 */
/**
 * Money handed over for a pass visit is recorded whether or not the customer has a card (a check, Venmo or cash for a visit the
 * card was not charged for); the one thing refused is a card charge Stripe is still working on, which would be paid twice.
 */
export async function assertNoCardChargeInFlight(ctx: Pick<Ctx, "db">, visitId: string) {
  const [pending] = await ctx.db.select({ id: s.charge.id }).from(s.charge).where(and(eq(s.charge.visitId, visitId), eq(s.charge.status, "pending")))
  if (pending) throw new ApiError("conflict", "A card charge for this visit is still going through")
}

export async function recordOfficePayment(ctx: Ctx, input: OfficePayment) {
  const [job] = await ctx.db.select().from(s.job).where(and(eq(s.job.id, input.jobId), eq(s.job.organizationId, ctx.organizationId)))
  if (!job) throw notFound("Job")
  let visit: typeof s.visit.$inferSelect | undefined
  if (input.visitId) {
    ;[visit] = await ctx.db.select().from(s.visit).where(and(eq(s.visit.id, input.visitId), eq(s.visit.organizationId, ctx.organizationId)))
    if (!visit) throw notFound("Visit")
    if (visit.jobId !== job.id) throw new ApiError("invalid", "That visit is not on this job", [{ path: "visitId", message: "Choose a visit of the job" }])
  }
  if (input.paidOn && input.paidOn > paidDay(ctx.now)) throw new ApiError("unprocessable", "Paid on can't be in the future.", [{ path: "paidOn", message: "Choose today or an earlier day" }])
  // The payments seen before the balance is checked: a second press that saw the same ones is the same payment, and is written once.
  const seen = await ctx.db.select({ id: s.charge.id }).from(s.charge).where(and(eq(s.charge.jobId, job.id), eq(s.charge.organizationId, ctx.organizationId)))
  if (!visit) {
    // A payment on the job as a whole follows the same rule as one on a visit: nothing on a canceled job, and never more than the job still has unpaid.
    if (job.cancelledAt) throw new ApiError("unprocessable", "This job is canceled.")
    const [lines, payments] = await Promise.all([
      ctx.db.select().from(s.lineItem).where(and(eq(s.lineItem.jobId, job.id), eq(s.lineItem.organizationId, ctx.organizationId))),
      ctx.db.select().from(s.charge).where(and(eq(s.charge.jobId, job.id), eq(s.charge.organizationId, ctx.organizationId))),
    ])
    const owed = jobOwed(lines.filter((l) => !l.cancelledAt), payments, await loadTaxRule(ctx.db, ctx.organizationId))
    if (input.amount > owed) throw new ApiError("unprocessable", `Only $${owed} is still unpaid on this job`, [{ path: "amount", message: `At most $${owed}` }])
  }
  let unpriced = false
  if (visit) {
    if (visit.status === "cancelled") throw new ApiError("unprocessable", "This visit is canceled.")
    await assertNoCardChargeInFlight(ctx, visit.id)
    const { price, owed } = await visitBalance(ctx.db, ctx.organizationId, visit)
    if (price > 0 && owed === 0) throw new ApiError("conflict", "This visit is already paid")
    if (price > 0 && input.amount > owed) throw new ApiError("unprocessable", `Only $${owed} is still unpaid on this visit`, [{ path: "amount", message: `At most $${owed}` }])
    unpriced = price === 0
  }
  // A visit nothing has priced takes the amount as its price: its line is priced (or made), and the job's total follows from its lines.
  if (visit && unpriced) await setVisitLinePrice(ctx.db, visit, await priceBeforeTax(ctx, visit.id, input.amount), ctx.now)
  const row = await recordPaymentRow(ctx.db, {
    organizationId: ctx.organizationId, jobId: job.id, visitId: visit?.id ?? null, customerId: job.customerId,
    amount: input.amount, method: input.method, reference: input.reference, paidOn: input.paidOn, status: "succeeded", once: `office:${job.id}:${seen.length}`, now: ctx.now,
  })
  if (!row) throw new ApiError("conflict", "That payment was already recorded")
  await settleOpenBill(ctx, job.id, row, job.customerId)
  const [customer] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.id, job.customerId), eq(s.customer.organizationId, ctx.organizationId)))
  if (customer) {
    // Named for the visit it was paid after; a payment on the job as a whole is named for the job (a Season Pass, else the work it is).
    const name = visit ? kindName(visit.kind) : job.season !== null ? "season of visits" : kindName(await loadJobKind(ctx.db, ctx.organizationId, job))
    await queueMessage(ctx.db, {
      organizationId: ctx.organizationId, customerId: customer.id, visitId: visit?.id ?? null, kind: "receipt", key: `payment-${row.id}`,
      data: { ...baseData(readAppUrl(), customer), amount: input.amount, serviceName: name, address: await jobAddress(ctx.db, job.id), paidOn: row.paidOn, number: receiptNumber(row.id), ...(await visitWhoDay(ctx.db, visit?.id)), ...(input.receipt ?? (await receiptLines(ctx.db, ctx.organizationId, job.id, visit?.id))), card: null, paidBy: RECEIVED_BY[input.method], nextLine: "", receiptUrl: receiptLink(readAppUrl(), row.id) },
    })
  }
  await emitEvent(ctx.db, ctx.organizationId, "payment.succeeded", { paymentId: row.id, jobId: job.id, ...(visit ? { visitId: visit.id } : {}), amount: input.amount, method: input.method }, {
    about: "payment", aboutId: row.id, customerId: job.customerId, jobId: job.id, visitId: visit?.id ?? null, who: whoOf(ctx), at: ctx.now,
    detail: { amount: input.amount, method: input.method, ...(visit ? { name: visitName(visit.kind) } : {}) },
  })
  // The old event name, for subscribers written before payments were rows.
  if (visit) await emitEvent(ctx.db, ctx.organizationId, "charge.succeeded", { visitId: visit.id, ...(job.season !== null ? { passId: job.id } : {}), amount: input.amount, method: input.method })
  return row
}
