"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { invoicesCancel, invoicesChargeCard, invoicesRemind, invoicesResend } from "@/api/v1/invoices/handlers"
import { invoicesRows } from "@/api/v1/invoices/rows"
import { paymentsRecord } from "@/api/v1/payments/handlers"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { REMINDED_TODAY } from "@/app/(admin)/admin/_screens/invoices/invoices-model"
import { DECLINED } from "@/api/v1/payments/charge"
import { act, failure, type ActionOutcome } from "./act"

// The server actions of the Invoices list and the invoice page. Each runs the handler the HTTPS route runs, as the signed-in person (see act.ts).
// A reminder goes once a day: a second press the same day is refused here in words, because the handler answers the invoice either way.

/** `invoices.remind`, refused when a reminder already went today. */
export const remindInvoice = async (invoiceId: string, number: string): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const row = (await callApi(ctx, invoicesRows, { search: number, limit: 5 })).data.find((r) => r.id === invoiceId)
    if (row?.remindedToday) throw new ApiError("conflict", REMINDED_TODAY)
    await callApi(ctx, invoicesRemind, { id: invoiceId })
    return undefined
  })

/** Money handed over for the invoice's job: a payment row that settles the open invoice when it covers what is unpaid. */
export const recordInvoicePayment = async (jobId: string, input: { method: "check" | "venmo" | "cash"; amount: number; reference?: string }): Promise<ActionOutcome> =>
  act(async (ctx) => {
    await callApi(ctx, paymentsRecord, { jobId, ...input })
    return undefined
  })

/** The card on file pays the open invoice (`invoices.chargeCard`): the payment settles it as a check would. A declined card says the visit panel's words and nothing is written. */
export const chargeInvoiceCard = async (invoiceId: string): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const out = await callApi(ctx, invoicesChargeCard, { id: invoiceId })
    if (out.outcome === "declined") throw new ApiError("conflict", DECLINED)
    return undefined
  }, "tech")

/** `invoices.resend`: the same invoice and pay link again, refused in words the second time in a day. */
export const resendInvoice = async (invoiceId: string): Promise<ActionOutcome> =>
  act(async (ctx) => {
    await callApi(ctx, invoicesResend, { id: invoiceId })
    return undefined
  })

/** `invoices.cancel` (an admin's): the invoice stays on record as Canceled and its pay link closes. */
export const cancelInvoice = async (invoiceId: string): Promise<ActionOutcome> =>
  act(async (ctx) => {
    await callApi(ctx, invoicesCancel, { id: invoiceId })
    return undefined
  })

/** How many invoices are past due: the count beside Invoices in the rail. A failed read shows no count rather than stopping the page. */
export const pastDueInvoices = async (): Promise<ActionOutcome<number>> => {
  await requireAdmin("tech")
  try {
    return { ok: true, data: (await callApi(await ctxFromSession(), invoicesRows, { limit: 1 })).totals.pastDue.count }
  } catch (error) {
    return failure(error)
  }
}
