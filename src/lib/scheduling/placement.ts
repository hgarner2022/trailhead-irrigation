/**
 * What a place breaks (docs/plans/2026-11-25-scheduler-design.md section 5.1; the conflict table and words are section 6 of the engine design,
 * docs/plans/2026-11-18-scheduling-engine-design.md). Pure: no database, no clock, no network, so a drag could run it from the loaded week and the server
 * runs it again with the same function. It only reports; it moves, books and sends nothing.
 *
 * A hard problem cannot be forced (a visit that is done; a person not on the schedule). A soft problem is a warning the office may tick past (decision
 * 14); the online offers never break any of them. Time off (`BlockedSpan.off`) is its own rule: "Ryan is off 1:00 to 3:00 pm."
 */
import { TOWN_CENTRES } from "@/components/blocks/day-map-helpers"
import { clock12 } from "@/lib/booking/day-time"
import { DEFAULT_CUTOFF_DAYS, withinCutoffOn } from "@/lib/portal/change-day"
import { inBookableWindow, monthDayWords, windowWords } from "@/lib/services-window"
import { weekdayOf } from "./calendar"
import { DEFAULT_HOURS, driveMinutes, GRID_MINUTES, emptyDayDrive, gap, startOf, type BlockedSpan, type BookedVisit, type OfferLocus, type OfferPerson } from "./offer"
import type { DriveLookup } from "./drive-times"

export type ConflictRule =
  | "visit-closed"
  | "person-off-schedule"
  | "overlap"
  | "time-off"
  | "drive-gap"
  | "over-cap"
  | "outside-hours"
  | "not-working-day"
  | "bookable-dates"
  | "outside-towns"
  | "within-24-hours"
  | "time-passed"

export interface Conflict {
  rule: ConflictRule
  /** the plain words, in the engine design's table */
  words: string
}

export interface PlacementPerson extends OfferPerson {
  name: string
  /** false when the person has no route on the schedule (no truck label) */
  onSchedule?: boolean
}

export interface PlacementInput {
  /** Mountain "YYYY-MM-DD", for the customer's 24-hour window */
  today: string
  person: PlacementPerson
  day: string
  /** "HH:MM"; null is an "Any time" visit, which only the day's rules can break */
  start: string | null
  minutes: number
  kind: string
  place: OfferLocus
  /** the service's name and bookable dates, for "Fall blowout opens Sep 28." */
  service?: { name: string; bookableFrom?: string | null; bookableTo?: string | null }
  /** every booked visit that may share the person's day; the visit being checked is left out by `exceptVisitId` */
  booked: BookedVisit[]
  blocked?: BlockedSpan[]
  exceptVisitId?: string
  /** the visit's own status when it exists: a done, canceled or skipped visit cannot be placed; a Late one (`not-closed`: its day passed, nobody marked it complete) can */
  visitStatus?: string
  /** the visit's customer can change it online (a booked time they chose): warn when the day is inside their 24 hours */
  customerWindow?: boolean
  /** the visit's present day: a move that leaves a day already inside the customer's 24 hours warns too */
  currentDay?: string | null
  /** the saved closed days before a visit the customer may not change it online (Settings › Services, "Changes online"); absent reads the default */
  cutoffDays?: number
  /** the request's clock: today's Mountain day and minute. A start of today earlier than the next step after it has passed */
  now?: { day: string; minutes: number }
  /** minutes between offered starts for this kind (`service.grid` of the offer's inputs); left out is `GRID_MINUTES` */
  grid?: number
  drive?: DriveLookup
}

export interface PlacementResult {
  ok: boolean
  hard: Conflict[]
  soft: Conflict[]
  /** minutes of driving the place adds to the person's day; 0 for a visit with nothing to drive between */
  addedMinutes: number
}

const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const clockOf = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
/** "1:00 to 3:00 pm" (the design's words for time off); two meridiems stay whole: "11:00 am to 1:00 pm". */
const span12 = (from: string, to: string): string => {
  const a = clock12(from)
  const b = clock12(to)
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} to ${b}` : `${a} to ${b}`
}
const round1 = (n: number): number => Math.round(n * 10) / 10

const PLURAL: Record<string, string> = { "turn-on": "turn-ons", inspection: "inspections", blowout: "blowouts", repair: "repairs" }
const capKind = (kind: string): string => (kind in PLURAL ? kind : "other")
/** "6 blowouts", "1 blowout", "3 visits" */
const countWords = (n: number, kind: string): string => (n === 1 ? `1 ${kind === "other" ? "visit" : kind}` : `${n} ${PLURAL[kind] ?? "visits"}`)

/** What a place breaks, in the engine design's words. Hard problems first in `hard`, warnings in `soft`; `ok` is true only with neither. */
export function placementProblems(p: PlacementInput): PlacementResult {
  // A place outside the six towns with no point has no drive to read: it adds none (and says "Outside the six towns.").
  const known = (l: OfferLocus): boolean => Boolean(l.point) || l.town in TOWN_CENTRES
  const measure = p.drive ?? driveMinutes
  const drive: DriveLookup = (a, b) => (known(a) && known(b) ? measure(a, b) : 0)
  const who = p.person.name.split(" ")[0] ?? p.person.name
  const hard: Conflict[] = []
  const soft: Conflict[] = []

  if (p.visitStatus === "completed") hard.push({ rule: "visit-closed", words: "This visit is complete." })
  else if (p.visitStatus === "cancelled") hard.push({ rule: "visit-closed", words: "This visit is canceled." })
  else if (p.visitStatus === "skipped") hard.push({ rule: "visit-closed", words: "This visit is skipped." })
  if (p.person.active === false || p.person.onSchedule === false) hard.push({ rule: "person-off-schedule", words: `${p.person.name} is not on the schedule.` })

  if (!p.person.workingDays.includes(weekdayOf(p.day))) soft.push({ rule: "not-working-day", words: `${who} does not work that day.` })

  const mine = p.booked.filter((v) => v.personId === p.person.id && v.day === p.day && (p.exceptVisitId === undefined || v.id !== p.exceptVisitId))
  const timed = mine.filter((v) => v.start).map((v) => ({ v, start: minutesOf(v.start!), end: minutesOf(v.start!) + v.minutes })).sort((a, b) => a.start - b.start)
  const name = (v: BookedVisit) => v.label || "a visit"

  const step = p.grid ?? GRID_MINUTES
  if (p.start !== null && p.now && p.day === p.now.day && minutesOf(p.start) < Math.ceil(p.now.minutes / step) * step) soft.push({ rule: "time-passed", words: "That time has passed." })
  // An "Any time" visit has no hours to overlap: only a whole day off, or a whole day busy on the Jobber calendar, breaks it.
  const wholeDay = p.start === null ? (p.blocked ?? []).filter((b) => b.personId === p.person.id && b.day === p.day && !b.start && !b.end) : []
  if (wholeDay.some((b) => b.off)) soft.push({ rule: "time-off", words: `${who} is off that day.` })
  else if (wholeDay.length) soft.push({ rule: "overlap", words: `${who} is busy that day.` })
  if (p.start !== null) {
    const hs = minutesOf(p.person.hoursStart ?? DEFAULT_HOURS.start)
    const he = minutesOf(p.person.hoursEnd ?? DEFAULT_HOURS.end)
    const start = minutesOf(p.start)
    const end = start + p.minutes
    if (start < hs) soft.push({ rule: "outside-hours", words: `${who} starts at ${clock12(clockOf(hs))}.` })
    if (end > he) soft.push({ rule: "outside-hours", words: `${who} works until ${clock12(clockOf(he))}.` })
    for (const t of timed) if (start < t.end && t.start < end) soft.push({ rule: "overlap", words: `${who} has ${name(t.v)} at ${clock12(t.v.start!)}.` })
    for (const b of (p.blocked ?? []).filter((x) => x.personId === p.person.id && x.day === p.day)) {
      const from = b.start ? minutesOf(b.start) : 0
      const to = b.end ? minutesOf(b.end) : 24 * 60
      // Time the person set off is its own rule and its own words (design 7.9); a Jobber calendar block is "busy".
      if (start < to && from < end) soft.push(b.off ? { rule: "time-off", words: b.start && b.end ? `${who} is off ${span12(b.start, b.end)}.` : `${who} is off that day.` } : { rule: "overlap", words: b.start && b.end ? `${who} is busy ${clock12(b.start)} to ${clock12(b.end)}.` : `${who} is busy that day.` })
    }
    // The room for the drive is only asked of a place that overlaps nothing: an overlap already says the day is wrong.
    if (!soft.some((c) => c.rule === "overlap")) {
      const prev = [...timed].reverse().find((t) => t.end <= start)
      const next = timed.find((t) => t.start >= end)
      if (prev) {
        const need = gap(drive(prev.v, p.place))
        const have = start - prev.end
        if (have < need) soft.push({ rule: "drive-gap", words: `Needs ${need} minutes after ${name(prev.v)}; there are ${have}.` })
      }
      if (next) {
        const need = gap(drive(p.place, next.v))
        const have = next.start - end
        if (have < need) soft.push({ rule: "drive-gap", words: `Needs ${need} minutes before ${name(next.v)}; there are ${have}.` })
      }
    }
  }

  const kind = capKind(p.kind)
  const cap = p.person.capsByKind[kind]
  if (cap !== undefined) {
    const have = mine.filter((v) => v.kind !== undefined && capKind(v.kind) === kind).length
    if (have >= cap) soft.push({ rule: "over-cap", words: `${who} has ${countWords(have, kind)} that day.` })
  }

  if (p.service && !inBookableWindow(p.service, p.day)) {
    // before the season: "Fall blowout opens Sep 28."; after it has closed: its dates
    const from = p.service.bookableFrom
    const to = p.service.bookableTo
    const after = Boolean(from && to && from <= to && p.day.slice(5, 10) > to)
    soft.push({ rule: "bookable-dates", words: from && !after ? `${p.service.name} opens ${monthDayWords(from)}.` : `${p.service.name} days are ${windowWords(p.service)}.` })
  }
  if (!(p.place.town in TOWN_CENTRES)) soft.push({ rule: "outside-towns", words: "Outside the six cities." })
  if (p.customerWindow && (withinCutoffOn(p.day, p.today, p.cutoffDays) || withinCutoffOn(p.currentDay, p.today, p.cutoffDays)))
    soft.push({ rule: "within-24-hours", words: (p.cutoffDays ?? DEFAULT_CUTOFF_DAYS) === DEFAULT_CUTOFF_DAYS ? "This is inside the customer's 24-hour window, so they can no longer change the day online." : "This is inside the customer's closed days, so they can no longer change the day online." })

  // Added drive: between the two timed neighbours, one-sided next to one, the nearest stop when the day has only Any time visits, the round trip from the start point on an empty day.
  let added = 0
  if (p.start === null) {
    added = mine.length ? Math.min(...mine.map((v) => drive(v, p.place))) : emptyDayDrive(p.place, drive, startOf(p.person))
  } else {
    const start = minutesOf(p.start)
    const end = start + p.minutes
    const prev = [...timed].reverse().find((t) => t.end <= start)
    const next = timed.find((t) => t.start >= end)
    if (prev && next) added = drive(prev.v, p.place) + drive(p.place, next.v) - drive(prev.v, next.v)
    else if (prev || next) added = drive((prev ?? next)!.v, p.place)
    else if (mine.length) added = Math.min(...mine.map((v) => drive(v, p.place)))
    else added = emptyDayDrive(p.place, drive, startOf(p.person))
  }
  return { ok: hard.length === 0 && soft.length === 0, hard, soft, addedMinutes: round1(Math.max(0, added)) }
}
