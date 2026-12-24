// The money words, read from the payment rows: pure, no database. A job is Paid when its succeeded payments equal its
// total and Unpaid with the number otherwise; a refund is a negative row. The screens (task 4.2) read these, never a flag.
import { jobTotal, type PricedLine } from "@/lib/jobs/lines"
import type { TaxRule } from "@/lib/jobs/tax"

export { jobTotal }
export { jobSubtotal, jobTax, visitTax, type TaxRule } from "@/lib/jobs/tax"

/** The words for how a payment came, as the pill's suffix and the receipt say them. */
export const METHOD_WORDS: Record<string, string> = { card_on_file: "card", card_now: "card", check: "check", venmo: "Venmo", cash: "cash", bill: "invoice" }

const REFUNDED = "Refunded"

/** An invoice that still asks for its money: neither paid nor canceled. */
const invoiceIsOpen = (invoice: MoneyInvoice | undefined): boolean => Boolean(invoice && !invoice.paidOn && !invoice.cancelledAt)

/** The payment-row facts the words are read from. `amount` is whole dollars, negative for a refund. */
export interface MoneyPayment {
  id: string
  visitId?: string | null
  amount: number
  method: string
  status: string
  refundsPaymentId?: string | null
}

/** What has arrived: the succeeded rows added up, refunds counting against. */
export function paidTotal(payments: readonly Pick<MoneyPayment, "amount" | "status">[]): number {
  return payments.filter((p) => p.status === "succeeded").reduce((sum, p) => sum + p.amount, 0)
}

/**
 * The word a job reads after a refund (Hannah, Nov 19 2026: after a refund a job must read Refunded, never Unpaid): "Refunded" when its payments
 * net to zero after a refund row, "Paid, $50 refunded" when some of it came back and some stays paid, null when nothing was refunded.
 */
export function refundWord(payments: readonly Pick<MoneyPayment, "amount" | "status">[]): string | null {
  const ok = payments.filter((p) => p.status === "succeeded")
  const refunded = -ok.filter((p) => p.amount < 0).reduce((n, p) => n + p.amount, 0)
  if (refunded <= 0) return null
  return paidTotal(ok) <= 0 ? REFUNDED : `Paid, $${refunded} refunded`
}

/**
 * Whether the money all came back and nobody has asked for it again: the ONE rule behind the word Refunded (Dec 23 2026), read by a visit's
 * word (`visitMoney`), a job's (`jobMoney`, `jobUnpaid`), Home and the customer's rows, so no surface says Unpaid where another says Refunded.
 * An open `invoice`, or a newer payment that has not gone through, asks for the money again and wins. A part refund is not this.
 */
export function refundedInFull(payments: readonly Pick<MoneyPayment, "amount" | "status">[], invoice?: MoneyInvoice): boolean {
  if (refundWord(payments) !== REFUNDED || invoiceIsOpen(invoice)) return false
  return payments[payments.length - 1]?.status === "succeeded"
}

/**
 * Whether a visit's money is settled: its rows net above zero and, for a priced visit, at least the price. A visit nothing has
 * priced yet is paid by any positive payment (the payment is its price). The one rule every screen and the API read.
 */
export function isPaid(payments: readonly Pick<MoneyPayment, "amount" | "status">[], price?: number | null): boolean {
  const net = paidTotal(payments)
  return net > 0 && net >= (price ?? 0)
}

/** A visit as the allocator needs it: whether it is done, what it costs (its live lines) and the day it was done, for the oldest-first order. */
export interface AllocVisit {
  id: string
  done: boolean
  cancelled?: boolean
  /** whole dollars */
  price: number
  doneOn?: string | null
}

/**
 * Where a job's payments on the job as a whole (`visitId` null: an invoice paid on the pay page is one) go among its visits, the one
 * rule every visit-level word reads. Each such payment's net (refunds that name it, or the newest unlinked refund, taken off) covers
 * the job's done visits, each up to its price less what its own rows already paid: first the visits the paid invoices name
 * (`preferred`, in order), then the oldest done visit first. A cancelled visit or one not yet done takes nothing. Returns, per
 * visit, the slices of those payments it was credited: copies of the payment with the visit's id and the slice's amount, and an
 * id of `<paymentId>@<visitId>` so a slice is never taken for a row of its own. The slices are for words and visit-level sums
 * only. A payment that all came back is shown, not hidden: the visit gets its slice and a negative slice of the refund (`<refundId>@<visitId>`),
 * which net to nothing, so a visit whose invoice was paid and refunded reads Refunded and not never-paid. The job's money (`jobMoney`, `paidTotal` over the job's rows) counts the original rows, so nothing is counted twice.
 * `payments` are the job's rows oldest first.
 */
export function allocateJobPayments<P extends MoneyPayment>(payments: readonly P[], visits: readonly AllocVisit[], preferred: readonly string[] = []): Map<string, P[]> {
  const out = new Map<string, P[]>()
  const level = payments.filter((p) => p.status === "succeeded" && !p.visitId)
  const left = new Map(level.filter((p) => p.amount > 0 && !p.refundsPaymentId).map((p) => [p.id, p.amount]))
  // what each refund took off each payment, oldest refund first
  const cuts = new Map<string, { refund: P; amount: number }[]>()
  for (const refund of level.filter((p) => p.amount < 0)) {
    let take = -refund.amount
    const targets = refund.refundsPaymentId && left.has(refund.refundsPaymentId) ? [refund.refundsPaymentId] : [...left.keys()].reverse()
    for (const id of targets) {
      const cut = Math.min(left.get(id) ?? 0, take)
      left.set(id, (left.get(id) ?? 0) - cut)
      if (cut > 0) cuts.set(id, [...(cuts.get(id) ?? []), { refund, amount: cut }])
      take -= cut
      if (take <= 0) break
    }
  }
  const need = new Map<string, number>()
  const eligible = visits.filter((v) => v.done && !v.cancelled && v.price > 0)
  for (const v of eligible) need.set(v.id, Math.max(0, v.price - paidTotal(payments.filter((p) => p.visitId === v.id))))
  const named = preferred.map((id) => eligible.find((v) => v.id === id)).filter((v): v is AllocVisit => Boolean(v))
  const order = [...new Set([...named, ...[...eligible].sort((a, b) => (a.doneOn ?? "").localeCompare(b.doneOn ?? "") || a.id.localeCompare(b.id))])]
  const add = (visitId: string, slice: P) => out.set(visitId, [...(out.get(visitId) ?? []), slice])
  for (const p of level) {
    let rest = left.get(p.id) ?? 0
    const back = rest === 0 ? (cuts.get(p.id) ?? []).map((c) => ({ ...c })) : []
    // a payment that all came back covers nothing (the visits' need stays), but the visits it had paid carry it with its refund
    if (back.length) rest = p.amount
    for (const v of order) {
      if (rest <= 0) break
      const give = Math.min(rest, need.get(v.id) ?? 0)
      if (give <= 0) continue
      if (!back.length) need.set(v.id, (need.get(v.id) ?? 0) - give)
      rest -= give
      add(v.id, { ...p, id: `${p.id}@${v.id}`, visitId: v.id, amount: give })
      let returned = back.length ? give : 0
      for (const c of back) {
        const slice = Math.min(c.amount, returned)
        if (slice <= 0) continue
        c.amount -= slice
        returned -= slice
        add(v.id, { ...c.refund, id: `${c.refund.id}@${v.id}`, visitId: v.id, amount: -slice, refundsPaymentId: `${p.id}@${v.id}` })
      }
    }
  }
  return out
}

/** What is still unpaid on a job: its live lines with their sales tax (`rule`) less what arrived, never below zero. */
export function jobOwed(lines: readonly PricedLine[], payments: readonly Pick<MoneyPayment, "amount" | "status">[], rule: TaxRule): number {
  return Math.max(0, jobTotal(lines, rule) - paidTotal(payments))
}

export interface JobMoney {
  paid: number
  total: number
  owed: number
  /** "Paid", "Refunded", "Invoice sent", "$115 unpaid", "2 of 3 paid, $115 unpaid", or "" for a job with no price and no money */
  words: string
  /** the job owes money and an open invoice (sent or overdue, not paid, not canceled) was sent for it; the words read "Invoice sent" */
  billSent: boolean
}

/**
 * The money summary of a job across its visits; a canceled visit is not counted. The job's total includes its sales tax (`rule`).
 * A visit counts as paid by `isPaid`, its own rows against its price (`price`, from its lines with their tax; a part-paid visit
 * is not paid), as every screen reads it. A job that owes
 * money and has an open `invoice` reads "Invoice sent": the customer has the invoice, and an overdue one still reads so (Home
 * carries the overdue row).
 */
export function jobMoney(
  lines: readonly PricedLine[],
  payments: readonly MoneyPayment[],
  visits: readonly { id: string; cancelled?: boolean; price?: number | null; done?: boolean; doneOn?: string | null }[],
  rule: TaxRule,
  invoice?: MoneyInvoice,
  paidBillVisitIds: readonly string[] = [],
  pass?: { doneVisitIds: readonly string[] },
): JobMoney {
  const total = jobTotal(lines, rule)
  const paid = paidTotal(payments)
  const owed = Math.max(0, total - paid)
  if (total === 0 && paid === 0) return { paid, total, owed, words: "", billSent: false }
  if (owed === 0) return { paid, total, owed, words: "Paid", billSent: false }
  if (invoiceIsOpen(invoice)) return { paid, total, owed, words: "Invoice sent", billSent: true }
  const live = visits.filter((v) => !v.cancelled)
  // A visit is paid by its own rows and by its share of the payments made on the job as a whole (`allocateJobPayments`).
  const credit = allocateJobPayments(payments, live.map((v) => ({ id: v.id, done: Boolean(v.done), price: v.price ?? 0, doneOn: v.doneOn })), paidBillVisitIds)
  const rowsOf = (v: { id: string }) => [...payments.filter((p) => p.visitId === v.id), ...(credit.get(v.id) ?? [])]
  const paidVisits = live.filter((v) => isPaid(rowsOf(v), v.price)).length
  // Every payment came back and no complete visit is waiting for its first one: Refunded, never unpaid (Hannah, Nov 19 2026).
  if (refundedInFull(payments) && !live.some((v) => v.done && (v.price ?? 0) > 0 && !isPaid(rowsOf(v), v.price) && !refundedInFull(rowsOf(v)))) return { paid, total, owed, words: REFUNDED, billSent: false }
  // A Season Pass is charged to its card after each visit: until a visit is complete and unpaid nothing is owed yet, so it is not "unpaid".
  if (pass && !live.some((v) => pass.doneVisitIds.includes(v.id) && !isPaid(rowsOf(v), v.price))) {
    return { paid, total, owed, words: `$${owed}, charged after each visit`, billSent: false }
  }
  return { paid, total, owed, words: live.length > 1 && paidVisits > 0 ? `${paidVisits} of ${live.length} paid, $${owed} unpaid` : `$${owed} unpaid`, billSent: false }
}

export type VisitMoneyState = "not-yet" | "paid" | "failed" | "bill-sent" | "owed" | "refunded"

/** An invoice as the visit's words need it: open while it is neither paid nor cancelled. */
export interface MoneyInvoice {
  paidOn?: string | null
  cancelledAt?: Date | string | null
}

/**
 * The money pill of one visit: nothing until it is done, then Paid with how, Failed, Invoice sent, Refunded or Unpaid. Paid takes the whole
 * price (`price`; a part-paid visit is Unpaid) and still shows once the visit is canceled or skipped, since the money is held;
 * a canceled visit with nothing paid says nothing. `invoice` is the open invoice the visit's lines are on, if any.
 */
export function visitMoney(
  visit: { id: string; done: boolean; cancelled?: boolean; cardFailed?: boolean; price?: number | null },
  payments: readonly MoneyPayment[],
  invoice: MoneyInvoice | undefined,
): { state: VisitMoneyState; label: string } {
  const own = payments.filter((p) => p.visitId === visit.id)
  const succeeded = own.filter((p) => p.status === "succeeded")
  if (paidTotal(own) <= 0 && (visit.cancelled || !visit.done)) return { state: "not-yet", label: "" }
  if (isPaid(own, visit.price)) {
    const how = [...succeeded].reverse().find((p) => p.amount > 0)?.method
    const word = how ? METHOD_WORDS[how] : undefined
    return { state: "paid", label: word ? `Paid, ${word}` : "Paid" }
  }
  const last = own[own.length - 1]
  if (last?.status === "failed" || (visit.cardFailed && succeeded.length === 0)) return { state: "failed", label: "Failed" }
  if (invoiceIsOpen(invoice)) return { state: "bill-sent", label: "Invoice sent" }
  if (refundedInFull(own)) return { state: "refunded", label: REFUNDED }
  return { state: "owed", label: "Unpaid" }
}

/** An invoice as the Invoices list reads it: sent, past due, paid, refunded or canceled (`invoiceListStatus` below picks one). */
export type InvoiceListStatus = "sent" | "past-due" | "paid" | "refunded" | "canceled"

/** The words each invoice state is shown as, in the list, its filter and Cmd+K. */
export const INVOICE_LIST_WORDS: Record<InvoiceListStatus, string> = { sent: "Invoice sent", "past-due": "Past due", paid: "Paid", refunded: "Refunded", canceled: "Canceled" }

/**
 * Where an invoice stands: canceled first, then a paid one whose payment was all refunded reads Refunded (a part refund stays Paid),
 * then Paid, Past due once the day after its due day has come, else Invoice sent. `settled` is what the invoice's own payment row
 * and the refund rows that name it add up to; null while the invoice has no payment.
 */
export function invoiceListStatus(invoice: { dueOn: string; paidOn?: string | null; cancelledAt?: Date | string | null }, today: string, settled: number | null): InvoiceListStatus {
  if (invoice.cancelledAt) return "canceled"
  if (invoice.paidOn) return settled !== null && settled <= 0 ? "refunded" : "paid"
  return today > invoice.dueOn ? "past-due" : "sent"
}
