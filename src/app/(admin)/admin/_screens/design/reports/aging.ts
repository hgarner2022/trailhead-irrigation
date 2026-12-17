// Aged receivables: who owes us, by how late (Jobber's report of the same name). Pure: the unpaid things and today come in. An invoice is past
// due from the day after its due day. A finished job nobody has invoiced has no due day, so it is never past due: it sits in Not yet due and
// says "No invoice". The order is the report's: the latest first, and inside one age the largest first.

/** One unpaid thing: an invoice that is out, or complete work nobody has invoiced. The prototype's sample world and the live translator (`unpaidItemsOf`) both make these. */
export interface UnpaidItem {
  id: string
  /** the customer's own id, when known: how the live page finds who a reminder reaches */
  customerId?: string
  customer: string
  street: string
  town: string
  /** the service by name: "Fall blowout" */
  service: string
  amount: number
  completedOn: string
  invoice?: { id: string; number: string; sentOn?: string; dueOn: string; remindedToday?: boolean }
  jobId: string
  /** the card did not go through */
  cardFailed?: boolean
}

export type AgeBand = "not-due" | "1-30" | "31-60" | "over-60"
export const AGE_BANDS: readonly { key: AgeBand; label: string }[] = [
  { key: "not-due", label: "Not yet due" },
  { key: "1-30", label: "1 to 30 days" },
  { key: "31-60", label: "31 to 60 days" },
  { key: "over-60", label: "Over 60 days" },
]
export const bandLabel = (band: AgeBand) => AGE_BANDS.find((b) => b.key === band)!.label

const DAY = 86_400_000
const at = (day: string) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)))

/** whole calendar days past the due day; 0 on the due day, before it, and with no due day */
export function daysPastDue(dueOn: string | undefined, today: string): number {
  if (!dueOn) return 0
  return Math.max(0, Math.round((at(today) - at(dueOn)) / DAY))
}

export function bandOf(days: number): AgeBand {
  if (days <= 0) return "not-due"
  if (days <= 30) return "1-30"
  if (days <= 60) return "31-60"
  return "over-60"
}

export interface OwedRow {
  id: string
  customer: string
  street: string
  customerId?: string
  town: string
  service: string
  /** the invoice that is out; none for a finished job nobody has invoiced */
  invoice?: { id: string; number: string; dueOn: string; remindedToday: boolean }
  jobId: string
  completedOn: string
  days: number
  band: AgeBand
  amount: number
  /** the Season Pass card did not go through */
  cardFailed: boolean
}

export function owedRows(unpaid: readonly UnpaidItem[], today: string): OwedRow[] {
  return unpaid
    .map((u): OwedRow => {
      const days = daysPastDue(u.invoice?.dueOn, today)
      return { id: u.id, ...(u.customerId ? { customerId: u.customerId } : {}), customer: u.customer, street: u.street, town: u.town, service: u.service, ...(u.invoice ? { invoice: { id: u.invoice.id, number: u.invoice.number, dueOn: u.invoice.dueOn, remindedToday: Boolean(u.invoice.remindedToday) } } : {}), jobId: u.jobId, completedOn: u.completedOn, days, band: bandOf(days), amount: u.amount, cardFailed: Boolean(u.cardFailed) }
    })
    .sort((a, b) => b.days - a.days || b.amount - a.amount || a.customer.localeCompare(b.customer))
}

export type BandTotals = Record<AgeBand, { count: number; total: number; invoices: number }>

export function bandTotals(rows: readonly OwedRow[]): BandTotals {
  const out: BandTotals = { "not-due": { count: 0, total: 0, invoices: 0 }, "1-30": { count: 0, total: 0, invoices: 0 }, "31-60": { count: 0, total: 0, invoices: 0 }, "over-60": { count: 0, total: 0, invoices: 0 } }
  for (const r of rows) {
    out[r.band].count += 1
    out[r.band].total += r.amount
    if (r.invoice) out[r.band].invoices += 1
  }
  return out
}

/** everything unpaid, and the part of it that is past due */
export function owedTotals(rows: readonly OwedRow[]) {
  const late = rows.filter((r) => r.days > 0)
  const sum = (list: readonly OwedRow[]) => list.reduce((n, r) => n + r.amount, 0)
  return { unpaid: { count: rows.length, total: sum(rows) }, pastDue: { count: late.length, total: sum(late) } }
}
