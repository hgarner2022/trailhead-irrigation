/**
 * The repeat rule of an iCalendar item (RFC 5545 RRULE), written out as wall-clock starts: FREQ daily, weekly, monthly and yearly with INTERVAL, COUNT, UNTIL, WKST, BYDAY
 * (with "first Monday" and "last Friday" numbers), BYMONTHDAY, BYMONTH and BYSETPOS. Pure and bounded. A wall-clock reading is held as a UTC number, so "8 am every
 * weekday" stays 8 am through a clock change; the caller turns each one into an instant in the item's own zone.
 */

/** A wall-clock reading as `Date.UTC` of its fields. */
export type Wall = number

export interface Rule {
  freq: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY"
  interval: number
  count: number | null
  /** the last moment: an instant when the rule wrote it in UTC, a wall-clock reading (a whole day to its end) otherwise */
  until: { at: number; utc: boolean } | null
  weekStart: number
  byDay: { weekday: number; nth: number }[]
  byMonthDay: number[]
  byMonth: number[]
  bySetPos: number[]
}

const DAY = 86_400_000
const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"]
/** More periods than any real calendar needs (fifty years of days): a rule never runs on. */
const MAX_PERIODS = 20_000

const numbers = (v: string | undefined) => (v ? v.split(",").map(Number).filter((n) => Number.isInteger(n) && n !== 0) : [])

/** The rule, or null when it has no frequency this reads (an hourly rule, a typo): the item then stands once, at its own start. */
export function parseRule(text: string): Rule | null {
  const parts = Object.fromEntries(text.trim().toUpperCase().split(";").map((p) => p.split("=") as [string, string]))
  const freq = parts.FREQ
  if (freq !== "DAILY" && freq !== "WEEKLY" && freq !== "MONTHLY" && freq !== "YEARLY") return null
  const u = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(parts.UNTIL ?? "")
  const count = Number(parts.COUNT)
  return {
    freq,
    interval: Math.max(1, Math.floor(Number(parts.INTERVAL)) || 1),
    count: Number.isInteger(count) && count > 0 ? count : null,
    until: u ? { at: u[4] === undefined ? Date.UTC(+u[1]!, +u[2]! - 1, +u[3]!) + DAY - 1 : Date.UTC(+u[1]!, +u[2]! - 1, +u[3]!, +u[4]!, +u[5]!, +(u[6] ?? 0)), utc: u[7] === "Z" } : null,
    weekStart: Math.max(0, WEEKDAYS.indexOf(parts.WKST ?? "MO")),
    byDay: (parts.BYDAY ?? "").split(",").flatMap((d) => {
      const m = /^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/.exec(d)
      return m ? [{ weekday: WEEKDAYS.indexOf(m[2]!), nth: Number(m[1] ?? 0) }] : []
    }),
    byMonthDay: numbers(parts.BYMONTHDAY),
    byMonth: numbers(parts.BYMONTH),
    bySetPos: numbers(parts.BYSETPOS),
  }
}

const weekdayOf = (day: number) => new Date(day).getUTCDay()
const monthOf = (day: number) => new Date(day).getUTCMonth() + 1
const range = (from: number, to: number) => Array.from({ length: Math.max(0, Math.round((to - from) / DAY)) }, (_, i) => from + i * DAY)

/** The days of a month (or a year) the rule names: by day of the month, by weekday with its number inside the span, or both. */
function daysIn(from: number, to: number, rule: Rule, fallbackDate: number): number[] {
  const days = range(from, to)
  if (!rule.byMonthDay.length && !rule.byDay.length) return days.filter((d) => new Date(d).getUTCDate() === fallbackDate)
  return days.filter((d) => {
    if (rule.byMonthDay.length) {
      const at = new Date(d)
      const last = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0)).getUTCDate()
      if (!rule.byMonthDay.some((n) => at.getUTCDate() === (n > 0 ? n : last + 1 + n))) return false
    }
    if (!rule.byDay.length) return true
    return rule.byDay.some(({ weekday, nth }) => {
      if (weekdayOf(d) !== weekday) return false
      if (nth === 0) return true
      return nth > 0 ? Math.floor((d - from) / (7 * DAY)) + 1 === nth : Math.floor((to - DAY - d) / (7 * DAY)) + 1 === -nth
    })
  })
}

/** The candidate days of the `n`th period from the item's first day, in order. */
function period(first: number, rule: Rule, n: number): { days: number[]; from: number } {
  const step = n * rule.interval
  const start = new Date(first)
  const inMonths = (days: number[]) => (rule.byMonth.length ? days.filter((d) => rule.byMonth.includes(monthOf(d))) : days)
  if (rule.freq === "DAILY") {
    const day = first + step * DAY
    const ok = (!rule.byDay.length || rule.byDay.some((b) => b.weekday === weekdayOf(day))) && (!rule.byMonthDay.length || daysIn(day, day + DAY, { ...rule, byDay: [] }, 0).length > 0)
    return { from: day, days: ok ? inMonths([day]) : [] }
  }
  if (rule.freq === "WEEKLY") {
    const week = first - ((weekdayOf(first) - rule.weekStart + 7) % 7) * DAY + step * 7 * DAY
    const on = rule.byDay.length ? rule.byDay.map((b) => b.weekday) : [weekdayOf(first)]
    return { from: week, days: inMonths(range(week, week + 7 * DAY).filter((d) => on.includes(weekdayOf(d)))) }
  }
  if (rule.freq === "MONTHLY") {
    const from = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + step, 1)
    const to = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + step + 1, 1)
    return { from, days: inMonths(daysIn(from, to, rule, start.getUTCDate())) }
  }
  const year = start.getUTCFullYear() + step
  const from = Date.UTC(year, 0, 1)
  // "The first Monday" with no month is the first of the year; with months, or a day of the month, it is counted inside each month.
  if (rule.byDay.length && !rule.byMonth.length && !rule.byMonthDay.length) return { from, days: daysIn(from, Date.UTC(year + 1, 0, 1), rule, 0) }
  const months = rule.byMonth.length ? [...rule.byMonth].sort((a, b) => a - b) : rule.byMonthDay.length ? Array.from({ length: 12 }, (_, i) => i + 1) : [start.getUTCMonth() + 1]
  return { from, days: months.flatMap((m) => daysIn(Date.UTC(year, m - 1, 1), Date.UTC(year, m, 1), rule, start.getUTCDate())) }
}

/** Every start of the rule before `before`, the item's own start always the first (it counts toward COUNT). `instantOf` reads a wall-clock start as an instant, for a UTC UNTIL. */
export function occurrences(start: Wall, rule: Rule, before: Wall, instantOf: (wall: Wall) => number = (w) => w): Wall[] {
  const first = Math.floor(start / DAY) * DAY
  const time = start - first
  const past = (wall: Wall) => rule.until !== null && (rule.until.utc ? instantOf(wall) : wall) > rule.until.at
  const out: Wall[] = [start]
  for (let n = 0; n < MAX_PERIODS; n++) {
    const p = period(first, rule, n)
    if (p.from >= before) break
    const picked = rule.bySetPos.length ? p.days.filter((_, i) => rule.bySetPos.includes(i + 1) || rule.bySetPos.includes(i - p.days.length)) : p.days
    for (const day of picked) {
      const wall = day + time
      if (wall <= start) continue
      if (wall >= before || past(wall) || (rule.count !== null && out.length >= rule.count)) return out
      out.push(wall)
    }
  }
  return out
}
