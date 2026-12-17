import { inRange, type DateRange } from "@/components/blocks/date-range"
import { monthName } from "@/lib/admin/format"
import type { QuoteSpec, RequestSpec } from "./report-quotes-world"
import { SERVICE_NAME, SERVICE_ORDER, TOWNS, type WorldPass, type WorldVisit } from "./report-world"

// The pure models of three Reports prototype pages: Work by service and town, Quotes and requests, Season Pass. Each takes its rows and a
// range (or a season) and answers the figures the page draws, so a tile, a table row and the Reports home can never disagree.

// Work (decision 1): counted on complete visits, on the day the visit was complete, at its lines' price. Paid or not does not matter here.

export type WorkBy = "service" | "town"
export type WorkType = "pass" | "one-off"

export interface WorkRow {
  key: string
  name: string
  visits: number
  revenue: number
  /** whole dollars a visit */
  average: number
  /** whole percent of the revenue of every row */
  share: number
}

export function workRows(visits: readonly WorldVisit[], range: DateRange, by: WorkBy, types: readonly WorkType[] = []): WorkRow[] {
  const shown = visits.filter((v) => inRange(v.day, range) && (types.length === 0 || types.includes(v.pass ? "pass" : "one-off")))
  const keys: readonly string[] = by === "service" ? SERVICE_ORDER : TOWNS
  const all = shown.reduce((n, v) => n + v.amount, 0)
  return keys
    .map((key) => {
      const mine = shown.filter((v) => (by === "service" ? v.service : v.customer.town) === key)
      const revenue = mine.reduce((n, v) => n + v.amount, 0)
      return { key, name: by === "service" ? SERVICE_NAME[key as keyof typeof SERVICE_NAME] : key, visits: mine.length, revenue, average: mine.length ? Math.round(revenue / mine.length) : 0, share: all > 0 ? Math.round((revenue / all) * 100) : 0 }
    })
    .filter((r) => r.visits > 0)
    .sort((a, b) => b.revenue - a.revenue)
}

export function workTotals(rows: readonly WorkRow[]) {
  const visits = rows.reduce((n, r) => n + r.visits, 0)
  const revenue = rows.reduce((n, r) => n + r.revenue, 0)
  return { visits, revenue, average: visits ? Math.round(revenue / visits) : 0 }
}

// Quotes and requests. A quote is counted in the month it was sent. The conversion rate is Jobber's: the quotes that were approved over all the
// quotes sent. Days to a decision is from the day it was sent to the day the customer approved or declined.

const DAY = 86_400_000
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY)

export interface QuoteMonthRow {
  key: string
  label: string
  sent: number
  approved: number
  declined: number
  waiting: number
  /** whole percent, approved over sent; null when none were sent */
  rate: number | null
  dollarsSent: number
  dollarsApproved: number
}

function quoteFigures(quotes: readonly QuoteSpec[]) {
  const of = (outcome: QuoteSpec["outcome"]) => quotes.filter((q) => q.outcome === outcome)
  const approved = of("approved")
  return { sent: quotes.length, approved: approved.length, declined: of("declined").length, waiting: of("waiting").length, rate: quotes.length ? Math.round((approved.length / quotes.length) * 100) : null, dollarsSent: quotes.reduce((n, q) => n + q.total, 0), dollarsApproved: approved.reduce((n, q) => n + q.total, 0) }
}

export function quotesByMonth(quotes: readonly QuoteSpec[], range: DateRange): QuoteMonthRow[] {
  const shown = quotes.filter((q) => inRange(q.sentOn, range))
  const months = [...new Set(shown.map((q) => q.sentOn.slice(0, 7)))].sort()
  return months.map((key) => ({ key, label: `${monthName(Number(key.slice(5, 7)))} ${key.slice(0, 4)}`, ...quoteFigures(shown.filter((q) => q.sentOn.startsWith(key))) }))
}

export function quoteTotals(quotes: readonly QuoteSpec[], range: DateRange) {
  const shown = quotes.filter((q) => inRange(q.sentOn, range))
  const decided = shown.filter((q) => q.decidedOn)
  const days = decided.reduce((n, q) => n + daysBetween(q.sentOn, q.decidedOn!), 0)
  return { ...quoteFigures(shown), daysToDecide: decided.length ? Math.round((days / decided.length) * 10) / 10 : null }
}

export function requestTotals(requests: readonly RequestSpec[], range: DateRange) {
  const shown = requests.filter((r) => inRange(r.receivedOn, range))
  const of = (outcome: RequestSpec["outcome"]) => shown.filter((r) => r.outcome === outcome).length
  return { received: shown.length, quote: of("quote"), job: of("job"), archived: of("archived"), waiting: of("new") }
}

// Season Pass. A pass carries on by itself once its visits are all finished (Dec 16 2026): there is no renewal offer and nobody is asked. So a
// pass of last season is in one of three places: it carried on, a visit of it is still ahead (it carries on when that visit is finished), or it
// was canceled.

export interface PassTotals {
  season: number
  passes: number
  committed: number
  collected: number
  canceled: number
  cardFailed: number
}

export function passTotals(passes: readonly WorldPass[], season: number): PassTotals {
  const mine = passes.filter((p) => p.season === season)
  const sum = (f: (p: WorldPass) => number) => mine.reduce((n, p) => n + f(p), 0)
  return { season, passes: mine.filter((p) => !p.canceledOn).length, committed: sum((p) => p.committed), collected: sum((p) => p.collected), canceled: mine.filter((p) => p.canceledOn).length, cardFailed: mine.filter((p) => p.cardFailed).length }
}

/** where the passes of `season` went next, and where the next season's passes came from */
export function carryOn(passes: readonly WorldPass[], season: number) {
  const last = passes.filter((p) => p.season === season)
  const next = passes.filter((p) => p.season === season + 1)
  return { of: last.length, carriedOn: last.filter((p) => p.next === "carried-on").length, waiting: last.filter((p) => p.next === "waiting").length, canceled: last.filter((p) => p.next === "canceled").length, newNext: next.filter((p) => p.from === "new").length }
}

export const PASS_NEXT_WORDS = { "carried-on": "Carried on", waiting: "A visit still ahead", canceled: "Canceled" } as const
export const PASS_FROM_WORDS = { "carried-on": "Carried on", new: "New" } as const
