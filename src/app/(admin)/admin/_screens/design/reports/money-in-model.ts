import { inRange, type DateRange } from "@/components/blocks/date-range"
import { monthName, monthShort } from "@/lib/admin/format"
import { APP_START, METHODS, addDays, type Method, type WorldPayment } from "./report-world"

// Money in (decision 1, Dec 16 2026): a dollar counts the day it is paid, and a refund counts against the day it went back. Pure: the payments,
// Jobber's month totals, the range and today come in. A month before the app's own records is Jobber's total by invoice date; the row says so
// (`source`) and nothing here adds the two kinds of month together without the caller seeing which is which. A month or week that is not over
// is `partial`, so no screen compares twelve days with a whole month and calls it a fall.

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
  /** "jobber": the month is Jobber's history, by invoice date */
  source: "app" | "jobber"
  /** the period holds today and is not over */
  partial: boolean
  /** the period before this one, whole; null when there is none to read */
  before: number | null
  /** the same month a year earlier, whole; null for a week (Jobber's history has no weeks) */
  lastYear: number | null
  lastYearSource: "app" | "jobber" | null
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

const APP_MONTH = APP_START.slice(0, 7)
const pad = (n: number) => String(n).padStart(2, "0")
const shiftMonth = (key: string, by: number) => {
  const d = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1 + by, 1))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`
}
const monthEnd = (key: string) => `${key}-${pad(new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate())}`

function sums(payments: readonly WorldPayment[], range: DateRange) {
  let collected = 0
  let refunds = 0
  for (const p of payments) {
    if (!inRange(p.paidOn, range)) continue
    if (p.amount >= 0) collected += p.amount
    else refunds += -p.amount
  }
  return { collected, refunds, net: collected - refunds }
}

/** a whole month's net and whose figure it is; null when neither the app nor Jobber has the month */
export function monthNet(payments: readonly WorldPayment[], jobber: Readonly<Record<string, number>>, key: string, today: string): { net: number; source: "app" | "jobber" } | null {
  if (key > today.slice(0, 7)) return null
  if (key >= APP_MONTH) return { net: sums(payments, { from: `${key}-01`, to: monthEnd(key) }).net, source: "app" }
  return key in jobber ? { net: jobber[key]!, source: "jobber" } : null
}

/** one row per month the range touches, oldest first; an app month counts only the days inside the range */
export function moneyByMonth(payments: readonly WorldPayment[], jobber: Readonly<Record<string, number>>, range: DateRange, today: string): PeriodRow[] {
  const rows: PeriodRow[] = []
  for (let key = range.from.slice(0, 7); key <= range.to.slice(0, 7); key = shiftMonth(key, 1)) {
    const month = Number(key.slice(5, 7))
    const span = { from: `${key}-01` > range.from ? `${key}-01` : range.from, to: monthEnd(key) < range.to ? monthEnd(key) : range.to }
    const app = key >= APP_MONTH
    const figures = app ? sums(payments, span) : { collected: jobber[key] ?? 0, refunds: 0, net: jobber[key] ?? 0 }
    const lastYear = monthNet(payments, jobber, shiftMonth(key, -12), today)
    rows.push({ key, label: `${monthName(month)} ${key.slice(0, 4)}`, short: monthShort(month), ...figures, source: app ? "app" : "jobber", partial: key === today.slice(0, 7) && today < monthEnd(key), before: monthNet(payments, jobber, shiftMonth(key, -1), today)?.net ?? null, lastYear: lastYear?.net ?? null, lastYearSource: lastYear?.source ?? null })
  }
  return rows
}

const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7))
const weekWords = (monday: string) => `${monthShort(Number(monday.slice(5, 7)))} ${Number(monday.slice(8, 10))}`

/** one row per week (Monday to Sunday) the range touches, from the app's first day on; Jobber's history has no weeks */
export function moneyByWeek(payments: readonly WorldPayment[], range: DateRange, today: string): PeriodRow[] {
  const rows: PeriodRow[] = []
  const first = range.from > APP_START ? range.from : APP_START
  for (let monday = mondayOf(first); monday <= range.to; monday = addDays(monday, 7)) {
    const sunday = addDays(monday, 6)
    const figures = sums(payments, { from: monday > first ? monday : first, to: sunday < range.to ? sunday : range.to })
    const weekBefore = addDays(monday, -7)
    rows.push({ key: monday, label: `Week of ${weekWords(monday)}`, short: weekWords(monday), ...figures, source: "app", partial: monday <= today && today < sunday, before: weekBefore >= mondayOf(APP_START) ? sums(payments, { from: weekBefore, to: addDays(monday, -1) }).net : null, lastYear: null, lastYearSource: null })
  }
  return rows
}

export function periodTotals(rows: readonly PeriodRow[]) {
  const sum = (f: (r: PeriodRow) => number) => rows.reduce((n, r) => n + f(r), 0)
  const compared = rows.filter((r) => r.lastYear !== null)
  return { collected: sum((r) => r.collected), refunds: sum((r) => r.refunds), net: sum((r) => r.net), lastYear: compared.length === rows.length && rows.length > 0 ? sum((r) => r.lastYear ?? 0) : null, jobberMonths: rows.filter((r) => r.source === "jobber").length }
}

export interface MethodRow {
  method: Method
  payments: number
  collected: number
  refunds: number
  net: number
  /** whole percent of the net of every method */
  share: number
}

/** how it was paid, over the app's own payments in the range (Jobber's history does not say) */
export function byMethod(payments: readonly WorldPayment[], range: DateRange): MethodRow[] {
  const rows = METHODS.map((method) => {
    const mine = payments.filter((p) => p.method === method)
    return { method, payments: mine.filter((p) => p.amount > 0 && inRange(p.paidOn, range)).length, ...sums(mine, range), share: 0 }
  })
  const all = rows.reduce((n, r) => n + r.net, 0)
  return rows.map((r) => ({ ...r, share: all > 0 ? Math.round((r.net / all) * 100) : 0 }))
}
