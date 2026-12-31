import "server-only"
import { and, asc, eq, gt, gte, lte, notInArray } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { routePeople, type PersonRow } from "@/api/v1/people/handlers"
import { loadBlocks, refreshStaleFeeds } from "@/lib/jobber-feed"
import { closedDaysBetween, firstBookableDay } from "@/lib/settings/scheduling"
import { loadSchedulingRules } from "@/lib/settings/server/scheduling"
import { spansOfTimeOff } from "../time-off"
import { loadTimeOff, spanOf } from "./time-off"
import type { Town, VisitKind } from "@/lib/admin/types"
import { addDays } from "../calendar"
import { buildDrive, estimateDriveTimes, pruneLoci, type DriveTimes } from "../drive-times"
import { driveTimesFor } from "./mapbox"
import { offerFor, openDaysFor, personStart, startOf, type BlockedSpan, type BookedVisit, type Offer, type OfferInputs, type OfferLocus,type OfferPerson, type Open } from "../offer"
import { defaultMinutes, TIME_ZONE } from "../types"
import { SEASON_KINDS, type SeasonKind, type SeasonTiming } from "@/lib/settings/season-windows"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"

/** What a booking asks the rule: the kind and town, where the customer is, and the visit (if any) that must not count against itself. */
export interface OfferRequest {
  organizationId: string
  kind: string
  town: Town
  point?: { lat: number; lng: number } | null
  /** zones, to pick the service band whose length and dates apply */
  zones?: number
  /** a service by key, over the kind and zones */
  serviceKey?: string
  /** the visit being moved or placed: its own booking leaves the day, and its property and length are the defaults */
  visitId?: string
  /**
   * the technician asking (`ownPersonId`): the rule runs over their day alone. Filtering its answer is not enough, since it keeps one person per start and theirs would be lost to a colleague's.
   */
  onlyPersonId?: string
  /** a pass for a later season starts on January 1 of it */
  season?: number
  /**
   * a customer booking one turn-on, inspection or blowout (the booking form, its holds and `bookings.create`): a service with no dates of its own is held to its season's window, the
   * same days the form offers it (`singleRange` in src/lib/booking/pass-entry.ts), instead of the 56 days ahead an undated service gets. Without it the form offered a fall blowout on
   * October 1 and the booking refused the day it had offered.
   */
  seasonWindow?: boolean
  today: string
  /**
   * Today's Mountain day when a customer asks (a customer, a one-visit link, the public booking form or checkout): their first day is the saved notice after it. Null for the office,
   * which is never held to the notice. Every caller says which, so no new customer path can forget it (`noticeFrom` in src/api/v1/schedule/offers.ts).
   */
  noticeFrom: string | null
  /** days never offered (the visit's present day) */
  excludeDays?: string[]
  count?: number
  page?: number
  /**
   * who is asking (`holderOf`): a slot another caller is holding (`slot_hold`, not expired at `now`) is busy time in the offer, the caller's own holds are not. Left out, every live hold counts as busy.
   */
  holder?: string
  /** the instant holds are read at; the clock when left out */
  now?: Date
  /**
   * a Season Pass visit's Preference as its first and last day (YYYY-MM-DD): the offer is held to those days instead of the service's whole window. The caller hands only a span that lies inside the
   * window and has not passed.
   */
  within?: { from: string; to: string }
  /** places taken earlier in the same answer (`schedule.suggest` recommends one time per visit and never the same time twice): booked time the database does not hold yet */
  alsoBooked?: BookedVisit[]
  /** where drive minutes come from; the straight-line estimate when left out. A road-time provider with the estimate as its fallback is handed in here, no caller changes */
  driveTimes?: DriveTimes
  /** the visit's own row (`visitId`), when the caller has already read it: its length, its yard's point and zones. Left out, it is read here; null says the visit has none. */
  own?: OwnVisit | null
}

/** What the rule reads of the visit being placed: its length and its yard. */
export interface OwnVisit {
  minutes: number | null
  lat: number | null
  lng: number | null
  zones: number | null
}

/** Most distinct places the loader asks `DriveTimes` about at once; past it the rule reads the estimate inline (still marked estimated). */
const MAX_DRIVE_PLACES = 400

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`

/** The Mountain day and minute of an instant. */
function mountainParts(iso: string): { day: string; minute: number } {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso))
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) }
}

/** A Jobber calendar block as the busy spans of each Mountain day it touches; a day covered from midnight to midnight is a whole day, with no start and no end. */
export function spansOfBlock(b: { personId: string; startAt: string; endAt: string }): BlockedSpan[] {
  const a = mountainParts(b.startAt)
  const z = mountainParts(b.endAt)
  const out: BlockedSpan[] = []
  for (let day = a.day; day <= z.day; day = addDays(day, 1)) {
    const from = day === a.day ? a.minute : 0
    const to = day === z.day ? z.minute : 24 * 60
    if (from === 0 && to === 24 * 60) out.push({ personId: b.personId, day })
    else if (to > from) out.push({ personId: b.personId, day, start: clock(from), end: clock(to) })
  }
  return out
}

type ServiceRow = typeof s.service.$inferSelect

/** The organization's active services, in key order: what `pickService` chooses from. */
const activeServices = (db: Database, organizationId: string): Promise<ServiceRow[]> =>
  db.select().from(s.service).where(and(eq(s.service.organizationId, organizationId), eq(s.service.active, true))).orderBy(asc(s.service.key))

/** The service whose length and dates apply, from the active rows: the key asked for, else the one of the kind whose zone band holds `zones`, bookable ones first. Pure. */
export function pickService(rows: readonly ServiceRow[], req: Pick<OfferRequest, "kind" | "zones" | "serviceKey">): ServiceRow | undefined {
  if (req.serviceKey) return rows.find((r) => r.key === req.serviceKey)
  const ofKind = rows.filter((r) => r.kind === req.kind).sort((a, b) => Number(b.bookable) - Number(a.bookable) || a.slotMinutes - b.slotMinutes)
  const banded = req.zones === undefined ? undefined : ofKind.find((r) => (!r.minZones || req.zones! >= r.minZones) && (!r.maxZones || req.zones! <= r.maxZones))
  return banded ?? ofKind[0]
}

/** The service whose length and dates apply: the key asked for, else the active one of the kind whose zone band holds `zones`, bookable ones first. */
export async function serviceForOffer(db: Database, organizationId: string, req: Pick<OfferRequest, "kind" | "zones" | "serviceKey">) {
  return pickService(await activeServices(db, organizationId), req)
}

/** A person row as the offer rule reads it: days, hours, caps, season and their own start point (`personStart`; the Erie fallback when they have none). */
export const offerPersonOf = (p: typeof s.person.$inferSelect): OfferPerson => ({
  id: p.id,
  workingDays: p.workingDays,
  hoursStart: p.hoursStart,
  hoursEnd: p.hoursEnd,
  capsByKind: p.capacityByKind,
  active: p.active,
  from: p.seasonStart?.slice(0, 10) ?? null,
  to: p.seasonEnd?.slice(0, 10) ?? null,
  start: personStart(p),
})

/** The days a request reads the schedule over: from the day after its `today` (a later season's pass starts on January 1 of it) for 400 days. */
export function offerWindow(req: Pick<OfferRequest, "today" | "season">): { today: string; first: string; last: string } {
  // A pass for a later season starts on January 1 of it, so the next run of the service's dates is that season's.
  const seasonStart = req.season ? addDays(`${req.season}-01-01`, -1) : req.today
  const today = seasonStart > req.today ? seasonStart : req.today
  const first = addDays(today, 1)
  return { today, first, last: addDays(first, 400) }
}

type VisitRow = { id: string; personId: string | null; day: string | null; start: string | null; chosenBy: string | null; minutes: number | null; kind: string; town: Town; address: string; lat: number | null; lng: number | null; season: number | null }
type Block = Awaited<ReturnType<typeof loadBlocks>>[number]

/**
 * What every offer of one organization reads, whatever the service or the yard: the scheduling settings, the people on the schedule, the active services, every booked visit,
 * live hold, Jobber calendar block and time off between `first` and `last`. Read once (`loadOfferShared`) and handed to each `loadOfferInputs` / `loadOffers` / `loadOpenDays`
 * of the same request, so a list of visits (`schedule.suggest`), several held times or one visit asked twice does not read the schedule again. A request whose days it does not
 * cover reads its own.
 */
export interface OfferShared {
  organizationId: string
  /** the Mountain days covered, inclusive */
  first: string
  last: string
  rules: Awaited<ReturnType<typeof loadSchedulingRules>>
  /** the people on the schedule (`routePeople`), admins first then by name */
  people: PersonRow[]
  services: ServiceRow[]
  visits: VisitRow[]
  /** holds not expired at the instant asked, anyone's: each request leaves its own holder's out */
  holds: (typeof s.slotHold.$inferSelect)[]
  blocks: Block[]
  timeOff: Awaited<ReturnType<typeof loadTimeOff>>
  /** the season dates, read the first time a request needs them and once for all */
  seasonTiming: () => Promise<SeasonTiming>
}

type SharedBase = Omit<OfferShared, "blocks">

/**
 * Starts the organization-wide reads together: each is one round trip, and none depends on another except the Jobber calendar, whose refresh needs the people and the
 * settings and must finish before the blocks are read. `base` is everything but the blocks; `blocks` follows it.
 */
function startShared(db: Database, organizationId: string, span: { first: string; last: string }, now?: Date): { base: Promise<SharedBase>; blocks: Promise<Block[]> } {
  const { first, last } = span
  const base = (async (): Promise<SharedBase> => {
    const [rules, people, services, visits, holds, timeOff] = await Promise.all([
      loadSchedulingRules(db, organizationId),
      routePeople({ db, organizationId }),
      activeServices(db, organizationId),
      db
        .select({ id: s.visit.id, personId: s.visit.personId, day: s.visit.scheduledOn, start: s.visit.startTime, chosenBy: s.visit.startChosenBy, minutes: s.visit.durationMinutes, kind: s.visit.kind, town: s.property.town, address: s.property.address, lat: s.property.lat, lng: s.property.lng, season: s.job.season })
        .from(s.visit)
        .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
        .innerJoin(s.job, eq(s.job.id, s.visit.jobId))
        .where(and(eq(s.visit.organizationId, organizationId), gte(s.visit.scheduledOn, first), lte(s.visit.scheduledOn, last), notInArray(s.visit.status, ["cancelled", "skipped"]))),
      // A slot someone is holding while they finish booking is busy until the hold runs out (read-time expiry: no job removes it).
      db.select().from(s.slotHold).where(and(eq(s.slotHold.organizationId, organizationId), gt(s.slotHold.expiresAt, now ?? new Date()), gte(s.slotHold.day, first), lte(s.slotHold.day, last))),
      // A person's time off is busy time like a Jobber calendar block: nothing is offered in it (docs/plans/2026-11-25-scheduler-design.md, 6.1)
      loadTimeOff(db, organizationId, first, last),
    ])
    let timing: Promise<SeasonTiming> | undefined
    return { organizationId, first, last, rules, people, services, visits, holds, timeOff, seasonTiming: () => (timing ??= loadSeasonTiming(organizationId, { database: () => db })) }
  })()
  const blocks = base.then(async ({ rules, people }) => {
    // Jobber is still where the days are kept: a calendar read too long ago is read again first, and on any trouble the last good copy stands.
    await refreshStaleFeeds(db, people, { refreshMinutes: rules.jobber.refreshMinutes, now })
    return loadBlocks(db, organizationId, new Date(`${addDays(first, -1)}T00:00:00Z`), new Date(`${addDays(last, 2)}T00:00:00Z`))
  })
  // a caller that fails on `base` never awaits `blocks`: its failure is the same one, already reported
  blocks.catch(() => undefined)
  return { base, blocks }
}

/**
 * The organization-wide inputs for every request in `asks` (each one's `today` and `season` say which days it reads), read once. `now` is the instant holds are read at,
 * the clock when left out.
 */
export async function loadOfferShared(db: Database, organizationId: string, asks: readonly Pick<OfferRequest, "today" | "season">[], now?: Date): Promise<OfferShared> {
  const windows = asks.map(offerWindow)
  const first = windows.map((w) => w.first).sort()[0]!
  const last = windows.map((w) => w.last).sort().at(-1)!
  const started = startShared(db, organizationId, { first, last }, now)
  const [base, blocks] = await Promise.all([started.base, started.blocks])
  return { ...base, blocks }
}

const ownVisit = async (db: Database, organizationId: string, visitId: string): Promise<OwnVisit | undefined> =>
  (await db.select({ minutes: s.visit.durationMinutes, lat: s.property.lat, lng: s.property.lng, zones: s.property.zones }).from(s.visit).innerJoin(s.property, eq(s.property.id, s.visit.propertyId)).where(and(eq(s.visit.id, visitId), eq(s.visit.organizationId, organizationId))))[0]

/**
 * The rule's inputs, read from the database: people and their hours and caps, every booked visit with its place and length, busy time, the service's dates.
 * With `shared` (read once for the request by `loadOfferShared`) nothing organization-wide is read again; only the drive times are this request's own.
 */
export async function loadOfferInputs(db: Database, req: OfferRequest, shared?: OfferShared): Promise<OfferInputs> {
  const org = req.organizationId
  const { today, first, last } = offerWindow(req)
  const covered = shared && shared.organizationId === org && shared.first <= first && shared.last >= last ? shared : undefined
  const started = covered ? { base: Promise.resolve<SharedBase>(covered), blocks: Promise.resolve(covered.blocks) } : startShared(db, org, { first, last }, req.now)
  const [own, base] = await Promise.all([req.own !== undefined ? (req.own ?? undefined) : req.visitId ? ownVisit(db, org, req.visitId) : undefined, started.base])
  const { rules, people } = base
  // The visit's own yard picks the service band (its length and dates); without zones the smallest band answers.
  const service = pickService(base.services, { ...req, zones: req.zones ?? own?.zones ?? undefined })
  const point = req.point ?? (own && own.lat !== null && own.lng !== null ? { lat: own.lat, lng: own.lng } : null)
  const minutes = own?.minutes ?? service?.slotMinutes ?? defaultMinutes(req.kind)

  // A Season Pass visit lands inside its season's window (the rule `visits.move` holds it to). A service with no dates of its own reads the window
  // from the one season reader (the kind's saved dates, the older saved windows, else the seed), so a fall blowout is never offered in January.
  let bookableFrom = service?.bookableFrom ?? null
  let bookableTo = service?.bookableTo ?? null
  const needsWindow = Boolean((req.season || req.seasonWindow) && (!bookableFrom || !bookableTo) && (SEASON_KINDS as readonly string[]).includes(req.kind))
  const [allBlocks, timing] = await Promise.all([started.blocks, needsWindow ? base.seasonTiming() : undefined])
  if (timing) {
    const window = timing.windows[req.kind as SeasonKind]
    bookableFrom = window.opens
    bookableTo = window.closes
  }
  // The Preference's days stand in for the window: the rule offers "through the next run of the service's dates", so the dates it reads are the Preference's own.
  if (req.within) {
    bookableFrom = req.within.from.slice(5)
    bookableTo = req.within.to.slice(5)
  }

  const booked: BookedVisit[] = base.visits
    .filter((r) => r.personId && r.day && r.day >= first && r.day <= last && r.id !== req.visitId)
    // A Season Pass visit's start time is only the stack its day was ordered in unless somebody chose it (`start_chosen_by`, the stored fact): that is busy
    // time with no place in the day. A time somebody chose is a place in the day on any job; a one-off's start time is a time someone picked.
    .map((r) => ({ id: r.id, label: r.address.split(",")[0]?.trim() || null, personId: r.personId!, day: r.day!, start: r.season === null || r.chosenBy !== null ? r.start : null, minutes: r.minutes ?? defaultMinutes(r.kind), kind: r.kind, town: r.town, point: r.lat !== null && r.lng !== null ? { lat: r.lat, lng: r.lng } : null }))
  // A slot someone else is holding is busy; the caller's own holds are not.
  for (const h of base.holds) if (h.day >= first && h.day <= last && (!req.holder || h.holder !== req.holder)) booked.push({ personId: h.personId, day: h.day, start: h.startTime, minutes: h.minutes, kind: h.kind, town: req.town, point: null })
  for (const b of req.alsoBooked ?? []) if (b.day >= first && b.day <= last) booked.push(b)
  // the days this request reads, out of the days the shared read covers (the same bounds each query has when a request reads its own)
  const blocksFrom = `${addDays(first, -1)}T00:00:00.000Z`
  const blocksTo = `${addDays(last, 2)}T00:00:00.000Z`
  const blocks = covered ? allBlocks.filter((b) => b.endAt > blocksFrom && b.startAt < blocksTo) : allBlocks
  const timeOff = covered ? base.timeOff.filter((r) => r.toDay >= first && r.fromDay <= last) : base.timeOff
  // A day the company is closed is a whole day off for everyone: nothing is offered on it, and the office is warned as it is for time off.
  const closed = closedDaysBetween(rules.closed, first, last).flatMap((day) => people.map((p) => ({ personId: p.id, day, off: true })))

  // Drive minutes for the places in play, from `DriveTimes` once per request (the estimate today, every result marked estimated). The rule stays pure and reads the lookup.
  const place = { town: req.town, point }
  // Mapbox (with the estimate as its fallback) answers when its token is set, otherwise the estimate; a road-time provider is asked about the pruned places only (3.3).
  const offerPeople: OfferPerson[] = people.filter((x) => !req.onlyPersonId || x.id === req.onlyPersonId).map(offerPersonOf)
  // each person's day starts from their own start point (the Erie fallback for anyone without one), so each distinct start is a place in play
  const starts: OfferLocus[] = offerPeople.length ? offerPeople.map(startOf) : [startOf(null)]
  const provider = req.driveTimes ?? driveTimesFor(db, org)
  const loci: OfferLocus[] = provider ? pruneLoci(starts, place, booked.map((b) => ({ locus: { town: b.town, point: b.point }, day: b.day }))) : [...starts, place, ...booked]
  const times = loci.length <= MAX_DRIVE_PLACES ? await buildDrive(provider ?? estimateDriveTimes, loci, undefined, { place, starts }) : null

  return {
    today,
    ...(req.noticeFrom ? { firstDay: firstBookableDay(rules.notice, req.noticeFrom) } : {}),
    // the saved step between start times of this kind: every offer, hold, booking and check reads its starts from here, so a time offered is a time taken
    service: { minutes, kind: req.kind, bookableFrom, bookableTo, grid: rules.startEvery[req.kind as VisitKind] },
    property: place,
    drive: times?.drive,
    // "Drive times are estimates." shows only when NO asked pair came from Mapbox: the customer pairs are road times, a stop to the next stop is always the estimate
    estimated: times ? !times.roadTimes : true,
    people: offerPeople,
    booked,
    blocked: [...blocks.flatMap(spansOfBlock), ...spansOfTimeOff(timeOff.map(spanOf)), ...closed],
    count: req.count,
    page: req.page,
    excludeDays: req.excludeDays,
  }
}

/** An offer's slots with the person's name, the shape the handlers answer; the names come from `shared` when the request has read it. */
export async function namedOffers(db: Database, organizationId: string, offers: Offer[], shared?: Pick<OfferShared, "people">) {
  const names = new Map((shared?.people ?? (await routePeople({ db, organizationId }))).map((p) => [p.id, p.name]))
  return offers.map((o) => ({ ...o, slots: o.slots.map((x) => ({ ...x, personName: names.get(x.personId) ?? "" })) }))
}

/** The offers for one booking, from the database. */
export async function loadOffers(db: Database, req: OfferRequest, shared?: OfferShared): Promise<Offer[]> {
  return offerFor(await loadOfferInputs(db, req, shared))
}

/** Every open day (up to `need`, default 60) for the same request, before ranking: what a check of "is this day on offer" and the old `Slot` lists read. */
export async function loadOpenDays(db: Database, req: OfferRequest, need = 60, shared?: OfferShared): Promise<{ inputs: OfferInputs; open: Open[] }> {
  const inputs = await loadOfferInputs(db, req, shared)
  return { inputs, open: openDaysFor(inputs, need) }
}
