import "server-only"
import { and, asc, eq, isNull, lt } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { reportForInvoice } from "@/lib/checklist/server/report"
import { reportPhotoUrl } from "@/lib/messaging/tokens"
import { invoiceOpen, invoiceStatus } from "@/lib/money/invoice"
import { readAppUrl } from "@/lib/env"
import { cardWords } from "@/lib/messaging/data"
import { getStripe } from "@/lib/stripe/client"
import { chargeInvoiceOnFile } from "@/lib/stripe/invoice-card-on-file"
import { CONTACT_NOBODY_REASON } from "@/lib/contact-nobody"
import { whoOf } from "@/lib/events/record"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { selfCustomerId } from "../portal/self"
import { assertOwnsCustomer, Id, idInput, today } from "../shared"
import { cancelOpenBill } from "./cancel"
import { invoiceOut, loadInvoice } from "./queries"
import { InvoiceCardOut, InvoiceOut, PayViewOut } from "./schemas"
import { remindBill, resendBill, sendBill } from "./send"
import { assertSees, inScope } from "../visible"

export const invoicesSend = defineHandler({
  name: "invoices.send",
  tech: { refs: (i) => [["job", i.jobId]] },
  method: "POST",
  path: "/invoices",
  scope: "collect",
  status: 201,
  summary:
    "Send an invoice for a job that is done and still owes money. The job's lines are frozen as they are now, the tax comes from the billing settings, the invoice is due the settings' number of days after today, and one message with the pay link goes to the customer (a text when they have a mobile, an email otherwise). A job with an invoice already open refuses a second one.",
  input: z.object({ jobId: Id, includeReport: z.boolean().optional().describe("\"Include the visit report (the checklist and photos)\": on unless false. The invoice email and the pay page then carry \"What we did\": the done checklist items and the photos shown to the customer.") }),
  output: InvoiceOut,
  async run(ctx, input) {
    assertSees(ctx, "job", input.jobId)
    return invoiceOut(ctx, await sendBill(ctx, { jobId: input.jobId, requireAllDone: true, ...(input.includeReport === false ? { includeReport: false } : {}) }))
  },
})

export const invoicesList = defineHandler({
  name: "invoices.list",
  tech: { refs: (i) => [["job", i.jobId], ["customer", i.customerId]] },
  method: "GET",
  path: "/invoices",
  scope: "read",
  customerSelf: true,
  summary: "List invoices, oldest first, for a job, for a customer, or by status (`overdue` lists every open invoice past its due day). A signed-in customer lists only their own, never a voided one, each with the pay link of an open one.",
  input: z.object({ jobId: Id.optional(), customerId: Id.optional(), status: z.enum(["sent", "paid", "overdue", "cancelled"]).optional() }),
  output: z.object({ data: z.array(InvoiceOut) }),
  async run(ctx, input) {
    // A customer's call is always about themselves: whatever customerId they send, the rows are their own and a voided invoice is not one they hold.
    const own = selfCustomerId(ctx)
    if (own && input.customerId && input.customerId !== own) throw new ApiError("forbidden", "That record belongs to another customer")
    const customerId = own ?? input.customerId
    if (!input.jobId && !customerId && !input.status) throw new ApiError("invalid", "Give a jobId, a customerId or a status", [{ path: "jobId", message: "A job, a customer or a status is needed" }])
    const day = today(ctx)
    const rows = await ctx.db
      .select()
      .from(s.invoice)
      .where(
        and(
          eq(s.invoice.organizationId, ctx.organizationId),
          input.jobId ? eq(s.invoice.jobId, input.jobId) : undefined,
          customerId ? eq(s.invoice.customerId, customerId) : undefined,
          own ? isNull(s.invoice.cancelledAt) : undefined,
          inScope(ctx, s.invoice.jobId, "job"),
          input.status === "overdue" ? and(isNull(s.invoice.paidOn), isNull(s.invoice.cancelledAt), lt(s.invoice.dueOn, day)) : undefined,
        ),
      )
      .orderBy(asc(s.invoice.sentOn), asc(s.invoice.createdAt), asc(s.invoice.id))
    return { data: rows.filter((r) => !input.status || invoiceStatus(r, day) === input.status).map((r) => invoiceOut(ctx, r)) }
  },
})

export const invoicesGet = defineHandler({
  name: "invoices.get",
  tech: { refs: (i) => [["invoice", i.id]] },
  method: "GET",
  path: "/invoices/{id}",
  scope: "read",
  customerSelf: true,
  summary: "One invoice with its frozen lines, amounts, dates and status. A customer asks only about their own, and never gets a voided one.",
  input: idInput,
  output: InvoiceOut,
  async run(ctx, input) {
    const row = await loadInvoice(ctx, input.id)
    assertOwnsCustomer(ctx, row.customerId)
    if (selfCustomerId(ctx) && row.cancelledAt) throw notFound("Invoice")
    return invoiceOut(ctx, row)
  },
})

export const invoicesPayView = defineHandler({
  name: "invoices.payView",
  tech: { refs: (i) => [["invoice", i.id]] },
  method: "GET",
  path: "/invoices/{id}/pay-view",
  scope: "read",
  checkout: "own-invoice",
  summary: "The invoice as its customer sees it on the pay page: the frozen lines, the amounts, the due day, whether it is open, paid or canceled, the customer's first name and, to the visitor of the link only, the card receipt once paid. The pay page calls it as the visitor of the signed link, who may read only the one invoice that link opens.",
  input: idInput,
  output: PayViewOut,
  async run(ctx, input) {
    const row = await loadInvoice(ctx, input.id)
    const [customer] = await ctx.db.select({ firstName: s.customer.firstName, cardBrand: s.customer.cardBrand, cardLast4: s.customer.cardLast4, stripePaymentMethodId: s.customer.stripePaymentMethodId, stripeCustomerId: s.customer.stripeCustomerId }).from(s.customer).where(and(eq(s.customer.id, row.customerId), eq(s.customer.organizationId, ctx.organizationId)))
    const status = invoiceStatus(row, today(ctx))
    // The card receipt is a link anyone holding it can open, so only the visitor of the signed pay link is given it (an office view of the page reads none).
    // "What we did": each photo at a link bound to this invoice (`reportPhotoUrl`), so the visitor of the pay link loads exactly the photos the report shows
    const report = await reportForInvoice(ctx.db, row, (photoId) => reportPhotoUrl("", { invoiceId: row.id }, photoId))
    const [payment] = row.paymentId && ctx.principal.kind === "public" ? await ctx.db.select({ receiptUrl: s.charge.receiptUrl }).from(s.charge).where(and(eq(s.charge.id, row.paymentId), eq(s.charge.organizationId, ctx.organizationId))) : []
    return {
      id: row.id, number: row.number, firstName: customer?.firstName ?? "", lines: row.lines.map((l) => ({ name: l.name, description: l.description, quantity: l.quantity, unitPrice: l.unitPrice })),
      amount: row.amount, tax: row.tax, total: row.total, dueOn: row.dueOn, paidOn: row.paidOn, status, receiptUrl: payment?.receiptUrl ?? null, receiptId: payment ? row.paymentId : null,
      // The one-tap card: only the visitor of the link, only an open invoice, only a card Stripe can charge (a last 4 alone, an import, never reaches Stripe).
      savedCard: ctx.principal.kind === "public" && (status === "sent" || status === "overdue") && customer?.stripePaymentMethodId && customer.stripeCustomerId ? cardWords(customer) : null,
      ...(report ? { report } : {}),
    }
  },
})

export const invoicesPayWithSavedCard = defineHandler({
  name: "invoices.payWithSavedCard",
  tech: "deny",
  method: "POST",
  path: "/invoices/{id}/pay-with-saved-card",
  scope: "collect",
  checkout: "own-invoice",
  summary:
    "The pay page's one tap, \"Pay $145 with Visa ending 4242\": charges the customer's card on file for exactly the invoice's total, off-session, writes the payment, marks the invoice paid and emails the receipt. Only the visitor of the invoice's signed pay link may call it, for that one invoice (the office charges the card with `invoices.chargeCard`). A double tap, a retry and the Stripe webhook write one payment and one receipt. A declined card writes nothing and answers `declined`; the card form stays. Refused when the invoice is paid, canceled or was paid another way, or the customer has no card on file.",
  input: idInput,
  output: InvoiceCardOut,
  async run(ctx, input) {
    if (ctx.principal.kind !== "public") throw new ApiError("forbidden", "This call is only for the invoice being paid")
    const row = await loadInvoice(ctx, input.id)
    return chargeAnswer(await chargeInvoiceOnFile(ctx.db, getStripe(), { organizationId: ctx.organizationId, invoiceId: row.id, origin: readAppUrl(), now: ctx.now, who: whoOf(ctx) }))
  },
})

export const invoicesChargeCard = defineHandler({
  name: "invoices.chargeCard",
  tech: { refs: (i) => [["invoice", i.id]] },
  method: "POST",
  path: "/invoices/{id}/charge-card",
  scope: "collect",
  summary:
    "Charge the customer's card on file for an open invoice, because a person pressed the button on the invoice's \"How is this paid?\": exactly the invoice's total, off-session. The payment settles the invoice as a check would (paid, its pay link closed, the receipt emailed). A declined card writes nothing and answers `declined`. Refused when the invoice is paid, canceled or was paid another way, or the customer has no card on file.",
  input: idInput,
  output: InvoiceCardOut,
  async run(ctx, input) {
    const row = await loadInvoice(ctx, input.id)
    return chargeAnswer(await chargeInvoiceOnFile(ctx.db, getStripe(), { organizationId: ctx.organizationId, invoiceId: row.id, origin: readAppUrl(), now: ctx.now, who: whoOf(ctx) }))
  },
})

/** A card-on-file charge's outcome as the API answers it: paid or declined, and a refusal in its own words. */
function chargeAnswer(out: Awaited<ReturnType<typeof chargeInvoiceOnFile>>) {
  if (out.ok) return { outcome: "paid" as const, paymentId: out.paymentId }
  if (out.reason === "declined") return { outcome: "declined" as const, paymentId: null }
  if (out.reason === "blocked") throw new ApiError("conflict", CONTACT_NOBODY_REASON)
  throw new ApiError(out.reason === "no-card" ? "unprocessable" : "conflict", out.message)
}

export const invoicesRemind = defineHandler({
  name: "invoices.remind",
  tech: { refs: (i) => [["invoice", i.id]] },
  method: "POST",
  path: "/invoices/{id}/remind",
  scope: "write",
  summary: "Send the customer a reminder of an open invoice with the pay link. Two presses in one day send one message. A paid or canceled invoice is refused.",
  input: idInput,
  output: InvoiceOut,
  async run(ctx, input) {
    return invoiceOut(ctx, await remindBill(ctx, input.id))
  },
})

export const invoicesResend = defineHandler({
  name: "invoices.resend",
  tech: { refs: (i) => [["invoice", i.id]] },
  method: "POST",
  path: "/invoices/{id}/resend",
  scope: "write",
  summary: "Send the same invoice to the customer again, with the same pay link: no new invoice, number or due day. Once a day per invoice (a second press the same day is refused and sends nothing). A paid or canceled invoice is refused.",
  input: idInput,
  output: InvoiceOut,
  async run(ctx, input) {
    return invoiceOut(ctx, await resendBill(ctx, input.id))
  },
})

export const invoicesCancel = defineHandler({
  name: "invoices.cancel",
  tech: { refs: (i) => [["invoice", i.id]] },
  method: "POST",
  path: "/invoices/{id}/cancel",
  scope: "admin",
  summary: "Cancel an invoice that has not been paid. The invoice stays on record, marked voided, its card form on Stripe is closed, and the job may be invoiced again. A paid invoice is refused: refund the payment instead.",
  input: idInput,
  output: InvoiceOut,
  async run(ctx, input) {
    const row = await loadInvoice(ctx, input.id)
    if (row.cancelledAt) return invoiceOut(ctx, row)
    if (!invoiceOpen(row)) throw new ApiError("conflict", "This invoice is already paid. Refund the payment instead.")
    const updated = await cancelOpenBill(ctx, row)
    if (!updated) throw new ApiError("conflict", "This invoice was paid a moment ago. Refund the payment instead.")
    return invoiceOut(ctx, updated)
  },
})

export { invoicesRows } from "./rows"
