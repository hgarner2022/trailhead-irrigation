import "server-only"
import { customerStreet } from "@/lib/admin/address-needed"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import { reportForPayment } from "@/lib/checklist/server/report"
import { linesOfVisit } from "@/lib/jobs/lines"
import { fullName } from "@/lib/admin/format"
import { loadCompany } from "@/lib/settings/server/company"
import { defineHandler } from "../../core/handler"
import { ApiError, notFound } from "../../core/errors"
import { assertOwnsCustomer, canSeeContact, idInput } from "../shared"
import { selfCustomerId } from "./self"
import { canSeeRow } from "../visible"
import { ReceiptOut } from "./schemas"
import { depositName } from "../quotes/deposit"

export const paymentsReceipt = defineHandler({
  name: "payments.receipt",
  tech: { refs: (i) => [["payment", i.id]] },
  method: "GET",
  path: "/payments/{id}/receipt",
  scope: "read",
  customerSelf: true,
  summary: "A printable receipt built from one payment row: who paid, for what, how and when, and \"What we did\" (the visit's done checklist items and the photos shown to the customer) unless the invoice it paid was sent without it. It is the receipt for a check, Venmo or cash payment, which has no card receipt; a card payment also carries its Stripe receipt link. A customer asks only about their own payment; a refund has no receipt.",
  input: idInput,
  output: ReceiptOut,
  async run(ctx, input) {
    const [pay] = await ctx.db.select().from(s.charge).where(and(eq(s.charge.id, input.id), eq(s.charge.organizationId, ctx.organizationId)))
    if (!pay || pay.status !== "succeeded" || pay.amount <= 0 || pay.refundsPaymentId || !pay.customerId || !canSeeRow(ctx, pay)) throw notFound("Receipt")
    assertOwnsCustomer(ctx, pay.customerId)
    // A receipt carries check numbers and card receipt links: the customer it belongs to and callers who may write, never a read-only key or a tech.
    if (!selfCustomerId(ctx) && !canSeeContact(ctx)) throw new ApiError("forbidden", "This receipt is for its customer and for people who may write")
    const [org] = await ctx.db.select({ name: s.organization.name }).from(s.organization).where(eq(s.organization.id, ctx.organizationId))
    const [customer] = await ctx.db.select({ firstName: s.customer.firstName, lastName: s.customer.lastName }).from(s.customer).where(eq(s.customer.id, pay.customerId))
    const [job] = pay.jobId ? await ctx.db.select().from(s.job).where(eq(s.job.id, pay.jobId)) : []
    const [property] = job ? await ctx.db.select({ address: s.property.address }).from(s.property).where(eq(s.property.id, job.propertyId)) : []
    const all = job ? await ctx.db.select().from(s.lineItem).where(and(eq(s.lineItem.jobId, job.id), eq(s.lineItem.organizationId, ctx.organizationId))).orderBy(s.lineItem.createdAt, s.lineItem.id) : []
    const live = all.filter((l) => !l.cancelledAt)
    // A payment for one visit is a receipt for that visit's lines; a payment on the job as a whole covers the job's.
    let lines: { name: string; quantity: number; unitPrice: number }[] = pay.visitId ? linesOfVisit(live, pay.visitId) : live
    // The page says what the receipt email says: a quote's deposit is its one line, and the payment that settled an invoice shows the invoice's own lines, credit and tax included.
    const [deposit] = await ctx.db.select({ number: s.quote.number }).from(s.quote).where(and(eq(s.quote.depositPaymentId, pay.id), eq(s.quote.organizationId, ctx.organizationId)))
    const [settled] = await ctx.db.select({ lines: s.invoice.lines, tax: s.invoice.tax }).from(s.invoice).where(and(eq(s.invoice.paymentId, pay.id), eq(s.invoice.organizationId, ctx.organizationId)))
    if (deposit) lines = [{ name: depositName(deposit.number), quantity: 1, unitPrice: pay.amount }]
    else if (settled) lines = [...settled.lines, ...(settled.tax > 0 ? [{ name: "Tax", quantity: 1, unitPrice: settled.tax }] : [])]
    // "What we did": the photos at our own serving route, read with the signed-in caller's own photo rights (the customer: `customerSees`, the same rule the report is built on)
    const report = await reportForPayment(ctx.db, ctx.organizationId, pay.id, (photoId) => `/api/photos/${photoId}`)
    return {
      id: pay.id,
      business: { name: org?.name ?? "Trailhead Lawn & Irrigation LLC", phone: (await loadCompany(ctx.db, ctx.organizationId)).phoneDisplay },
      customerName: fullName(customer?.firstName ?? "", customer?.lastName),
      address: customerStreet(property?.address) || null,
      jobName: job ? (job.season !== null ? `Season Pass ${job.season}` : (live[0]?.name ?? null)) : null,
      lines: lines.map((l) => ({ name: l.name, quantity: l.quantity, unitPrice: l.unitPrice })),
      amount: pay.amount,
      method: pay.method,
      reference: pay.reference,
      paidOn: pay.paidOn,
      receiptUrl: pay.receiptUrl,
      ...(report ? { report } : {}),
    }
  },
})
