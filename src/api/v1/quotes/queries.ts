import "server-only"
import { and, desc, eq, like, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import { readAppUrl } from "@/lib/env"
import { quoteUrl } from "@/lib/messaging/tokens"
import { nextQuoteNumber, quoteStateOf } from "@/lib/quotes/rules"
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

/** A quote as the API shows it. The link is a bearer link: only a key or person that may write gets it, and only once the quote was sent. */
export function quoteOut(ctx: Ctx, r: QuoteRow): QuoteOutType {
  const link = canSeeContact(ctx) && r.sentOn ? quoteLinkOf(r) : undefined
  return {
    id: r.id, number: r.number, state: quoteStateOf(r), customerId: r.customerId, propertyId: r.propertyId, requestId: r.requestId, jobId: r.jobId, createdBy: r.createdBy,
    serviceName: r.serviceName, words: r.words, lines: r.lines.map((l) => ({ name: l.name, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, taxable: l.taxable, serviceKey: l.serviceKey ?? null })),
    amount: r.amount, tax: r.tax, total: r.total, createdOn: r.createdOn, sentOn: r.sentOn, sentVia: r.sentVia, decidedOn: r.decidedOn, outcome: r.outcome, decidedBy: r.decidedBy,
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
