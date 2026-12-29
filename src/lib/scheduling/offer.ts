/**
 * The offer rule (docs/plans/2026-11-18-scheduling-engine-design.md, section 4), pure: no database, no clock, no network. Given
 * what a customer asks for, where they live and what is already booked, it answers the soonest open days, each with the open
 * start times of that day. Every slot carries the one score of `score.ts` (soonness plus added drive; an empty day adds the round trip from
 * the start point) and the days inside the soon range are ranked by their best score; nearness tiers stay as the office's labels. A day is open when some person who works it has a gap of the service's length inside their hours, with the
 * drive cushion `gap(drive)` to the timed visits on either side, under their cap for the kind. Untimed ("Any time") visits
 * take minutes from the day without a place in it. Drive time is the straight line at 1.95 minutes a kilometre between two
 * points, or between the two town centres when either has no point.
 */
import { TOWN_CENTRES } from "@/components/blocks/day-map-helpers"
import type { Town, Weekday } from "@/lib/admin/types"
import { inBookableWindow } from "@/lib/services-window"
import { addDays, weekdayOf } from "./calendar"
import type { DriveLookup } from "./drive-times"
import { haversine, type LatLng } from "./order"
import { EARLY_COST, scoreSlot, startIndexOf } from "./score"

/** Slots start every 30 minutes from the person's first hour, unless the service's kind has its own step (`settings.startEvery`, handed in as `service.grid`). */
export const GRID_MINUTES = 30
/** Days looked at for a service with no dates, and the most for one with dates. */
export const HORIZON_DAYS = 56
const DATED_HORIZON_DAYS = 400
/** The soonest open days the rule ranks; `count` of them are offered. */
export const SOON = 5
export const SHOWN = 3
/** Within this many minutes' drive a stop is close (tier 1); fixed in code, no setting. */
export const NEAR_MINUTES = 10
/** Minutes a kilometre: 1.3 road factor at 40 km/h. */
export const MINUTES_PER_KM = 1.95
export const DEFAULT_HOURS = { start: "09:00", end: "17:00" } as const

export type Tier = 0 | 1 | 2

export interface OfferLocus {
  town: Town
  point?: LatLng | null
}

export interface OfferPerson {
  id: string
  workingDays: Weekday[]
  /** "HH:MM"; null reads as 09:00 */
  hoursStart?: string | null
  hoursEnd?: string | null
  /** the typed count per capacity kind, a ceiling only; a kind not listed has no ceiling */
  capsByKind: Partial<Record<string, number>>
  active?: boolean
  /** the days this person works the season, "YYYY-MM-DD" inclusive; open ended when missing */
  from?: string | null
  to?: string | null
  /** where this person's day starts from (Settings, People, Start point); `START_POINT` when missing or not looked up yet */
  start?: OfferLocus | null
}

export interface BookedVisit extends OfferLocus {
  personId: string
  day: string
  /** "HH:MM"; null or missing is an "Any time" visit, busy time without a place in the day */
  start?: string | null
  minutes: number
  /** the visit's kind, for the cap; missing counts toward no cap */
  kind?: string
  /** the visit's id and street, for the words of a placement problem ("Ryan has Briggs St at 3:00 pm."); office reads only */
  id?: string
  label?: string | null
}

export interface BlockedSpan {
  personId: string
  day: string
  /** "HH:MM"; both missing blocks the whole day */
  start?: string | null
  end?: string | null
  /** time the person set off (Settings, People), as opposed to a Jobber calendar block: a placement reads it as "Ryan is off 1:00 to 3:00 pm." */
  off?: boolean
}

export interface OfferInputs {
  /** Mountain "YYYY-MM-DD"; tomorrow is the first day offered */
  today: string
  /** the first day a customer may be offered (the notice a booking needs, `settings.bookingNotice`), when that is later than tomorrow; left out for the office, which is never held to it */
  firstDay?: string
  service: { minutes: number; kind: string; bookableFrom?: string | null; bookableTo?: string | null; /** minutes between offered starts for this kind; left out is `GRID_MINUTES` */ grid?: number }
  property: OfferLocus
  people: OfferPerson[]
  booked: BookedVisit[]
  blocked: BlockedSpan[]
  /** how many days to offer, default 3 */
  count?: number
  /** 0 is the soonest five days; 1 the next five, ranked the same way */
  page?: number
  /** days never offered (a visit's present day when it is being moved) */
  excludeDays?: string[]
  /** drive minutes between two places, from a `DriveTimes` (`buildDrive`); the straight-line estimate when missing */
  drive?: DriveLookup
  /** the drive minutes are the estimate, not road times; carried to the office list */
  estimated?: boolean
}

export interface OfferSlot {
  start: string
  end: string
  personId: string
  /** minutes of drive this slot adds to the person's day */
  added: number
  /** "Next to another Erie visit." and the like; never a name or an address. Office reads only */
  label: string | null
  /** half hours from the start of the person's day (rounded, whatever the step), the score's tie-breaker */
  startIndex: number
  /** the one score of section 2.2 of the scheduler design (lower is better), set once the day's open-day index is known */
  score: number
  /** exactly one slot across the offered days carries this: the lowest score (ties: earlier day, earlier start, lower person id) */
  recommended: boolean
}

export interface Offer {
  day: string
  label: string | null
  tier: Tier
  /** the one day to preselect; the customer still taps */
  best: boolean
  /** stops already on this day in the customer's town, and the drive minutes to the nearest stop (null: none) */
  same: number
  near: number | null
  /** least added drive first, then earliest */
  slots: OfferSlot[]
}

const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const clock = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
const ceil5 = (n: number): number => Math.ceil(n / 5) * 5

/** The room two visits need between them for a drive of `d` minutes: a 25 percent cushion, never under 10. */
export const gap = (d: number): number => Math.max(10, ceil5(1.25 * d))

const centre = (town: Town): LatLng => ({ lat: TOWN_CENTRES[town][1], lng: TOWN_CENTRES[town][0] })

/**
 * Where a person's day starts from when they have no start point of their own (Settings, People, "Start point", not set or not looked up yet): the
 * centre of Erie, the one place the code already treated as home. Behaviour is unchanged until someone sets one.
 */
export const START_POINT: OfferLocus = { town: "Erie", point: centre("Erie") }

/** The town whose centre is nearest a point: the town a start point reads as when the other place has no point of its own. */
export function nearestTown(point: LatLng): Town {
  let best: Town = "Erie"
  let d = Infinity
  for (const town of Object.keys(TOWN_CENTRES) as Town[]) {
    const x = haversine(point, centre(town))
    if (x < d) {
      d = x
      best = town
    }
  }
  return best
}

/** A person's own start point from its stored pair (`person.start_lat`, `start_lng`), or null when it has none: readers fall back to `START_POINT`. */
export function personStart(p: { startLat?: number | null; startLng?: number | null }): OfferLocus | null {
  if (p.startLat === null || p.startLat === undefined || p.startLng === null || p.startLng === undefined) return null
  const point = { lat: p.startLat, lng: p.startLng }
  return { town: nearestTown(point), point }
}

/** Where a person's day starts: their own start point, else `START_POINT`. */
export const startOf = (person?: Pick<OfferPerson, "start"> | null): OfferLocus => person?.start ?? START_POINT

/**
 * EMPTY_DAY_DRIVE (scheduler design 2.2): a day with nothing booked for a person is not free. Its added drive is the round trip from the person's start point
 * to the customer, so a Longmont customer is not pulled to an empty Monday when a Wednesday already goes through Longmont. `start` is that person's
 * (`startOf`); left out, the Erie fallback.
 */
export const emptyDayDrive = (property: OfferLocus, drive: DriveLookup = driveMinutes, start: OfferLocus = START_POINT): number => 2 * drive(start, property)

/** Drive minutes between two places: the straight line between their points, else between their town centres (zero inside one town). */
export function driveMinutes(a: OfferLocus, b: OfferLocus): number {
  if (a.point && b.point) return haversine(a.point, b.point) * MINUTES_PER_KM
  if (a.town === b.town) return 0
  return haversine(centre(a.town), centre(b.town)) * MINUTES_PER_KM
}

/** Capacity kinds: the four with a typed count, everything else "other". */
const capacityKind = (kind: string): string => (kind === "turn-on" || kind === "inspection" || kind === "blowout" || kind === "repair" ? kind : "other")

const round1 = (n: number): number => Math.round(n * 10) / 10

interface Timed {
  start: number
  end: number
  at: OfferLocus
}

/** Open slots of one person on one day, each with the added drive and the neighbour that set it. Pure. */
function personSlots(input: OfferInputs, person: OfferPerson, day: string, mine: BookedVisit[], blocked: BlockedSpan[]): OfferSlot[] {
  const drive = input.drive ?? driveMinutes
  const minutes = input.service.minutes
  const dayStart = minutesOf(person.hoursStart ?? DEFAULT_HOURS.start)
  const dayEnd = minutesOf(person.hoursEnd ?? DEFAULT_HOURS.end)
  const kind = capacityKind(input.service.kind)
  const cap = person.capsByKind[kind]
  if (cap !== undefined && mine.filter((v) => v.kind !== undefined && capacityKind(v.kind) === kind).length >= cap) return []

  const spans: [number, number][] = blocked.map((b) => [b.start ? minutesOf(b.start) : 0, b.end ? minutesOf(b.end) : 24 * 60])
  const timed: Timed[] = mine.filter((v) => v.start).map((v) => ({ start: minutesOf(v.start!), end: minutesOf(v.start!) + v.minutes, at: v })).sort((a, b) => a.start - b.start)
  const untimedMinutes = mine.filter((v) => !v.start).reduce((sum, v) => sum + v.minutes, 0)
  const timedMinutes = timed.reduce((sum, t) => sum + (t.end - t.start), 0)
  // Blocked time counts once, clipped to the person's hours.
  const merged: [number, number][] = []
  for (const [a, z] of [...spans].sort((x, y) => x[0] - y[0])) {
    const lo = Math.max(a, dayStart)
    const hi = Math.min(z, dayEnd)
    if (hi <= lo) continue
    const last = merged.at(-1)
    if (last && lo <= last[1]) last[1] = Math.max(last[1], hi)
    else merged.push([lo, hi])
  }
  const blockedMinutes = merged.reduce((sum, [a, z]) => sum + (z - a), 0)
  const freeAfterSlot = dayEnd - dayStart - blockedMinutes - timedMinutes - untimedMinutes - minutes
  if (freeAfterSlot < 0) return []

  const stops: OfferLocus[] = mine.map((v) => v)
  const out: OfferSlot[] = []
  const step = input.service.grid ?? GRID_MINUTES
  for (let start = dayStart; start + minutes <= dayEnd; start += step) {
    const end = start + minutes
    if (spans.some(([a, z]) => start < z && end > a)) continue
    if (timed.some((t) => start < t.end && end > t.start)) continue
    const prev = [...timed].reverse().find((t) => t.end <= start)
    const next = timed.find((t) => t.start >= end)
    const toPrev = prev ? drive(prev.at, input.property) : null
    const toNext = next ? drive(input.property, next.at) : null
    if (prev && prev.end + gap(toPrev!) > start) continue
    if (next && end + gap(toNext!) > next.start) continue
    let added: number
    let nearest: { at: OfferLocus; d: number } | null = null
    if (prev && next) {
      // toPrev and toNext are customer pairs (road times when Mapbox answered); prev to next is always the straight-line estimate, so the mix can read a little high or, rarely, below zero: the clamp at 0 below keeps it honest
      added = toPrev! + toNext! - drive(prev.at, next.at)
      nearest = toPrev! <= toNext! ? { at: prev.at, d: toPrev! } : { at: next.at, d: toNext! }
    } else if (prev || next) {
      added = (prev ? toPrev : toNext)!
      nearest = { at: (prev ?? next)!.at, d: added }
    } else if (stops.length) {
      for (const s of stops) {
        const d = drive(s, input.property)
        if (!nearest || d < nearest.d) nearest = { at: s, d }
      }
      added = nearest!.d
    } else {
      // nothing booked for this person today: the round trip from THEIR start point, not zero
      added = emptyDayDrive(input.property, drive, startOf(person))
    }
    const label = nearest ? (nearest.at.town === input.property.town ? `Next to another ${input.property.town} visit.` : nearest.d <= NEAR_MINUTES ? "Close to another visit." : null) : null
    out.push({ start: clock(start), end: clock(end), personId: person.id, added: round1(Math.max(0, added)), label, startIndex: startIndexOf(clock(start), person.hoursStart ?? DEFAULT_HOURS.start), score: 0, recommended: false })
  }
  return out
}

/** Every open slot of the day across people: per start, the person already working that day, then least added, then the first listed. */
function daySlots(input: OfferInputs, day: string): OfferSlot[] {
  const weekday = weekdayOf(day)
  const byStart = new Map<string, { slot: OfferSlot; working: boolean; order: number }>()
  input.people.forEach((person, order) => {
    if (person.active === false || !person.workingDays.includes(weekday)) return
    if ((person.from && day < person.from) || (person.to && day > person.to)) return
    const mine = input.booked.filter((v) => v.personId === person.id && v.day === day)
    const blocked = input.blocked.filter((b) => b.personId === person.id && b.day === day)
    for (const slot of personSlots(input, person, day, mine, blocked)) {
      const have = byStart.get(slot.start)
      const working = mine.length > 0
      const better = !have || (working && !have.working) || (working === have.working && (slot.added < have.slot.added || (slot.added === have.slot.added && order < have.order)))
      if (better) byStart.set(slot.start, { slot, working, order })
    }
  })
  // least added drive first, then the earlier start (the score's own order, before the day's index is known)
  return [...byStart.values()].map((x) => x.slot).sort((a, b) => a.added + EARLY_COST * a.startIndex - (b.added + EARLY_COST * b.startIndex) || a.start.localeCompare(b.start) || a.personId.localeCompare(b.personId))
}

export interface Open {
  day: string
  /** open working days before this one: 0 for the soonest open day */
  dayIndex: number
  slots: OfferSlot[]
  same: number
  near: number | null
  tier: Tier
}

const tierOf = (same: number, near: number | null): Tier => (same > 0 ? 0 : near !== null && near <= NEAR_MINUTES ? 1 : 2)

/** Every open day from tomorrow, soonest first, until `need` are found; the days a screen or a check reads, before any ranking. */
export function openDaysFor(input: OfferInputs, need: number): Open[] {
  const drive = input.drive ?? driveMinutes
  const dated = Boolean(input.service.bookableFrom || input.service.bookableTo)
  const tomorrow = addDays(input.today, 1)
  const first = input.firstDay && input.firstDay > tomorrow ? input.firstDay : tomorrow
  const horizon = dated ? DATED_HORIZON_DAYS : HORIZON_DAYS
  const open: Open[] = []
  // A service with dates is offered through its next run of dates and no further (LAST is `bookable_to`).
  let entered = false
  for (let i = 0; i < horizon && open.length < need; i++) {
    const day = addDays(first, i)
    if (!inBookableWindow(input.service, day)) {
      if (entered) break
      continue
    }
    entered = true
    if (input.excludeDays?.includes(day)) continue
    const found = daySlots(input, day)
    if (!found.length) continue
    // The day's index counts open working days, so a weekend or a closed day costs nothing; the score reads it (scheduler design 2.2).
    const dayIndex = open.length
    const slots = found.map((x) => ({ ...x, score: scoreSlot({ openDayIndex: dayIndex, addedMinutes: x.added, startIndex: x.startIndex, repair: input.service.kind === "repair" }) })).sort(bySlotScore)
    const here = input.booked.filter((v) => v.day === day)
    const same = here.filter((v) => v.town === input.property.town).length
    const near = here.length ? Math.min(...here.map((v) => drive(v, input.property))) : null
    open.push({ day, dayIndex, slots, same, near, tier: tierOf(same, near) })
  }
  return open
}

/** Lowest score first; ties: earlier start, lower person id. */
const bySlotScore = (a: OfferSlot, b: OfferSlot): number => a.score - b.score || a.start.localeCompare(b.start) || a.personId.localeCompare(b.personId)

/** The one slot with the lowest score across days; ties: earlier day, earlier start, lower person id. Null when there are none. */
export function lowestScore<T extends { day: string; slot: Pick<OfferSlot, "score" | "start" | "personId"> }>(rows: readonly T[]): T | null {
  let best: T | null = null
  for (const r of rows) {
    if (!best || r.slot.score < best.slot.score || (r.slot.score === best.slot.score && (r.day < best.day || (r.day === best.day && (r.slot.start < best.slot.start || (r.slot.start === best.slot.start && r.slot.personId < best.slot.personId)))))) best = r
  }
  return best
}

/**
 * The offers for one booking: up to `count` days chosen from the soonest five open days, ranked by nearness inside them, sorted
 * by date, one marked `best`. A repair is always offered the earliest open day first. Nothing open returns nothing.
 */
export function offerFor(input: OfferInputs): Offer[] {
  const count = Math.max(1, input.count ?? SHOWN)
  const page = Math.max(0, input.page ?? 0)
  const soonSize = Math.max(SOON, count)
  const need = soonSize * (page + 1)
  const open = openDaysFor(input, need)
  const soon = open.slice(page * soonSize, (page + 1) * soonSize)
  // Ranked by each day's best score (scheduler design 2.4), not by nearness tier; the tier stays as the office's label.
  const bestOf = (o: Open): number => o.slots[0]!.score
  const rank = [...soon].sort((a, b) => bestOf(a) - bestOf(b) || a.day.localeCompare(b.day))
  const repairFirst = input.service.kind === "repair" && page === 0 && soon[0]
  const chosen = repairFirst ? [soon[0]!, ...rank.filter((o) => o !== soon[0])].slice(0, count) : rank.slice(0, count)
  const soonest = page === 0 ? soon[0] : undefined
  // Exactly one slot across the offered days is Recommended: the lowest score (ties: earlier day, earlier start, lower person id).
  const winner = lowestScore(chosen.flatMap((o) => o.slots.map((slot) => ({ day: o.day, slot }))))
  return chosen
    .map((o): Offer => ({
      day: o.day,
      tier: o.tier,
      best: winner?.day === o.day,
      same: o.same,
      near: o.near === null ? null : round1(o.near),
      slots: o.slots.map((x) => ({ ...x, recommended: winner?.day === o.day && winner.slot.start === x.start && winner.slot.personId === x.personId })),
      label:
        repairFirst && o === soon[0] ? "Soonest we can come."
        : o.tier === 0 ? `We're already in ${input.property.town} that day.`
        : o.tier === 1 ? "We're close by that day."
        : o === soonest ? (input.service.kind === "repair" ? "Soonest we can come." : "Soonest open day.")
        : null,
    }))
    .sort((a, b) => a.day.localeCompare(b.day))
}
