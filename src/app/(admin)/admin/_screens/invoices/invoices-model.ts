import { invoiceHeading, type RecordHeading } from "@/lib/admin/record-title"
import type { z } from "zod"
import type { LineItem, LineTotal } from "@/components/blocks/LineItemList"
import type { PaymentRowData } from "@/components/blocks/billing-model"
import type { PillStatus } from "@/components/blocks/StatusPill"
import { money, moneySigned, shortDate } from "@/lib/admin/format"
import type { Message } from "@/lib/admin/types"
import type { InvoiceRowOut, InvoiceTotalsOut } from "@/api/v1/invoices/schemas"
import { INVOICE_LIST_WORDS, type InvoiceListStatus } from "@/lib/money/words"
import { cardWordsOf } from "@/lib/money/collect"
import type { TimelineLine } from "@/lib/events/timeline"

// The Invoices list and the invoice page on real data: pure helpers over what `invoices.rows`, `invoices.get`, the customer, the payments and the
// events answer. The words are the prototype's (`design/InvoicesPage.tsx`, `design/InvoicePanel.tsx`) and the money words' (`src/lib/money/words.ts`).

export type InvoiceRow = z.infer<typeof InvoiceRowOut>
export type InvoiceTotals = z.infer<typeof InvoiceTotalsOut>

/** The pill of each invoice state, in the words of `INVOICE_LIST_WORDS`. */
export const INVOICE_PILL: Record<InvoiceListStatus, { pill: PillStatus; label: string }> = {
  sent: { pill: "bill-sent", label: INVOICE_LIST_WORDS.sent },
  "past-due": { pill: "overdue", label: INVOICE_LIST_WORDS["past-due"] },
  paid: { pill: "paid", label: INVOICE_LIST_WORDS.paid },
  refunded: { pill: "refunded", label: INVOICE_LIST_WORDS.refunded },
  canceled: { pill: "cancelled", label: INVOICE_LIST_WORDS.canceled },
}
export const INVOICE_STATUSES: readonly InvoiceListStatus[] = ["sent", "past-due", "paid", "refunded", "canceled"]

/** What a second reminder the same day is refused with: the words of the button that waits. */
export const REMINDED_TODAY = "Reminded today"

export const isOut = (status: InvoiceListStatus) => status === "sent" || status === "past-due"
export const plural = (n: number) => `${n} ${n === 1 ? "invoice" : "invoices"}`

/** The line under the page's title: "3 out, $385 unpaid." */
export const listContext = (rows: readonly InvoiceRow[], totals: InvoiceTotals): string => (rows.length ? `${totals.unpaid.count} out, ${money(totals.unpaid.total)} unpaid.` : "No invoices yet.")

/** The first word of a customer's name. */
export const firstOf = (name: string): string => name.trim().split(/\s+/)[0] ?? name

export interface PageInvoice {
  id: string
  number: string
  jobId: string
  customerId: string
  total: number
  tax: number
  amount: number
  sentOn: string
  dueOn: string
  paidOn: string | null
  cancelledAt: string | null
  paymentId: string | null
  payUrl?: string
  lines: { name: string; description: string | null; quantity: number; unitPrice: number }[]
}

export interface PagePayment {
  id: string
  amount: number
  method: "card_on_file" | "card_now" | "check" | "venmo" | "cash" | "bill"
  reference: string | null
  status: string
  paidOn: string | null
  createdAt: string
  receiptUrl: string | null
  refundsPaymentId: string | null
}

/** What the invoice's own payment and the refunds that name it add up to; null while it has no payment (what `invoiceListStatus` reads). */
export function settledOf(invoice: Pick<PageInvoice, "paymentId">, payments: readonly PagePayment[]): number | null {
  if (!invoice.paymentId) return null
  const ok = payments.filter((p) => p.status === "succeeded")
  const own = ok.find((p) => p.id === invoice.paymentId)
  if (!own) return null
  return own.amount + ok.filter((p) => p.refundsPaymentId === own.id).reduce((n, p) => n + p.amount, 0)
}

const receiptHref = (id: string) => `/account/receipts/${encodeURIComponent(id)}`
const METHOD_NAMES = { check: "Check", venmo: "Venmo", cash: "Cash" } as const

/** The payment rows of an invoice page: the payment that settled it and the refunds that name it, in the Payments table's shape. */
export function paymentRowsOf(invoice: Pick<PageInvoice, "paymentId">, payments: readonly PagePayment[], who: { first: string; card?: { brand: string | null; last4: string | null } | null }): PaymentRowData[] {
  if (!invoice.paymentId) return []
  return payments
    .filter((p) => p.status === "succeeded" && (p.id === invoice.paymentId || p.refundsPaymentId === invoice.paymentId))
    .map((p): PaymentRowData => {
      const method: PaymentRowData["method"] = p.method === "check" || p.method === "venmo" || p.method === "cash" ? p.method : "card"
      const label = method === "card" ? (who.card?.last4 ? cardWordsOf({ brand: who.card.brand, last4: who.card.last4 }) : "Card") : `${METHOD_NAMES[method]}${p.reference ? ` ${method === "check" ? "#" : ""}${p.reference}` : ""}`
      const refund = p.amount < 0
      return {
        id: p.id,
        at: p.createdAt,
        method,
        methodLabel: label,
        amount: moneySigned(p.amount),
        by: p.method === "card_now" ? `${who.first}, online` : "Trailhead",
        ...(p.reference ? { reference: p.reference } : {}),
        ...(refund ? { refund: true, refundOf: p.refundsPaymentId ?? undefined } : {}),
        receiptHref: receiptHref(p.id),
        ...(p.receiptUrl ? { stripeHref: p.receiptUrl } : {}),
      }
    })
}

/** The frozen lines in the line list's shape, and the totals under them: Subtotal, Tax, Total, then Paid and Unpaid (or Refunded once the payment was all refunded). */
export function linesOf(invoice: PageInvoice, status: InvoiceListStatus, settled: number | null, balance: number = invoice.total): { lines: LineItem[]; totals: LineTotal[] } {
  const lines = invoice.lines.map((l): LineItem => ({ name: l.name, ...(l.description ? { description: l.description } : {}), amount: moneySigned(l.quantity * l.unitPrice) }))
  const base: LineTotal[] = [["Subtotal", money(invoice.amount)], ["Tax", money(invoice.tax)], ["Total", money(invoice.total), "strong"]]
  if (status === "refunded") return { lines, totals: [...base, ["Paid", "$0"], ["Refunded", money(invoice.total)]] }
  if (status === "paid") return { lines, totals: [...base, ["Paid", money(invoice.total)], ["Unpaid", "$0"]] }
  void settled
  if (status === "canceled") return { lines, totals: [...base, ["Paid", "$0"], ["Unpaid", "$0", undefined]] }
  // an open invoice: what arrived since it was sent (a part payment) is paid, the rest is still to pay
  return { lines, totals: [...base, ["Paid", money(invoice.total - balance)], ["Unpaid", money(balance), "alert"]] }
}

/** The messages that are about this invoice: the invoice text or email, its reminders and the receipt of the payment that settled it. */
export function invoiceMessages(all: readonly { id: string; customerId: string; visitId: string | null; jobId?: string | null; channel: "email" | "sms"; kind: string; subject: string | null; body: string; status: Message["status"]; sentAt: string | null; createdAt: string; deliveryStatus?: string | null; deliveryError?: string | null }[], invoice: Pick<PageInvoice, "jobId">, visitIds: readonly string[]): Message[] {
  return all
    .filter((m) => (m.kind === "invoice" || m.kind === "invoice-reminder" ? m.jobId === invoice.jobId : m.kind === "receipt" && Boolean(m.visitId && visitIds.includes(m.visitId))))
    .map((m): Message => ({
      id: m.id,
      clientId: m.customerId,
      jobId: m.jobId ?? undefined,
      visitId: m.visitId ?? undefined,
      channel: m.channel,
      kind: m.kind as Message["kind"],
      body: m.channel === "email" ? (m.subject ?? m.body) : m.body,
      at: m.sentAt ?? m.createdAt,
      status: m.status,
      ...(m.deliveryStatus ? { deliveryStatus: m.deliveryStatus } : {}),
      ...(m.deliveryError ? { deliveryError: m.deliveryError } : {}),
    }))
}

export interface InvoicePageData {
  id: string
  number: string
  status: InvoiceListStatus
  jobName: string
  customer: { id: string; name: string; first: string; phone: string; email: string; street: string; town: string; channel: "text" | "email"; doNotService?: { reason?: string } }
  job: { id: string; name: string; statusLabel: string; pill: PillStatus; total: string }
  amount: string
  unpaid: string
  balance: number
  sent: string
  due: string
  paidOn?: { label: string; paymentId: string }
  refundedOn?: { label: string; paymentId: string }
  lines: LineItem[]
  totals: LineTotal[]
  payments: PaymentRowData[]
  messages: Message[]
  notes: TimelineLine[]
  remindedToday: boolean
  payUrl?: string
  card?: { brand: string | null; last4: string }
  /** the person may send a reminder / cancel the invoice (a tech may do neither: the API refuses them) */
  canRemind: boolean
  canCancel: boolean
  /** hand over money on an invoice that is out */
  canCollect: boolean
}

/** "Nov 3, card" for a paid invoice, from the payment that settled it. */
export function paidLabel(p: PagePayment | undefined): string {
  if (!p) return ""
  const how = p.method === "check" || p.method === "venmo" || p.method === "cash" ? p.method : "card"
  return `${shortDate(p.paidOn ?? p.createdAt)}, ${how}`
}

/** The invoice page's title, the line under it and the browser tab: the one heading the page and its metadata both read. */
export const invoicePageHeading = (d: Pick<InvoicePageData, "number" | "jobName" | "customer" | "sent">): RecordHeading =>
  invoiceHeading({ number: d.number, service: d.jobName, customer: d.customer.name, detail: `Sent ${d.sent}` })
