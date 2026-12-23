import { zonedToUtc } from "@/lib/admin/calendar"
import { occurrences, parseRule, type Wall } from "./recurrence"

/**
 * A small iCalendar reader for Jobber's calendar subscription feed: just the
 * VEVENT fields busy time needs (UID, DTSTART, DTEND or DURATION, SUMMARY,
 * STATUS, and the repeat fields). It handles line folding, escaped text, `Z`,
 * floating and `TZID` times and all-day dates. An item that repeats (RRULE,
 * RDATE) becomes one event per occurrence inside a window (`recurrence.ts`),
 * less its EXDATEs and with each changed or cancelled occurrence
 * (RECURRENCE-ID) in place of the one it replaces. Pure, so it runs anywhere.
 */

export interface FeedEvent {
  uid: string
  title: string
  /** An all-day event: `startDay` to `endDay` (exclusive), no clock times. */
  allDay: boolean
  /** UTC instants for timed events; for all-day events the Mountain-free day bounds are in `startDay`/`endDay`. */
  start: Date | null
  end: Date | null
  startDay: string | null
  endDay: string | null
  /** which occurrence of an item that repeats this is (its original start, `20270503T090000`); left out for an item that does not repeat */
  occurrence?: string
}

/** The Mountain days between which an item that repeats is written out, both inclusive. */
export interface FeedWindow { from: string; to: string }

/** Undo RFC 5545 line folding and split into lines. */
function unfold(text: string): string[] {
  const out: string[] = []
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    if ((raw.startsWith(" ") || raw.startsWith("\t")) && out.length) out[out.length - 1] += raw.slice(1)
    else out.push(raw)
  }
  return out
}

interface Prop { name: string; params: Record<string, string>; value: string }

function parseLine(line: string): Prop | null {
  let inQuote = false
  let colon = -1
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') inQuote = !inQuote
    else if (line[i] === ":" && !inQuote) { colon = i; break }
  }
  if (colon < 1) return null
  const [name, ...rest] = line.slice(0, colon).split(";")
  const params: Record<string, string> = {}
  for (const part of rest) {
    const eq = part.indexOf("=")
    if (eq > 0) params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, "")
  }
  return { name: name!.toUpperCase(), params, value: line.slice(colon + 1) }
}

const unescapeText = (v: string) => v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim()

function validZone(tz: string | undefined): string | undefined {
  if (!tz) return undefined
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return tz } catch { return undefined }
}

/** A date or a date and time as the feed wrote it: the wall clock reading (held as a UTC number, so day arithmetic never meets a clock change) and the zone it is read in. */
interface When { wall: Wall; dateOnly: boolean; zone: string }

/** Parse one DTSTART, DTEND, EXDATE, RDATE or RECURRENCE-ID value: a date, a UTC time, or a wall-clock time in TZID (or `defaultZone` when floating). */
function parseWhen(value: string, params: Record<string, string>, defaultZone: string): When | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim())
  if (!m) return null
  const [, y, mo, d, h, mi, s, z] = m
  return { wall: Date.UTC(+y!, +mo! - 1, +d!, +(h ?? 0), +(mi ?? 0), +(s ?? 0)), dateOnly: h === undefined, zone: z ? "UTC" : (validZone(params.TZID) ?? defaultZone) }
}

/** The instant a wall clock reading names in its zone. */
function instantOf(wall: Wall, zone: string): Date {
  const w = new Date(wall)
  if (zone === "UTC") return w
  return zonedToUtc(w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate(), w.getUTCHours(), w.getUTCMinutes(), w.getUTCSeconds(), zone)
}

const DAY_MS = 86_400_000
const dayOfWall = (wall: Wall) => new Date(wall).toISOString().slice(0, 10)
const wallOfDay = (day: string): Wall => Date.parse(`${day}T00:00:00Z`)
/** `20270503T090000`, or `20270503` for a whole day. */
const stamp = (wall: Wall, dateOnly: boolean) => new Date(wall).toISOString().replace(/[-:]/g, "").slice(0, dateOnly ? 8 : 15)

function parseDuration(v: string): number | null {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim())
  if (!m) return null
  const ms = (+(m[2] ?? 0) * 7 * 86400 + +(m[3] ?? 0) * 86400 + +(m[4] ?? 0) * 3600 + +(m[5] ?? 0) * 60 + +(m[6] ?? 0)) * 1000
  return m[1] === "-" ? -ms : ms
}

/** How far back and ahead an item that repeats is written out when no window is given: two weeks back, a little past the offer rule's own 400 days ahead. */
const DEFAULT_BACK = 14
const DEFAULT_AHEAD = 420
export const feedWindow = (now: Date): FeedWindow => ({ from: dayOfWall(now.getTime() - DEFAULT_BACK * DAY_MS), to: dayOfWall(now.getTime() + DEFAULT_AHEAD * DAY_MS) })

/**
 * Every event of an .ics document with a UID and a start that is not cancelled; an event without an end lasts an hour (a day when all-day). An item that repeats is one event per
 * occurrence that touches `window`.
 */
export function parseIcs(text: string, defaultZone = "America/Denver", window: FeedWindow = feedWindow(new Date())): FeedEvent[] {
  const items: Item[] = []
  let current: Prop[] | null = null
  // A component inside an event (an alarm) has its own DURATION and the like: its lines are not the event's.
  let nested = 0
  for (const line of unfold(text)) {
    const upper = line.trim().toUpperCase()
    if (upper === "BEGIN:VEVENT") { current = []; nested = 0; continue }
    if (upper === "END:VEVENT") {
      if (current) { const item = toItem(current, defaultZone); if (item) items.push(item) }
      current = null
      continue
    }
    if (!current) continue
    if (upper.startsWith("BEGIN:")) { nested++; continue }
    if (upper.startsWith("END:")) { nested = Math.max(0, nested - 1); continue }
    if (nested) continue
    const p = parseLine(line)
    if (p) current.push(p)
  }
  // The changed and cancelled occurrences of each repeating item, by its UID: the original start each one stands in for.
  const replaced = new Map<string, When[]>()
  for (const i of items) if (i.recurrenceId) replaced.set(i.uid, [...(replaced.get(i.uid) ?? []), i.recurrenceId])
  return items.flatMap((i) => (i.cancelled ? [] : eventsOf(i, replaced.get(i.uid) ?? [], window)))
}

/** One VEVENT as read, before its repeats are written out. */
interface Item {
  uid: string
  title: string
  cancelled: boolean
  start: When
  /** how long it runs on the wall clock, in ms */
  length: number
  rule: string | null
  exclude: When[]
  extra: When[]
  recurrenceId: When | null
}

function toItem(props: Prop[], defaultZone: string): Item | null {
  const get = (n: string) => props.find((p) => p.name === n)
  const list = (n: string): When[] => props.filter((p) => p.name === n).flatMap((p) => p.value.split(",").flatMap((v) => parseWhen(v.split("/")[0]!, p.params, defaultZone) ?? []))
  const uid = get("UID")?.value.trim()
  const dtstart = get("DTSTART")
  const start = dtstart && parseWhen(dtstart.value, dtstart.params, defaultZone)
  if (!uid || !start) return null
  const dtend = get("DTEND")
  const end = dtend ? parseWhen(dtend.value, dtend.params, defaultZone) : null
  const duration = get("DURATION") ? parseDuration(get("DURATION")!.value) : null
  // An end in another zone than the start is measured between the two instants; in the same zone, on the wall clock, so 8 to 5 stays 8 to 5 across a clock change.
  let length = end ? (end.zone === start.zone || start.dateOnly ? end.wall - start.wall : instantOf(end.wall, end.zone).getTime() - instantOf(start.wall, start.zone).getTime()) : (duration ?? 0)
  if (start.dateOnly) length = Math.max(DAY_MS, Math.ceil(length / DAY_MS) * DAY_MS)
  else if (length <= 0) length = 3_600_000
  const recurrence = get("RECURRENCE-ID")
  return {
    uid, start, length,
    title: unescapeText(get("SUMMARY")?.value ?? "") || "Busy",
    cancelled: get("STATUS")?.value.trim().toUpperCase() === "CANCELLED",
    rule: get("RRULE")?.value ?? null,
    exclude: list("EXDATE"),
    extra: list("RDATE"),
    recurrenceId: recurrence ? parseWhen(recurrence.value, recurrence.params, defaultZone) : null,
  }
}

function eventAt(item: Item, wall: Wall, occurrence?: string): FeedEvent {
  const base = { uid: item.uid, title: item.title, ...(occurrence ? { occurrence } : {}) }
  if (item.start.dateOnly) return { ...base, allDay: true, start: null, end: null, startDay: dayOfWall(wall), endDay: dayOfWall(wall + item.length) }
  return { ...base, allDay: false, start: instantOf(wall, item.start.zone), end: instantOf(wall + item.length, item.start.zone), startDay: null, endDay: null }
}

function eventsOf(item: Item, replaced: When[], window: FeedWindow): FeedEvent[] {
  if (item.recurrenceId) return [eventAt(item, item.start.wall, stamp(item.recurrenceId.wall, item.recurrenceId.dateOnly))]
  const { start } = item
  if (!item.rule && item.extra.length === 0) return [eventAt(item, start.wall)]
  const from = wallOfDay(window.from) - item.length
  const to = wallOfDay(window.to) + DAY_MS
  const rule = item.rule ? parseRule(item.rule) : null
  // A rule's last day in UTC is read on the item's own clock, the one its occurrences are counted on.
  const walls = new Set<Wall>(rule ? occurrences(start.wall, rule, to, (wall) => instantOf(wall, start.zone).getTime()) : [start.wall])
  const sameClock = (w: When): Wall => (w.dateOnly || w.zone === start.zone ? w.wall : wallIn(instantOf(w.wall, w.zone), start.zone))
  for (const w of item.extra) walls.add(start.dateOnly ? wallOfDay(dayOfWall(w.wall)) : sameClock(w))
  for (const w of [...item.exclude, ...replaced]) {
    // a date on its own takes away the whole day's occurrence
    if (w.dateOnly || start.dateOnly) { for (const x of [...walls]) if (dayOfWall(x) === dayOfWall(w.wall)) walls.delete(x) } else walls.delete(sameClock(w))
  }
  return [...walls].filter((w) => w > from && w < to).sort((a, b) => a - b).map((w) => eventAt(item, w, stamp(w, start.dateOnly)))
}

/** The wall clock reading of an instant in a zone. */
function wallIn(at: Date, zone: string): Wall {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at).map((x) => [x.type, x.value]))
  return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second))
}
