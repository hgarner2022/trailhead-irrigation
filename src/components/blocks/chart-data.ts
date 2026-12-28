import { monthName, monthShort } from "@/lib/admin/format"
import type { MonthTotal } from "@/lib/admin/types"

// Data shaping for the Chart block. Recharts wants one row per x value with a
// column per series, so a list of (year, MonthTotal[]) pairs becomes rows
// keyed `y2026`, `y2025` and so on. A month a series has no row for is 0, so
// the chart draws a zero height bar there instead of a gap.

export const SEASON_MONTHS = [4, 5, 6, 7, 8, 9, 10, 11]

export interface YearSeries {
  year: number
  data: MonthTotal[]
}

export type MonthRow = { month: string } & Record<string, number | string>

export const yearKey = (year: number) => `y${year}`

/** Sorts legend and tooltip items by year, newest first, so this year leads wherever the series came in. */
export const byYearDesc = (item: { dataKey?: unknown }) => -Number(String(item.dataKey).slice(1))

const byCalendar = (months: number[]) => [...months].sort((a, b) => a - b)

/** One row per month in calendar order, every series present as a number. */
export function monthRows(series: YearSeries[], months: number[] = SEASON_MONTHS): MonthRow[] {
  return byCalendar(months).map((month) => {
    const row: MonthRow = { month: monthShort(month) }
    for (const { year, data } of series) {
      row[yearKey(year)] = data.find((m) => m.year === year && m.month === month)?.revenue ?? 0
    }
    return row
  })
}

/** "Revenue by month, 2026 against 2025, April to November" */
export function describeBars(years: number[], months: number[] = SEASON_MONTHS): string {
  const sorted = byCalendar(months)
  const span = sorted.length ? `${monthName(sorted[0])} to ${monthName(sorted[sorted.length - 1])}` : "no months"
  return `Revenue by month, ${years.join(" against ")}, ${span}`
}

// The dollars printed above this year's bars in `PairedBars` (the owner, Dec 16 2026). Pure: the values and the width one period has come in.
// Whole dollars when every label fits its period ("$5,045"); when one does not, every label is the short form ("$5.0k", "$12k") so the row
// reads as one; when even the short form does not fit (53 weeks on a phone), only every second, third... bar is labelled, counted back from
// the newest so the latest period always has its number. A $0 period has no label.

/** the label's type size for periods `band` px wide: a step smaller where twelve months share a phone's width */
export const labelSize = (band: number) => (band < 28 ? 10 : 11)
/** the clear space kept between two labels, in px */
export const LABEL_GAP_PX = 3
/** the width of a label in px, in the display face (Outfit) with tabular figures, measured in the browser Dec 27 2026: a figure, "$" or "k" is 0.6 em, a comma or a point 0.3 em */
export const labelWidth = (text: string, size = 11) => Math.ceil([...text].reduce((n, c) => n + (c === "," || c === "." ? 0.3 : 0.6), 0) * size)

const sign = (v: number) => (v < 0 ? "-" : "")
/** "$5,045" */
export const dollarsFull = (v: number) => `${sign(v)}$${Math.abs(Math.round(v)).toLocaleString("en-US")}`
/** "$950", "$5.0k", "$12k", "$1.2M" */
export function dollarsShort(v: number): string {
  const n = Math.abs(Math.round(v))
  if (n < 1000) return `${sign(v)}$${n}`
  if (n < 9950) return `${sign(v)}$${(n / 1000).toFixed(1)}k`
  if (n < 999_500) return `${sign(v)}$${Math.round(n / 1000)}k`
  return `${sign(v)}$${(n / 1_000_000).toFixed(1)}M`
}

/** the label of each bar, null where none is drawn, for periods `band` px wide */
export function barLabels(values: readonly number[], band: number): (string | null)[] {
  const size = labelSize(band)
  const widest = (texts: readonly string[]) => Math.max(0, ...texts.map((t) => labelWidth(t, size)))
  const shown = values.map((v) => v !== 0)
  const full = values.map(dollarsFull)
  const fits = (texts: readonly string[]) => widest(texts.filter((_, i) => shown[i])) + LABEL_GAP_PX <= band
  if (fits(full)) return full.map((t, i) => (shown[i] ? t : null))
  const short = values.map(dollarsShort)
  const step = band > 0 ? Math.max(1, Math.ceil((widest(short.filter((_, i) => shown[i])) + LABEL_GAP_PX) / band)) : values.length
  return short.map((t, i) => (shown[i] && (values.length - 1 - i) % step === 0 ? t : null))
}
