import { inRange, type DateRange } from "@/components/blocks/date-range"
import { monthName, monthShort } from "@/lib/admin/format"
import { PAY_METHODS, type PayMethod, type RevenueFacts, type RevenuePayment } from "@/lib/reports/revenue-facts"

// Revenue (decision 1, Dec 16 2026): a dollar counts the day it is paid, and a refund counts against the day it went back. Pure: the facts
// (`RevenueFacts`: the app's own payments, Jobber's month totals by invoice date and the app's first day), the range and today come in; the
// prototype hands in its sample world and the live page what `reports.revenue` answers. A month before the app's own records is Jobber's
// total by invoice date and the row says so (`source`). Jobber is still in use, so a month the app has payments in may hold Jobber's paid
// invoices too: that row is "both" and says so, and nothing here adds the two kinds together without the caller seeing which is which.
// A month or week that is not over is `partial`, so no screen compares twelve days with a whole month and calls it a fall.

export type Source = "app" | "jobber" | "both"
export const METHOD_NAME: Record<PayMethod, string> = { card: "Card", check: "Check", venmo: "Venmo", cash: "Cash", other: "Other" }

export interface PeriodRow {
  /** "2026-11" for a month, the Monday "2026-11-09" for a week */
  key: string
  /** "November 2026", "Week of Nov 9" */
  label: string
  /** the chart's tick: "Nov", "Nov 9" */
  short: string
  collected: number
  refunds: number
  net: number
  /** "jobber": the month is Jobber's history, by invoice date; "both": the app's payments and Jobber's paid invoices of the month */
  source: Source
  /** the period holds today and is not over */
  partial: boolean
  /** the period before this one, whole; null when there is none to read */
  before: number | null
  /** the same month a year earlier, whole; null for a week (Jobber's history has no weeks) */
  lastYear: number | null
  lastYearSource: Source | null
}

export interface Change {
  amount: number
  /** whole percent; null when the earlier figure is 0 */
  percent: number | null
}

/** now against was; null when there is nothing to compare with */
export function change(now: number, was: number | null): Change | null {
  if (was === null) return null
  return { amount: now - was, percent: was === 0 ? null : Math.round(((now - was) / was) * 100) }
}

const pad = (n: number) => String(n).padStart(2, "0")
const shiftMonth = (key: string, by: number) => {
  const d = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1 + by, 1))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`
}
const monthEnd = (key: string) => `${key}-${pad(new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate())}`
/** a calendar day `n` days after `day` */
const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function sums(payments: readonly RevenuePayment[], range: DateRange) {
  let collected = 0
  let refunds = 0
  for (const p of payments) {
    if (!inRange(p.paidOn, range)) continue
    if (p.amount >= 0) collected += p.amount
    else refunds += -p.amount
  }
  return { collected, refunds, net: collected - refunds }
}

/** the first month Jobber's history has, "2024-12"; null with none */
const jobberStart = (facts: RevenueFacts) => Object.keys(facts.jobber).sort()[0] ?? null
/** the first day either has a figure: the earliest a date range may start */
export const earliestDay = (facts: RevenueFacts, today: string): string => {
  const j = jobberStart(facts)
  const days = [...(j ? [`${j}-01`] : []), ...(facts.appStart ? [facts.appStart] : [])].sort()
  return days[0] ?? `${today.slice(0, 7)}-01`
}

/** whose figure a month is: the app's from its first month on (with Jobber's paid invoices when it has some that month), Jobber's before; null when neither has the month */
function sourceOf(facts: RevenueFacts, key: string): Source | null {
  const app = facts.appStart !== null && key >= facts.appStart.slice(0, 7)
  if (app) return (facts.jobber[key] ?? 0) !== 0 ? "both" : "app"
  const first = jobberStart(facts)
  return first !== null && key >= first ? "jobber" : null
}

function monthFigures(facts: RevenueFacts, key: string, span: DateRange) {
  const source = sourceOf(facts, key)
  const jobber = source === "app" || source === null ? 0 : (facts.jobber[key] ?? 0)
  const app = source === "app" || source === "both" ? sums(facts.payments, span) : { collected: 0, refunds: 0, net: 0 }
  return { source, collected: app.collected + jobber, refunds: app.refunds, net: app.net + jobber }
}

/** a whole month's net and whose figure it is; null when neither the app nor Jobber has the month */
export function monthNet(facts: RevenueFacts, key: string, today: string): { net: number; source: Source } | null {
  if (key > today.slice(0, 7)) return null
  const f = monthFigures(facts, key, { from: `${key}-01`, to: monthEnd(key) })
  return f.source ? { net: f.net, source: f.source } : null
}

/** one row per month the range touches, oldest first; an app month counts only the days inside the range (Jobber's part of a month is whole: it has no days) */
export function moneyByMonth(facts: RevenueFacts, range: DateRange, today: string): PeriodRow[] {
  const rows: PeriodRow[] = []
  for (let key = range.from.slice(0, 7); key <= range.to.slice(0, 7); key = shiftMonth(key, 1)) {
    const month = Number(key.slice(5, 7))
    const span = { from: `${key}-01` > range.from ? `${key}-01` : range.from, to: monthEnd(key) < range.to ? monthEnd(key) : range.to }
    const { source, ...figures } = monthFigures(facts, key, span)
    const lastYear = monthNet(facts, shiftMonth(key, -12), today)
    rows.push({ key, label: `${monthName(month)} ${key.slice(0, 4)}`, short: monthShort(month), ...figures, source: source ?? "app", partial: key === today.slice(0, 7) && today < monthEnd(key), before: monthNet(facts, shiftMonth(key, -1), today)?.net ?? null, lastYear: lastYear?.net ?? null, lastYearSource: lastYear?.source ?? null })
  }
  return rows
}

const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7))
const weekWords = (monday: string) => `${monthShort(Number(monday.slice(5, 7)))} ${Number(monday.slice(8, 10))}`

/** one row per week (Monday to Sunday) the range touches, from the app's first day on; Jobber's history has no weeks, so with no payments of the app's own there is no week */
export function moneyByWeek(facts: RevenueFacts, range: DateRange, today: string): PeriodRow[] {
  const rows: PeriodRow[] = []
  if (!facts.appStart) return rows
  const first = range.from > facts.appStart ? range.from : facts.appStart
  for (let monday = mondayOf(first); monday <= range.to; monday = addDays(monday, 7)) {
    const sunday = addDays(monday, 6)
    const figures = sums(facts.payments, { from: monday > first ? monday : first, to: sunday < range.to ? sunday : range.to })
    const weekBefore = addDays(monday, -7)
    rows.push({ key: monday, label: `Week of ${weekWords(monday)}`, short: weekWords(monday), ...figures, source: "app", partial: monday <= today && today < sunday, before: weekBefore >= mondayOf(facts.appStart) ? sums(facts.payments, { from: weekBefore, to: addDays(monday, -1) }).net : null, lastYear: null, lastYearSource: null })
  }
  return rows
}

export function periodTotals(rows: readonly PeriodRow[]) {
  const sum = (f: (r: PeriodRow) => number) => rows.reduce((n, r) => n + f(r), 0)
  const compared = rows.filter((r) => r.lastYear !== null)
  return { collected: sum((r) => r.collected), refunds: sum((r) => r.refunds), net: sum((r) => r.net), lastYear: compared.length === rows.length && rows.length > 0 ? sum((r) => r.lastYear ?? 0) : null, jobberMonths: rows.filter((r) => r.source === "jobber").length }
}

export interface MethodRow {
  method: PayMethod
  payments: number
  collected: number
  refunds: number
  net: number
  /** whole percent of the net of every method */
  share: number
}

/** how it was paid, over the app's own payments in the range (Jobber's history does not say); "Other" is a row only when something was paid that way */
export function byMethod(payments: readonly RevenuePayment[], range: DateRange): MethodRow[] {
  const rows = PAY_METHODS.map((method) => {
    const mine = payments.filter((p) => p.method === method)
    return { method, payments: mine.filter((p) => p.amount > 0 && inRange(p.paidOn, range)).length, ...sums(mine, range), share: 0 }
  }).filter((r) => r.method !== "other" || r.payments > 0 || r.refunds > 0)
  const all = rows.reduce((n, r) => n + r.net, 0)
  return rows.map((r) => ({ ...r, share: all > 0 ? Math.round((r.net / all) * 100) : 0 }))
}
