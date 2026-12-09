/**
 * The pure derivations behind the live job page (`JobScreen`): which visit leads the header, the summary band's four cells and the Billing card's
 * data, all read from the same `JobFacts` the Jobs grid and the old panel read (nothing is typed by hand). The words are the prototype's
 * (`design/job-fixtures.ts`, `docs/DESIGN.md`) and the money words of `src/lib/money/words.ts`.
 */
import type { BillingData } from "./design/job-fixtures"
import type { PaymentRowData, InvoiceRowData } from "@/components/blocks/BillingTables"
import type { SummaryItem } from "@/components/blocks/SummaryBand"
import type { AdminPayment, Visit } from "@/lib/admin/types"
import { money, moneySigned, shortDate } from "@/lib/admin/format"
import { passService } from "@/lib/admin/record-title"
import { bandItems } from "./design/JobPageParts"
import { nextVisitOf } from "./job-footer-model"
import type { JobFacts } from "./job-panel-model"
import { dayLabel, dayOfVisit, timeWords } from "./visit-panel-model"

/** The visit the page's header acts on: the next one still ahead, else the latest live one (a finished job reads its last visit). */
export function focusVisitOf(visits: readonly Visit[]): Visit | undefined {
  const next = nextVisitOf(visits)
  if (next) return next
  const live = visits.filter((v) => v.status !== "cancelled" && !v.skipped)
  return live[live.length - 1]
}

/** The page's title: its service ("Spring turn-on"), a Season Pass as "Season Pass 2027". */
export function pageService(facts: JobFacts): string {
  return facts.pass ? passService(facts.pass.number) : facts.row.title
}

export function bandOfFacts(facts: JobFacts, focus: Visit | undefined): SummaryItem[] {
  const { row } = facts
  const day = focus ? dayOfVisit(focus) : undefined
  const canceled = row.stage === "cancelled"
  const label = facts.pass || (facts.visits.length > 1 && row.stage === "open") ? "Next visit" : "When"
  const value = canceled ? "None" : day ? dayLabel(day) : focus && (focus.status === "scheduled" || focus.status === "unscheduled") ? "No day yet" : row.stage === "done" ? "All done" : "No day yet"
  const sub = canceled ? "Canceled" : focus && day ? timeWords(focus) : undefined
  const moneyPill = row.money === "not-yet" ? [] : [{ status: row.money }]
  return bandItems({
    when: { label, value, sub },
    who: canceled ? "No one" : focus?.personName || "No one yet",
    address: row.property || undefined,
    total: canceled ? "$0" : row.total > 0 ? money(row.total) : "Quote later",
    pills: moneyPill,
    statusText: row.money === "not-yet" ? undefined : row.moneyText,
    canceled,
  })
}

const METHODS: Record<string, PaymentRowData["method"]> = { check: "check", venmo: "venmo", cash: "cash" }
const METHOD_NAMES: Record<string, string> = { check: "Check", venmo: "Venmo", cash: "Cash" }

const refOf = (method: PaymentRowData["method"], ref: string) => (method === "check" && /^\d/.test(ref) ? `#${ref}` : ref)

/** Every payment row of the job, newest first, in the Payments table's shape: a refund is a negative row under its payment. */
export function paymentRows(payments: readonly AdminPayment[], card: { brand?: string; last4?: string } | undefined, canRefund: boolean): PaymentRowData[] {
  const ok = payments.filter((p) => p.status === "succeeded")
  const refunded = new Set(ok.filter((p) => p.refundsPaymentId).map((p) => p.refundsPaymentId!))
  return ok.map((p): PaymentRowData => {
    const method = METHODS[p.method] ?? "card"
    const cardWords = card?.last4 ? `${card.brand ? `${card.brand[0]!.toUpperCase()}${card.brand.slice(1)} ` : "Card "}ending ${card.last4}` : "Card"
    const ref = p.reference ? refOf(method, p.reference) : ""
    const refund = p.amount < 0
    return {
      id: p.id,
      at: p.paidOn ? `${p.paidOn}T12:00:00` : new Date(0).toISOString(),
      method,
      methodLabel: method === "card" ? cardWords : `${METHOD_NAMES[p.method]}${ref ? ` ${ref}` : ""}`,
      amount: moneySigned(p.amount),
      by: "Trailhead",
      ...(ref ? { reference: ref } : {}),
      ...(refund ? { refund: true, refundOf: p.refundsPaymentId ?? undefined } : {}),
      receiptHref: `/account/receipts/${encodeURIComponent(p.id)}`,
      ...(canRefund && !refund && !refunded.has(p.id) ? { canRefund: true } : {}),
    }
  })
}

/** What the Billing card shows: the headline in every state, the three figures, the payments and the open invoice. */
export function billingOf(facts: JobFacts, card: { brand?: string; last4?: string } | undefined, canRefund: boolean, canRemind = false): BillingData {
  const { row, bill } = facts
  const payments = paymentRows(facts.payments, card, canRefund)
  const invoice: InvoiceRowData | undefined = bill.invoice
    ? { id: bill.invoice.id, number: bill.invoice.number, amount: money(bill.invoice.total), sent: shortDate(bill.invoice.sentOn), due: shortDate(bill.invoice.dueOn), status: bill.invoice.status === "overdue" ? "overdue" : "bill-sent", href: `/admin/invoices/${encodeURIComponent(bill.invoice.id)}`, canRemind }
    : undefined
  const summary: [string, string][] = [["Total", row.total > 0 ? money(row.total) : "Quote later"], ["Paid", money(facts.held)], ...(row.money === "not-yet" ? [] : ([["Unpaid", money(row.owed)]] as [string, string][])), ...(card?.last4 ? ([["Card on file", `${card.brand ? `${card.brand[0]!.toUpperCase()}${card.brand.slice(1)} ` : ""}ending ${card.last4}`]] as [string, string][]) : [])]
  const hadRefund = facts.payments.some((p) => p.status === "succeeded" && p.amount < 0)
  const base = { summary, ...(payments.length ? { payments } : {}), ...(invoice ? { invoices: [invoice] } : {}), rows: [] }
  if (row.stage === "cancelled") return { ...base, summary: [], emptyLine: "Nothing was billed." }
  if (hadRefund && facts.held === 0) return { ...base, paidLine: { tone: "refunded", title: "Refunded" } }
  if (row.money === "paid") return { ...base, paidLine: { tone: "paid", title: hadRefund ? `Paid, ${money(facts.payments.filter((p) => p.amount < 0 && p.status === "succeeded").reduce((s, p) => s - p.amount, 0))} refunded` : "Paid in full" } }
  if (row.money === "overdue" && bill.invoice) return { ...base, paidLine: { tone: "pastdue", title: `Past due since ${shortDate(bill.invoice.dueOn)}` } }
  if (row.money === "bill-sent" && bill.invoice) return { ...base, paidLine: { tone: "unpaid", title: `${money(row.owed)} unpaid`, text: `Invoice {invoice} sent ${shortDate(bill.invoice.sentOn)}, due ${shortDate(bill.invoice.dueOn)}.`, invoice: { name: bill.invoice.number } } }
  if (row.money === "owed" || row.money === "failed") return { ...base, paidLine: { tone: "unpaid", title: `${money(row.owed)} unpaid`, text: row.money === "failed" ? "The card was declined." : "No invoice yet." } }
  return { ...base, emptyLine: "Nothing to bill until the visit is complete." }
}
