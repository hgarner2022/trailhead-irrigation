import "server-only"
import { and, desc, eq, inArray, like, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import { readAppUrl } from "@/lib/env"
import { quoteUrl } from "@/lib/messaging/tokens"
import { depositOfQuote, nextQuoteNumber, quoteStateOf } from "@/lib/quotes/rules"
import { taxRuleOf, type TaxRule } from "@/lib/jobs/tax"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { canSeeContact } from "../shared"
import { billingOf } from "../settings/handlers"
import { isTech } from "../visible"
import type { QuoteOutType } from "./schemas"

export type QuoteRow = typeof s.quote.$inferSelect

/** The customer's quote link, or undefined where the site address is not configured. */
export function quoteLinkOf(row: Pick<QuoteRow, "id" | "number">): string | undefined {
  try {
    return quoteUrl(readAppUrl(), row.id, row.number)
  } catch {
    return undefined
  }
}

/** How a deposit was paid, read from its payment row and the refunds against it. */
export interface DepositPaid {
  how: "card" | "check" | "cash" | "venmo"
  paidOn: string | null
  reference: string | null
  refunded: boolean
}

/** The deposit payments of these quotes, by payment id: one read for the rows and one for their refunds. Empty when none of them was paid. */
export async function depositPaidOf(ctx: Ctx, rows: readonly Pick<QuoteRow, "depositPaymentId">[]): Promise<Map<string, DepositPaid>> {
  const ids = rows.map((r) => r.depositPaymentId).filter((id): id is string => Boolean(id))
  const out = new Map<string, DepositPaid>()
  if (ids.length === 0) return out
  const org = ctx.organizationId
  const [payments, refunds] = await Promise.all([
    ctx.db.select().from(s.charge).where(and(eq(s.charge.organizationId, org), inArray(s.charge.id, ids))),
    ctx.db.select({ of: s.charge.refundsPaymentId, amount: s.charge.amount }).from(s.charge).where(and(eq(s.charge.organizationId, org), inArray(s.charge.refundsPaymentId, ids), eq(s.charge.status, "succeeded"))),
  ])
  for (const p of payments) {
    const back = refunds.filter((r) => r.of === p.id).reduce((sum, r) => sum + r.amount, 0)
    out.set(p.id, { how: p.method === "check" || p.method === "cash" || p.method === "venmo" ? p.method : "card", paidOn: p.paidOn, reference: p.reference, refunded: p.amount + back <= 0 })
  }
  return out
}

/** The deposit as the API shows it: the dollars (a Draft typed as a percent reads the percent of its total as it is now) and how it was paid. A tech and a read key never get the reference. */
function depositOut(ctx: Ctx, r: QuoteRow, paid?: ReadonlyMap<string, DepositPaid>): QuoteOutType["deposit"] {
  const amount = depositOfQuote(r.total, r)
  if (amount === null) return null
  const p = r.depositPaymentId ? paid?.get(r.depositPaymentId) : undefined
  return {
    amount, percent: r.depositPercent, paymentId: r.depositPaymentId,
    paid: p ? { how: p.how, paidOn: p.paidOn, refunded: p.refunded, ...(canSeeContact(ctx) && !isTech(ctx) ? { reference: p.reference } : {}) } : null,
  }
}

/** One quote as the API shows it, with how its deposit was paid read from the payment rows. */
export const quoteOutPaid = async (ctx: Ctx, r: QuoteRow): Promise<QuoteOutType> => quoteOut(ctx, r, await depositPaidOf(ctx, [r]))

/** A quote as the API shows it. The link is a bearer link: only a key or person that may write gets it, and only once the quote was sent. `paid` is `depositPaidOf` for the rows shown (left out, a paid deposit reads its payment id only). */
export function quoteOut(ctx: Ctx, r: QuoteRow, paid?: ReadonlyMap<string, DepositPaid>): QuoteOutType {
  const link = canSeeContact(ctx) && r.sentOn ? quoteLinkOf(r) : undefined
  return {
    id: r.id, number: r.number, state: quoteStateOf(r), customerId: r.customerId, propertyId: r.propertyId, requestId: r.requestId, jobId: r.jobId, createdBy: r.createdBy,
    serviceName: r.serviceName, words: r.words, lines: r.lines.map((l) => ({ name: l.name, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, taxable: l.taxable, serviceKey: l.serviceKey ?? null })),
    amount: r.amount, tax: r.tax, total: r.total, deposit: depositOut(ctx, r, paid), createdOn: r.createdOn, sentOn: r.sentOn, sentVia: r.sentVia, decidedOn: r.decidedOn, outcome: r.outcome, decidedBy: r.decidedBy,
    replacedByQuoteId: r.replacedByQuoteId, replacesQuoteId: r.replacesQuoteId, archivedAt: r.archivedAt ? r.archivedAt.toISOString() : null, archiveReason: r.archiveReason,
    ...(link ? { quoteUrl: link } : {}), createdAt: r.createdAt.toISOString(),
  }
}

/** A tech sees only the quotes they made (`created_by` is their email); everyone else sees every quote of the organization. */
export function ownQuote(ctx: Ctx, row: Pick<QuoteRow, "createdBy">): boolean {
  if (!isTech(ctx)) return true
  return ctx.principal.kind === "person" && row.createdBy.toLowerCase() === ctx.principal.email.toLowerCase()
}

/** One of the organization's quotes; another organization's, and a tech's colleague's, is not found. */
export async function loadQuote(ctx: Ctx, id: string): Promise<QuoteRow> {
  const [row] = await ctx.db.select().from(s.quote).where(and(eq(s.quote.id, id), eq(s.quote.organizationId, ctx.organizationId)))
  if (!row || !ownQuote(ctx, row)) throw notFound("Quote")
  return row
}

/** The tax rule of Settings › Billing, the one the invoice and the job read. */
export async function taxRuleFor(ctx: Ctx): Promise<TaxRule> {
  const [org] = await ctx.db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, ctx.organizationId))
  return taxRuleOf(billingOf(org!.settings))
}

/**
 * Inserts a quote under the next number of the year (the organization's highest plus one). Two quotes made at once race on the unique index and the loser takes the next
 * number, once; a second loss is refused.
 */
export async function insertQuote(ctx: Ctx, year: number, values: Omit<typeof s.quote.$inferInsert, "number" | "organizationId">): Promise<QuoteRow> {
  const org = ctx.organizationId
  const byId = async () => (values.id ? (await ctx.db.select().from(s.quote).where(and(eq(s.quote.id, values.id), eq(s.quote.organizationId, org))))[0] : undefined)
  for (let attempt = 0; attempt < 8; attempt++) {
    // a quote whose id was fixed beforehand (a request's claim, a revision) may already have been written by an earlier or simultaneous call: that one is the answer
    const already = await byId()
    if (already) return already
    const [max] = await ctx.db.select({ number: s.quote.number }).from(s.quote).where(and(eq(s.quote.organizationId, org), like(s.quote.number, `Q-${year}-%`))).orderBy(desc(sql`length(${s.quote.number})`), desc(s.quote.number)).limit(1)
    const [row] = await ctx.db.insert(s.quote).values({ ...values, organizationId: org, number: nextQuoteNumber(year, max?.number) }).onConflictDoNothing().returning()
    if (row) return row
  }
  const last = await byId()
  if (last) return last
  throw new ApiError("conflict", "Another quote was being made at the same moment. Try again.")
}
