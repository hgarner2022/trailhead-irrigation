import { monthShort } from "@/lib/admin/format"

// The pure half of `DateRangeField`: a range is two calendar days, both counted, and the presets are read from today. No clock in here: the
// screen hands today in, so a story and a test are the same on any day.

export interface DateRange {
  /** "2026-04-01" */
  from: string
  /** "2026-11-12", counted */
  to: string
}

export interface RangePreset {
  key: string
  label: string
  range: DateRange
}

/** what a `DateRangeField` holds: the preset chosen (or "custom") and the days it stands for */
export interface RangeChoice {
  key: string
  range: DateRange
}

export const CUSTOM_RANGE = "custom"

const pad = (n: number) => String(n).padStart(2, "0")
const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate()
const monthSpan = (year: number, month: number): DateRange => ({ from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(lastDay(year, month))}` })

/** This month, Last month, This year, Last year and Last 12 months (the month eleven back, from its first day, to today), in that order. A range never runs past today. */
export function rangePresets(today: string): RangePreset[] {
  const year = Number(today.slice(0, 4))
  const month = Number(today.slice(5, 7))
  const before = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }
  const eleven = month === 12 ? { year, month: 1 } : { year: year - 1, month: month + 1 }
  return [
    { key: "this-month", label: "This month", range: { from: `${year}-${pad(month)}-01`, to: today } },
    { key: "last-month", label: "Last month", range: monthSpan(before.year, before.month) },
    { key: "this-year", label: "This year", range: { from: `${year}-01-01`, to: today } },
    { key: "last-year", label: "Last year", range: { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` } },
    { key: "last-12-months", label: "Last 12 months", range: { from: `${eleven.year}-${pad(eleven.month)}-01`, to: today } },
  ]
}

/** the preset with this key as a choice; the first preset when the key is not one */
export function choiceOf(presets: readonly RangePreset[], key: string): RangeChoice {
  const preset = presets.find((p) => p.key === key) ?? presets[0]!
  return { key: preset.key, range: preset.range }
}

export const inRange = (day: string, range: DateRange) => day >= range.from && day <= range.to

/** the same days one year earlier (Feb 29 reads as Feb 28) */
export function yearBefore(range: DateRange): DateRange {
  const back = (day: string) => {
    const year = Number(day.slice(0, 4)) - 1
    const month = Number(day.slice(5, 7))
    return `${year}-${day.slice(5, 7)}-${pad(Math.min(Number(day.slice(8, 10)), lastDay(year, month)))}`
  }
  return { from: back(range.from), to: back(range.to) }
}

const dayWords = (day: string, withYear: boolean) => `${monthShort(Number(day.slice(5, 7)))} ${Number(day.slice(8, 10))}${withYear ? `, ${day.slice(0, 4)}` : ""}`

/** "Dec 1, 2025 to Nov 12, 2026"; inside one year the year is said once: "Jan 1 to Nov 12, 2026" */
export function rangeWords(range: DateRange): string {
  const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4)
  return `${dayWords(range.from, !sameYear)} to ${dayWords(range.to, true)}`
}
