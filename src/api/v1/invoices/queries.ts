import "server-only"
import { and, eq, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { readAppUrl } from "@/lib/env"
import { payUrl } from "@/lib/messaging/tokens"
import { invoiceStatus } from "@/lib/money/invoice"
import type { Ctx } from "../../core/context"
import { notFound } from "../../core/errors"
import { canSeeContact, today } from "../shared"
import type { InvoiceOutType } from "./schemas"
import { canSee } from "../visible"

export type InvoiceRow = typeof s.invoice.$inferSelect

/** The customer's pay link for an invoice, or undefined where the site address is not configured. */
export function payLinkOf(invoiceId: string): string | undefined {
  try {
    return payUrl(readAppUrl(), invoiceId)
  } catch {
    return undefined
  }
}

/** An invoice as the API shows it. The pay link is a bearer link, so it goes only to a key or person that may write (a tech's read never carries it) and to the customer the invoice is for. */
export function invoiceOut(ctx: Ctx, r: InvoiceRow): InvoiceOutType {
  const p = ctx.principal
  const theirs = p.kind === "person" && p.type === "customer" && p.customerId === r.customerId
  const link = canSeeContact(ctx) || theirs ? payLinkOf(r.id) : undefined
  return {
    id: r.id, jobId: r.jobId, customerId: r.customerId, number: r.number, lines: r.lines, amount: r.amount, tax: r.tax, total: r.total,
    sentOn: r.sentOn, dueOn: r.dueOn, paidOn: r.paidOn, paymentId: r.paymentId, cancelledAt: r.cancelledAt ? r.cancelledAt.toISOString() : null,
    status: invoiceStatus(r, today(ctx)), ...(link ? { payUrl: link } : {}), createdAt: r.createdAt.toISOString(),
  }
}

/** One of the organization's invoices; another organization's is not found. */
export async function loadInvoice(ctx: Ctx, id: string): Promise<InvoiceRow> {
  const [row] = await ctx.db.select().from(s.invoice).where(and(eq(s.invoice.id, id), eq(s.invoice.organizationId, ctx.organizationId)))
  // a tech reads only the invoices of jobs of their own visits; another answers not found, like a missing one
  if (!row || !canSee(ctx, "job", row.jobId)) throw notFound("Invoice")
  return row
}

/** The job's open invoice (not paid, not canceled), if it has one. */
export async function openInvoiceOf(db: Database, organizationId: string, jobId: string): Promise<InvoiceRow | undefined> {
  const [row] = await db
    .select()
    .from(s.invoice)
    .where(and(eq(s.invoice.organizationId, organizationId), eq(s.invoice.jobId, jobId), isNull(s.invoice.paidOn), isNull(s.invoice.cancelledAt)))
  return row
}
