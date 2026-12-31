/**
 * The pure derivations behind the live job page (`JobScreen`): which visit leads the header, the summary band's four cells and the Billing card's
 * data, all read from the same `JobFacts` the Jobs grid and the old panel read (nothing is typed by hand). The words are the prototype's
 * (`design/job-fixtures.ts`, `docs/DESIGN.md`) and the money words of `src/lib/money/words.ts`.
 */
import { ADDRESS_NEEDED, needsAddress } from "@/lib/admin/address-needed"
import type { BillingData } from "./design/job-fixtures"
import type { PaymentRowData, InvoiceRowData } from "@/components/blocks/BillingTables"
import type { SummaryItem } from "@/components/blocks/SummaryBand"
import type { RecordFact } from "@/components/blocks/RecordPanel"
import type { AdminData, AdminPayment, JobLine, Visit, Yard } from "@/lib/admin/types"
import { TIME_ZONE, money, moneySigned, shortDate, shortDay } from "@/lib/admin/format"
import { clockWords, visitJob } from "@/lib/admin/jobs"
import { jobHeading, passService, type RecordHeading } from "@/lib/admin/record-title"
import { bandItems } from "./design/JobPageParts"
import type { PastVisit } from "./design/job-fixtures"
import { propertyFacts } from "./customer-properties"
import { jobRows } from "./jobs-model"
import { nextVisitOf } from "./job-footer-model"
import type { JobFacts } from "./job-panel-model"
import { dayLabel, dayOfVisit, timeWords } from "./visit-panel-model"

/**
 * The Late banner of the prototype's late job (`design/job-fixtures.ts`, state "late"): the visit that leads had a day that passed and was never marked complete.
 * "This visit was Tue, Nov 10 and was never marked complete." The prototype's second sentence ("Mark complete or Skip.") is left out: the live visit's buttons
 * are Mark complete, Move and Not complete, and Skip is the pass's own. Undefined when the visit is not late.
 */
export function lateNoticeOf(focus: Visit | undefined, today: string): string | undefined {
  if (!focus || focus.status !== "scheduled" || focus.skipped) return undefined
  const day = dayOfVisit(focus)
  return day && day < today ? `This visit was ${shortDay(day)} and was never marked complete.` : undefined
}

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

/** The page's title, the line under it and the browser tab, the one heading the page and its metadata both read. */
export function pageHeading(facts: JobFacts): RecordHeading {
  return jobHeading({ service: pageService(facts), customer: facts.row.name, detail: facts.row.soldOn ? `Sold ${shortDate(facts.row.soldOn)}` : undefined })
}

/** `activeSince` is "Active since 9:12 am" while the visit that leads is Active: it sits in the When cell under the time, as the prototype's page has it. */
export function bandOfFacts(facts: JobFacts, focus: Visit | undefined, activeSince?: string): SummaryItem[] {
  const { row } = facts
  const day = focus ? dayOfVisit(focus) : undefined
  const canceled = row.stage === "cancelled"
  // with nothing ahead the visit that leads is the last one, so it is never called the next
  const label = facts.pass || (facts.visits.length > 1 && row.stage === "open") ? (focus?.status === "completed" ? "Last visit" : "Next visit") : "When"
  const value = canceled ? "None" : day ? dayLabel(day) : focus && (focus.status === "scheduled" || focus.status === "unscheduled") ? "Unscheduled" : row.stage === "done" ? "All complete" : "Unscheduled"
  const sub = canceled ? "Canceled" : focus && day ? timeWords(focus) : undefined
  const moneyPill = row.money === "not-yet" ? [] : [{ status: row.money }]
  return bandItems({
    when: { label, value, sub, ...(activeSince && !canceled ? { activeSince } : {}) },
    who: canceled ? "No one" : focus?.personName || "No one yet",
    address: needsAddress(row.property.split(", ")[0]) ? ADDRESS_NEEDED : row.property,
    total: canceled ? "$0" : row.total > 0 ? money(row.total) : "$0",
    pills: moneyPill,
    statusText: row.money === "not-yet" ? undefined : row.moneyText,
    canceled,
  })
}

/** "On my way sent 9:12 am": the note beside the Active pill, only when the on-the-way message really went out for the visit (never for a skipped or failed one). */
export function onMyWaySent(messages: AdminData["messages"], visitId: string): string | undefined {
  const sent = messages.filter((m) => m.visitId === visitId && m.kind === "on-the-way" && !m.direction && (m.status === "sent" || m.status === "delivered" || m.status === "queued")).sort((a, b) => b.at.localeCompare(a.at))[0]
  return sent ? `On my way sent ${clockWords(sent.at)}` : undefined
}

/**
 * On my way was pressed for the visit that leads the page: `since` is "Active since 9:12 am" (the page shows the Active pill in place of the stage,
 * and the words in the band under the time) and `note` is "On my way sent 9:12 am" beside the pill. Both absent while that visit is not Active.
 */
export function activeHeader(data: Pick<AdminData, "messages">, focus: Visit | undefined, day: string): { since?: string; note?: string } {
  const since = focus ? visitJob(focus, day, TIME_ZONE).activeSince : undefined
  return since && focus ? { since, note: onMyWaySent(data.messages, focus.id) } : {}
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
  const summary: [string, string][] = [["Total", row.total > 0 ? money(row.total) : "$0"], ["Paid", money(facts.held)], ...(row.money === "not-yet" ? [] : ([["Unpaid", money(row.owed)]] as [string, string][])), ...(card?.last4 ? ([["Card on file", `${card.brand ? `${card.brand[0]!.toUpperCase()}${card.brand.slice(1)} ` : ""}ending ${card.last4}`]] as [string, string][]) : [])]
  const hadRefund = facts.payments.some((p) => p.status === "succeeded" && p.amount < 0)
  const base = { summary, ...(payments.length ? { payments } : {}), ...(invoice ? { invoices: [invoice] } : {}), rows: [] }
  // a canceled job that took money (a deposit refunded, a pass's visit paid before the cancel) goes on to say so: only one that never did reads "Nothing was billed."
  if (row.stage === "cancelled" && payments.length === 0) return { ...base, summary: [], emptyLine: "Nothing was billed." }
  if (hadRefund && facts.held === 0) return { ...base, paidLine: { tone: "refunded", title: "Refunded" } }
  if (row.money === "paid") return { ...base, paidLine: { tone: "paid", title: hadRefund ? `Paid, ${money(facts.payments.filter((p) => p.amount < 0 && p.status === "succeeded").reduce((s, p) => s - p.amount, 0))} refunded` : "Paid in full" } }
  if (row.money === "overdue" && bill.invoice) return { ...base, paidLine: { tone: "pastdue", title: `Past due since ${shortDate(bill.invoice.dueOn)}` } }
  if (row.money === "bill-sent" && bill.invoice) return { ...base, paidLine: { tone: "unpaid", title: `${money(row.owed)} unpaid`, text: `Invoice {invoice} sent ${shortDate(bill.invoice.sentOn)}, due ${shortDate(bill.invoice.dueOn)}.`, invoice: { name: bill.invoice.number } } }
  if (row.money === "owed" || row.money === "failed") return { ...base, paidLine: { tone: "unpaid", title: `${money(row.owed)} unpaid`, text: row.money === "failed" ? "The card was declined." : "No invoice yet." } }
  return row.stage === "cancelled" ? base : { ...base, emptyLine: "Nothing to bill until the visit is complete." }
}

/**
 * The Visits card is for a job with more than one visit, and for every Season Pass with a visit (the prototype's `design/JobPageTrips.tsx`): each
 * visit is a row that opens in place with its own buttons, and the header holds the job's (or the pass's) own. A one-visit job has none: its
 * facts are the band and the header acts on that visit (the prototype's one-visit page).
 */
export const showVisitsCard = (facts: Pick<JobFacts, "pass" | "visits">): boolean => (facts.pass ? facts.visits.length > 0 : facts.visits.length > 1)

/** The visit open to begin with in the Visits card: the one the address names when it is this job's, else the visit that leads (`focusVisitOf`). */
export function openTripOf(visits: readonly Visit[], wanted?: string): string | null {
  if (wanted && visits.some((v) => v.id === wanted)) return wanted
  return focusVisitOf(visits)?.id ?? null
}

/** The yard the page is at and the property row it is, from the job's visits (the lead visit first): `id` is what `properties.update` takes. */
export function propertyOfJob(facts: Pick<JobFacts, "visits" | "yard" | "client"> & Partial<Pick<JobFacts, "job">>, focus?: Visit): { id?: string; yard?: Yard } {
  const carrier = focus?.propertyId ? focus : facts.visits.find((v) => v.propertyId)
  const id = carrier?.propertyId ?? facts.job?.propertyId ?? (facts.client?.properties?.length === 1 ? facts.client.properties[0]!.id : undefined)
  const yard = carrier?.property ?? facts.yard
  return { ...(id ? { id } : {}), ...(yard ? { yard } : {}) }
}

/** The Property card's rows: zones, controller, backflow, gate code, must be home, access note and the rest, each only when set. Someone who may not see contact details never gets the gate code, the access note or the on-site phone. */
export function propertyRowsOf(yard: Yard | undefined, canSeeContact: boolean): RecordFact[] {
  if (!yard) return []
  return propertyFacts(canSeeContact ? yard : { ...yard, gateCode: undefined, accessNote: undefined, contactPhone: undefined })
}

/** The visits already complete at this property on other jobs, newest first, in the Past visits card's shape; `total` is all of them (the card shows three). Nothing when the property is not known. */
export function pastVisitsOf(data: AdminData, jobId: string, propertyId: string | undefined, today: string): { visits: PastVisit[]; total: number } {
  if (!propertyId) return { visits: [], total: 0 }
  const earlier = data.visits.filter((v) => v.propertyId === propertyId && v.status === "completed" && v.completedOn && v.jobId && v.jobId !== jobId).sort((a, b) => b.completedOn!.localeCompare(a.completedOn!))
  if (earlier.length === 0) return { visits: [], total: 0 }
  const titles = new Map(jobRows(data, today).map((r) => [r.id, r.title]))
  const visits = earlier.map((v): PastVisit => ({
    id: v.id,
    jobId: v.jobId!,
    date: `${shortDate(v.completedOn!)}, ${v.completedOn!.slice(0, 4)}`,
    service: titles.get(v.jobId!) ?? "Visit",
    who: v.personName?.split(" ")[0] ?? "Trailhead",
    ...(v.notes ? { note: v.notes } : {}),
  }))
  return { visits, total: visits.length }
}

/** The words under a line's name on the page: what the visit includes (the service's description, copied at the sale), led by "2 × $38" when it is more than one, "$0" while nobody has priced it, or "canceled". */
export function lineSubline(line: Pick<JobLine, "quantity" | "unitPrice" | "cancelledAt" | "description">): string {
  const lead = line.cancelledAt ? "canceled" : line.unitPrice <= 0 ? "$0" : line.quantity > 1 ? `${line.quantity} × ${money(line.unitPrice)}` : ""
  return [lead, line.description ?? ""].filter(Boolean).join(" · ")
}
