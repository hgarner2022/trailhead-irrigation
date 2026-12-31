import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import type { Ctx } from "@/api/core/context"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { customersGet } from "@/api/v1/customers/handlers"
import { eventsList } from "@/api/v1/events/handlers"
import { invoicesGet } from "@/api/v1/invoices/handlers"
import { invoicesRows } from "@/api/v1/invoices/rows"
import { messagesList } from "@/api/v1/messages/handlers"
import { paymentsList } from "@/api/v1/payments/handlers"
import { today } from "@/api/v1/shared"
import { invoiceMessages, isOut, linesOf, paidLabel, paymentRowsOf, settledOf, type InvoicePageData, type InvoiceRow, type InvoiceTotals } from "@/app/(admin)/admin/_screens/invoices/invoices-model"
import { fullName, money, shortDate } from "@/lib/admin/format"
import { STAGE_WORDS } from "@/lib/jobs/stage"
import { timelineOf } from "@/lib/events/timeline"
import { formatPhone } from "@/lib/format/contact"
import { reachChannel } from "@/lib/customers/reach"
import { invoiceListStatus } from "@/lib/money/words"
import type { PillStatus } from "@/components/blocks/StatusPill"

/** Every invoice row the caller may see, a page at a time (the API pages at 100), with the four tiles' totals. */
export async function loadInvoiceList(ctx: Ctx): Promise<{ rows: InvoiceRow[]; totals: InvoiceTotals }> {
  const rows: InvoiceRow[] = []
  let cursor: string | undefined
  let totals: InvoiceTotals | undefined
  for (let n = 0; n < 30; n++) {
    const out = await callApi(ctx, invoicesRows, { limit: 100, ...(cursor ? { cursor } : {}) })
    rows.push(...out.data)
    totals = out.totals
    if (!out.next_cursor) break
    cursor = out.next_cursor
  }
  return { rows, totals: totals! }
}

const STAGE_PILL: Record<string, PillStatus> = { done: "done", cancelled: "cancelled", open: "job-active", quoted: "waiting", "needs-a-quote": "waiting" }

/** One invoice page's data from the API: the invoice, its customer and job, its payment and refunds, its messages and its story. Null when the invoice is not there or not the caller's. */
export async function loadInvoicePage(ctx: Ctx, id: string, who: { tech: boolean }): Promise<InvoicePageData | null> {
  let inv
  try {
    inv = await callApi(ctx, invoicesGet, { id })
  } catch (error) {
    if (error instanceof ApiError && (error.code === "not_found" || error.code === "forbidden")) return null
    throw error
  }
  const [customer, payments, messages, events, row] = await Promise.all([
    callApi(ctx, customersGet, { id: inv.customerId }),
    callApi(ctx, paymentsList, { jobId: inv.jobId }),
    callApi(ctx, messagesList, { customerId: inv.customerId, limit: 100 }).catch(() => ({ data: [] })),
    callApi(ctx, eventsList, { about: "invoice", aboutId: inv.id, limit: 100 }).catch(() => ({ data: [] })),
    callApi(ctx, invoicesRows, { search: inv.number, limit: 5 }).then((r) => r.data.find((x) => x.id === inv.id)).catch(() => undefined),
  ])
  const day = today(ctx)
  const settled = settledOf(inv, payments.data)
  const status = invoiceListStatus(inv, day, settled)
  const job = customer.jobs.find((j) => j.id === inv.jobId)
  // the job's own home, for a customer with more than one
  const property = customer.properties.find((p) => p.id === job?.propertyId) ?? customer.properties[0]
  const first = customer.firstName
  const phone = customer.phone ? formatPhone(customer.phone) : ""
  const email = customer.email ?? ""
  // what is still to pay: the list row's own figure (a part payment since the invoice was sent comes off), so the page, the list and Collect payment agree
  const balance = isOut(status) ? (row?.balance ?? inv.total) : 0
  const { lines, totals } = linesOf(inv, status, settled, balance)
  const paid = inv.paymentId ? payments.data.find((p) => p.id === inv.paymentId) : undefined
  const refund = inv.paymentId ? payments.data.find((p) => p.refundsPaymentId === inv.paymentId && p.status === "succeeded") : undefined
  const card = customer.card?.last4 ? { brand: customer.card.brand, last4: customer.card.last4 } : undefined
  return {
    id: inv.id,
    number: inv.number,
    status,
    jobName: inv.lines[0]?.name ?? "",
    customer: { id: customer.id, name: fullName(first, customer.lastName), first, phone, email, street: property?.address ?? "", town: property?.town ? `${property.town}, CO` : "", channel: reachChannel(customer), ...(customer.doNotService ? { doNotService: customer.doNotService.reason ? { reason: customer.doNotService.reason } : {} } : {}) },
    job: { id: inv.jobId, name: inv.lines[0]?.name ?? "Job", statusLabel: job ? STAGE_WORDS[job.status] : "", pill: job ? (STAGE_PILL[job.status] ?? "job-active") : "job-active", total: money(job?.total ?? inv.total) },
    amount: money(inv.total),
    unpaid: money(balance),
    balance,
    sent: shortDate(inv.sentOn),
    due: shortDate(inv.dueOn),
    ...(status === "paid" && paid ? { paidOn: { label: paidLabel(paid), paymentId: paid.id } } : {}),
    ...(status === "refunded" && refund ? { refundedOn: { label: `${shortDate(refund.paidOn ?? refund.createdAt)}, to the ${paid?.method === "card_now" || paid?.method === "card_on_file" ? "card" : "customer"}`, paymentId: refund.id } } : {}),
    lines,
    totals,
    payments: paymentRowsOf(inv, payments.data, { first, card: customer.card }),
    messages: invoiceMessages(messages.data, inv, (job?.visits ?? []).map((v) => v.id)),
    notes: timelineOf(events.data, [], await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })),
    remindedToday: row?.remindedToday ?? false,
    ...(inv.payUrl ? { payUrl: inv.payUrl } : {}),
    ...(card ? { card } : {}),
    canRemind: !who.tech && isOut(status),
    canCancel: !who.tech && isOut(status),
    canCollect: isOut(status),
  }
}
