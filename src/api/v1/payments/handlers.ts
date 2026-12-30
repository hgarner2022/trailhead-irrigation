import "server-only"
import { and, asc, eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { visitName } from "@/lib/events/names"
import { whoOf } from "@/lib/events/record"
import { loadJobKind } from "@/lib/jobs/kind-load"
import { readAppUrl } from "@/lib/env"
import { baseData, brandWords, jobAddress, receiptNumber } from "@/lib/messaging/data"
import { queueMessage } from "@/lib/messaging/queue"
import { recordPaymentRow } from "@/lib/money/record"
import { kindName } from "@/lib/pass/server/messages"
import { paidTotal } from "@/lib/money/words"
import { getStripe, toCents } from "@/lib/stripe/client"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { Day, Id } from "../shared"
import { emitEvent } from "../webhooks/deliver"
import { recordOfficePayment } from "./record"
import { paymentOut } from "./queries"
import { PaymentOut } from "./schemas"
import { assertSees, canSeeRow, rowInScope } from "../visible"

export const paymentsList = defineHandler({
  name: "payments.list",
  tech: { refs: (i) => [["job", i.jobId], ["customer", i.customerId]] },
  method: "GET",
  path: "/payments",
  scope: "read",
  summary: "List payment rows, oldest first, for a job or for a customer. A refund is a row with a negative amount and the id of the payment it reverses.",
  input: z.object({ jobId: Id.optional(), customerId: Id.optional() }),
  output: z.object({ data: z.array(PaymentOut) }),
  async run(ctx, input) {
    if (!input.jobId && !input.customerId) throw new ApiError("invalid", "Give a jobId or a customerId", [{ path: "jobId", message: "A job or a customer is needed" }])
    const rows = await ctx.db
      .select()
      .from(s.charge)
      .where(and(eq(s.charge.organizationId, ctx.organizationId), input.jobId ? eq(s.charge.jobId, input.jobId) : undefined, input.customerId ? eq(s.charge.customerId, input.customerId) : undefined, rowInScope(ctx, s.charge.visitId, s.charge.jobId)))
      .orderBy(asc(s.charge.createdAt), asc(s.charge.id))
    return { data: rows.map((r) => paymentOut(ctx, r)) }
  },
})

export const paymentsRecord = defineHandler({
  name: "payments.record",
  tech: { refs: (i) => [["job", i.jobId], ["visit", i.visitId]] },
  method: "POST",
  path: "/payments",
  scope: "collect",
  status: 201,
  summary: "Record money the office was handed (check, Venmo or cash) on a job, with the visit it covers when there is one. A visit with no price yet takes the amount as its price. The receipt, which says how it was paid, is queued.",
  input: z.object({
    jobId: Id,
    visitId: Id.optional(),
    amount: z.number().int().min(1).max(100000).describe("Whole dollars received."),
    method: z.enum(["check", "venmo", "cash"]),
    reference: z.string().trim().max(80).optional().describe("A check number or a Venmo handle."),
    paidOn: Day.optional().describe("The day the money arrived; today when left out."),
  }),
  output: PaymentOut,
  async run(ctx, input) {
    // a tech records money only on a job of their own visits, and only for their own visit when one is named
    assertSees(ctx, "job", input.jobId)
    if (input.visitId) assertSees(ctx, "visit", input.visitId)
    return paymentOut(ctx, await recordOfficePayment(ctx, input))
  },
})

export const paymentsRefund = defineHandler({
  name: "payments.refund",
  tech: { refs: (i) => [["payment", i.paymentId]] },
  method: "POST",
  path: "/payments/refund",
  scope: "admin",
  summary: "Refund a succeeded payment, all of what is left or an amount. A card payment is refunded through Stripe; a check, Venmo or cash payment is a record only. Both write a negative payment row that names the payment it reverses.",
  input: z.object({ paymentId: Id, amount: z.number().int().min(1).max(100000).optional().describe("Whole dollars; the whole of what is left when left out."), reason: z.string().trim().max(200).optional() }),
  output: PaymentOut,
  async run(ctx, input) {
    const [payment] = await ctx.db.select().from(s.charge).where(and(eq(s.charge.id, input.paymentId), eq(s.charge.organizationId, ctx.organizationId)))
    // a tech refunds only a payment on their own visit or job
    if (!payment || !canSeeRow(ctx, payment)) throw notFound("Payment")
    if (payment.status !== "succeeded" || payment.amount <= 0 || payment.refundsPaymentId) throw new ApiError("unprocessable", "Only a payment that went through can be refunded")
    if (!payment.jobId || !payment.customerId) throw new ApiError("unprocessable", "This payment has no job to refund it on")
    const earlier = await ctx.db.select().from(s.charge).where(and(eq(s.charge.refundsPaymentId, payment.id), eq(s.charge.organizationId, ctx.organizationId)))
    const left = payment.amount + paidTotal(earlier)
    const amount = input.amount ?? left
    if (left <= 0) throw new ApiError("conflict", "This payment was already refunded")
    if (amount > left) throw new ApiError("unprocessable", `Only $${left} is left to refund`, [{ path: "amount", message: `At most $${left}` }])
    let reference = input.reason ?? null
    const byCard = payment.method === "card_on_file" || payment.method === "card_now"
    // the card the money went back to, for the refund receipt: Stripe's own charge (the customer's card on file may have changed since)
    let card: string | null = null
    if (byCard) {
      if (!payment.stripePaymentIntentId) throw new ApiError("unprocessable", "This card payment has no Stripe payment to refund")
      const refund = await getStripe().refunds.create({ payment_intent: payment.stripePaymentIntentId, amount: toCents(amount), metadata: { paymentId: payment.id }, expand: ["charge"] }, { idempotencyKey: `refund-${payment.id}-${earlier.length}-${amount}` })
      reference = refund.id
      const paidWith = typeof refund.charge === "object" && refund.charge ? refund.charge.payment_method_details?.card : undefined
      card = paidWith?.last4 ? brandWords(paidWith.brand, paidWith.last4) : null
    }
    const row = await recordPaymentRow(ctx.db, {
      organizationId: ctx.organizationId, jobId: payment.jobId, visitId: payment.visitId, customerId: payment.customerId,
      amount: -amount, method: payment.method, reference, status: "succeeded", refundsPaymentId: payment.id, // by hand, two at the same moment are one, whatever their amounts; a card refund is bounded by Stripe and every one Stripe made is written
      once: byCard ? `refund:${payment.id}:${earlier.length}:${amount}` : `refund:${payment.id}:${earlier.length}`, now: ctx.now,
    })
    if (!row) throw new ApiError("conflict", "That refund was already recorded")
    const [owner] = payment.visitId ? await ctx.db.select({ kind: s.visit.kind }).from(s.visit).where(and(eq(s.visit.id, payment.visitId), eq(s.visit.organizationId, ctx.organizationId))) : []
    await emitEvent(ctx.db, ctx.organizationId, "payment.refunded", { paymentId: payment.id, refundId: row.id, jobId: payment.jobId, amount, method: payment.method, ...(input.reason ? { reason: input.reason } : {}) }, {
      about: "payment", aboutId: row.id, customerId: payment.customerId, jobId: payment.jobId, visitId: payment.visitId, who: whoOf(ctx), at: ctx.now,
      detail: { amount, method: payment.method, refunds: payment.id, ...(input.reason ? { reason: input.reason } : {}), ...(owner ? { name: visitName(owner.kind) } : {}) },
    })
    // The refund receipt (inventory row 15), by email, once per refund row, for every refund (the owner, Dec 17 2026): a card refund names the card the money went back to
    // ("We refunded $145 to your Visa ending 4242"); a check, Venmo or cash refund is the same receipt with the card phrase left out and nothing added. queueMessage keeps the consent gate and practice mode.
    {
      const [customer] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.id, payment.customerId), eq(s.customer.organizationId, ctx.organizationId)))
      const [job] = await ctx.db.select().from(s.job).where(and(eq(s.job.id, payment.jobId), eq(s.job.organizationId, ctx.organizationId)))
      if (customer && job) {
        // named as the receipt was: the visit, else a Season Pass's season, else the job's work
        const serviceName = owner ? kindName(owner.kind) : job.season !== null ? "season of visits" : kindName(await loadJobKind(ctx.db, ctx.organizationId, job))
        await queueMessage(ctx.db, {
          organizationId: ctx.organizationId, customerId: customer.id, visitId: payment.visitId, kind: "refund", key: `refund-${row.id}`,
          data: { ...baseData(readAppUrl(), customer), amount, serviceName, address: await jobAddress(ctx.db, job.id), card: byCard ? (card ?? "card") : null, refundedOn: row.paidOn, number: receiptNumber(row.id) },
        })
      }
    }
    return paymentOut(ctx, row)
  },
})
