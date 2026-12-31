import "server-only"
import { and, asc, eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { ApiError, notFound } from "../../core/errors"
import type { Ctx } from "../../core/context"
import { defineHandler } from "../../core/handler"
import { addDays, Day, Id, Town, today, VisitKind } from "../shared"
import { personByAnyId, type PersonRow } from "../people/handlers"
import { canSeePerson } from "../visible"
import { findTimeRows, FIND_LIMIT_DEFAULT, FIND_LIMIT_MAX } from "@/lib/scheduling/find-time"
import { placementProblems, type Conflict } from "@/lib/scheduling/placement"
import type { OfferPerson } from "@/lib/scheduling/offer"
import { holderOf } from "@/lib/scheduling/server/holds"
import { loadOfferInputs, loadOfferShared, offerPersonOf, pickService } from "@/lib/scheduling/server/offers"
import { defaultMinutes } from "@/lib/scheduling/types"
import { loadCutoffDays } from "@/lib/settings/server/cutoff-days"

/** One problem a place has, in the engine design's words (section 6). */
export const ConflictOut = z.object({
  rule: z.enum(["visit-closed", "person-off-schedule", "overlap", "time-off", "drive-gap", "over-cap", "outside-hours", "not-working-day", "bookable-dates", "outside-towns", "within-24-hours", "time-passed"]),
  words: z.string().describe("\"Ryan has Briggs St at 3:00 pm.\", \"Needs 15 minutes after Briggs St; there are 5.\", \"Ryan works until 5:00 pm.\""),
})

/** The minute of the Mountain day an instant falls on (0 to 1439). */
const mountainMinute = (at: Date): number => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).formatToParts(at).map((x) => [x.type, x.value]))
  return Number(p.hour) * 60 + Number(p.minute)
}

const offerPerson = (p: PersonRow): OfferPerson => offerPersonOf(p)

/** Reads started together and answered together; when more than one fails the error is the first in the list, as if they had run one after another. */
async function inOrder<T extends readonly unknown[]>(tasks: T): Promise<{ -readonly [K in keyof T]: Awaited<T[K]> }> {
  const settled = await Promise.allSettled(tasks)
  for (const r of settled) if (r.status === "rejected") throw r.reason
  return settled.map((r) => (r as PromiseFulfilledResult<unknown>).value) as never
}

/** The place a find or a check is about: a property by id, or a town (with a point when given); a visit supplies its own property when none is named. */
async function placeOf(ctx: Ctx, input: { propertyId?: string; customerId?: string; visitId?: string; town?: string; lat?: number; lng?: number }) {
  let propertyId = input.propertyId
  if (!propertyId && input.customerId) {
    // a customer's first property (oldest); name the property for another
    const [first] = await ctx.db.select({ id: s.property.id }).from(s.property).where(and(eq(s.property.customerId, input.customerId), eq(s.property.organizationId, ctx.organizationId))).orderBy(asc(s.property.createdAt), asc(s.property.id)).limit(1)
    if (!first) throw notFound("Customer")
    propertyId = first.id
  }
  if (!propertyId && input.visitId && !input.town) {
    const [v] = await ctx.db.select({ propertyId: s.visit.propertyId }).from(s.visit).where(and(eq(s.visit.id, input.visitId), eq(s.visit.organizationId, ctx.organizationId)))
    if (!v) throw notFound("Visit")
    propertyId = v.propertyId
  }
  if (propertyId) {
    const [p] = await ctx.db.select({ town: s.property.town, lat: s.property.lat, lng: s.property.lng, zones: s.property.zones }).from(s.property).where(and(eq(s.property.id, propertyId), eq(s.property.organizationId, ctx.organizationId)))
    if (!p) throw notFound("Property")
    return { town: p.town, point: p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null, zones: p.zones ?? undefined }
  }
  if (!input.town) throw new ApiError("invalid", "Give a property, a visit or a city")
  return { town: input.town as z.infer<typeof Town>, point: input.lat !== undefined && input.lng !== undefined ? { lat: input.lat, lng: input.lng } : null, zones: undefined }
}

const TimeRowOut = z.object({
  id: z.string().describe("`YYYY-MM-DDTHH:MM|personId`: one row per person, day and start."),
  day: Day,
  start: z.string().describe("HH:MM, Mountain."),
  end: z.string().describe("HH:MM: the start plus the service's minutes."),
  personId: Id,
  personName: z.string(),
  addedMinutes: z.number().describe("Minutes of driving this time adds to the person's day."),
  score: z.number().describe("The one score of the scheduler design, 2.2: lower is better."),
  recommended: z.boolean().describe("Exactly one open row, the lowest score, carries this."),
  nextTo: z.string().nullable().describe("The office's neighbour line, \"Next to another Erie visit.\" Never a name or an address."),
  forced: z.boolean().describe("A time that breaks a rule, listed only with includeForced; the first problem is in `conflicts`."),
  conflicts: z.array(ConflictOut),
})

export const scheduleFindTime = defineHandler({
  name: "schedule.findTime",
  // a tech names no one's record but the property they see; the rows are cut to their own schedule below
  tech: { refs: (i) => [["property", i.propertyId], ["customer", i.customerId], ["person", i.personId], ["visit", i.visitId]] },
  method: "GET",
  path: "/schedule/find-time",
  scope: "read",
  summary: "Find a time (docs/plans/2026-11-25-scheduler-design.md, sections 2.4 and 5.1): the office's short ranked list of openings for one address and service, from the one offer rule and the one score. Give a `propertyId` (or a `visitId`, whose own yard and length are used and whose own booking never blocks it), or a `town` with a point. Each row is a person's open start with the minutes it adds to their driving, its score and the neighbour line; `sort` is `recommended` (lowest score first), `soonest` or `driving` (least added minutes first). At most `limit` rows (six by default, twelve at most); exactly one open row is `recommended`. `includeForced` adds, after them, the cheapest time each day that breaks a rule, with the first problem in the engine design's words. The office may list today (`day` is the first day looked at); a customer never reaches this. `estimated` is true while drive times are the straight-line estimate. Only reads: nothing is held, booked or sent. A tech is shown only their own schedule's times.",
  input: z.object({
    propertyId: Id.optional(),
    customerId: Id.optional().describe("The customer's first (oldest) property; name `propertyId` for another."),
    visitId: Id.optional().describe("A visit being placed: its own yard and length, and its own booking leaves the day."),
    town: Town.optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    serviceKey: z.string().min(1).describe("A service key, e.g. `turn-on-8`, or the visit's own service when a `visitId` is given."),
    zones: z.coerce.number().int().min(1).max(16).optional().describe("Picks the service band whose length applies; the property's own zones when left out."),
    minutes: z.coerce.number().int().min(15).max(720).optional().describe("The length to find, when it is not the service's."),
    day: Day.optional().describe("The first day looked at; today when left out. A start of today that has already passed is never listed."),
    oneDay: z.enum(["true", "false"]).optional().describe("With `day` (and optionally `personId`): every open start of that one day, in time order, instead of the best start of each person and day. For showing a picked row's other times."),
    personId: Id.optional().describe("Only this person's times."),
    sort: z.enum(["recommended", "soonest", "driving"]).default("recommended"),
    limit: z.coerce.number().int().min(1).max(FIND_LIMIT_MAX).default(FIND_LIMIT_DEFAULT),
    includeForced: z.enum(["true", "false"]).optional(),
  }),
  output: z.object({ rows: z.array(TimeRowOut), recommendedId: z.string().nullable(), soonestId: z.string().nullable(), leastDrivingId: z.string().nullable(), estimated: z.boolean().describe("The drive minutes are the straight-line estimate, not road times.") }),
  async run(ctx, input) {
    const first = input.day ?? today(ctx)
    const ask = { today: addDays(first, -1) }
    // the place, the person named and the organization's schedule are read together (the errors keep their order: the place's, then the service's, then the person's)
    const [place, shared, named] = await inOrder([placeOf(ctx, input), loadOfferShared(ctx.db, ctx.organizationId, [ask], ctx.now), input.personId ? personByAnyId(ctx, input.personId) : undefined] as const)
    const service = pickService(shared.services, { kind: "", serviceKey: input.serviceKey, zones: input.zones ?? place.zones })
    if (!service) throw notFound("Service")
    const wanted = named?.id
    if (input.personId && !wanted) throw notFound("Person")
    const inputs = await loadOfferInputs(ctx.db, { organizationId: ctx.organizationId, kind: service.kind, serviceKey: service.key, town: place.town, point: place.point, zones: input.zones ?? place.zones, visitId: input.visitId, ...ask, noticeFrom: null, holder: holderOf(ctx), now: ctx.now }, shared)
    // a tech is shown only their own schedule's times
    const people = inputs.people.filter((p) => (!wanted || p.id === wanted) && canSeePerson(ctx, p.id))
    const names = new Map(shared.people.map((p) => [p.id, p.name]))
    const out = findTimeRows({ ...inputs, people, service: { ...inputs.service, minutes: input.minutes ?? inputs.service.minutes }, names: Object.fromEntries(names), sort: input.sort, limit: input.limit, includeForced: input.includeForced === "true", serviceName: service.name, exceptVisitId: input.visitId, notBefore: { day: today(ctx), minutes: mountainMinute(ctx.now) }, ...(input.oneDay === "true" && input.day ? { onlyDay: input.day, onlyPersonId: wanted } : {}) })
    return { ...out, rows: out.rows.map((r) => ({ ...r, personName: names.get(r.personId) ?? "" })) }
  },
})

export const scheduleCheck = defineHandler({
  name: "schedule.check",
  tech: { refs: (i) => [["visit", i.visitId], ["property", i.propertyId], ["person", i.personId]] },
  method: "POST",
  path: "/schedule/check",
  scope: "read",
  summary: "What a place breaks (docs/plans/2026-11-25-scheduler-design.md section 5.1, conflict words from docs/plans/2026-11-18-scheduling-engine-design.md section 6): for one visit (`visitId`) or a service at a property, put on one person's day at a start (or \"Any time\" when `start` is left out) and length, answers `hard` problems that cannot be forced (a visit that is done, canceled or skipped; a person off the schedule), `soft` problems the office may tick past (an overlap, not enough room for the drive, over the person's count for the kind, outside their hours or working days, outside the service's bookable dates, outside the six cities, inside the customer's 24 hours) and the minutes it would add to the person's driving. A POST only because the answer depends on a list of things; it moves, books, holds and sends nothing.",
  input: z.object({
    visitId: Id.optional().describe("The visit being placed: its yard, kind, length and status, and its own booking leaves the day."),
    propertyId: Id.optional(),
    town: Town.optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    serviceKey: z.string().min(1).optional(),
    kind: VisitKind.optional().describe("The kind when there is no visit or service key."),
    personId: Id,
    day: Day,
    start: z.string().regex(/^\d{2}:\d{2}$/).optional().describe("HH:MM; left out is \"Any time\" on the day."),
    durationMinutes: z.number().int().min(15).max(720).optional().describe("The length; the visit's own, else the service's."),
  }),
  output: z.object({ ok: z.boolean(), hard: z.array(ConflictOut), soft: z.array(ConflictOut), addedMinutes: z.number(), estimated: z.boolean().describe("The drive minutes are the straight-line estimate, not road times.") }),
  async run(ctx, input) {
    const { person: _person, ...out } = await checkPlacement(ctx, input)
    return out
  },
})

export interface CheckInput {
  visitId?: string
  propertyId?: string
  town?: string
  lat?: number
  lng?: number
  serviceKey?: string
  kind?: string
  personId: string
  day: string
  start?: string
  durationMinutes?: number
}

/**
 * What a place breaks, for one visit or service on one person's day: the one function `schedule.check` answers and `visits.move` / `visits.create` read before they change anything,
 * so a warning and the outcome can never disagree. Reads only.
 */
export async function checkPlacement(ctx: Ctx, input: CheckInput) {
    // the visit, the place and the person are read together; when more than one is missing the error is the first of them, as before
    const [[visit], place, person] = await inOrder([
      input.visitId
        ? ctx.db.select({ kind: s.visit.kind, minutes: s.visit.durationMinutes, status: s.visit.status, scheduledOn: s.visit.scheduledOn, chosenBy: s.visit.startChosenBy }).from(s.visit).where(and(eq(s.visit.id, input.visitId), eq(s.visit.organizationId, ctx.organizationId))).then((rows) => { if (!rows[0]) throw notFound("Visit"); return rows })
        : Promise.resolve([]),
      placeOf(ctx, input),
      personByAnyId(ctx, input.personId).then((row) => row ?? Promise.reject(notFound("Person"))),
    ] as const)
    const kind = visit?.kind ?? input.kind ?? "other"
    const ask = { today: addDays(input.day, -1) }
    // the organization's schedule once, beside the customer's cut-off; the service is chosen from the same read
    const [shared, cutoffDays] = await Promise.all([loadOfferShared(ctx.db, ctx.organizationId, [ask], ctx.now), visit?.scheduledOn ? loadCutoffDays(ctx.db, ctx.organizationId) : undefined])
    const service = pickService(shared.services, { kind, serviceKey: input.serviceKey, zones: place.zones })
    const inputs = await loadOfferInputs(ctx.db, { organizationId: ctx.organizationId, kind, serviceKey: input.serviceKey, town: place.town, point: place.point, zones: place.zones, visitId: input.visitId, ...ask, noticeFrom: null, now: ctx.now }, shared)
    const minutes = input.durationMinutes ?? visit?.minutes ?? service?.slotMinutes ?? defaultMinutes(kind)
    const onSchedule = person.truck !== null
    // the visit's customer can change a booked time they chose online; a move that touches a day inside their 24 hours says so
    const result = placementProblems({
      today: today(ctx),
      person: { ...offerPerson(person), name: person.name, onSchedule },
      day: input.day,
      start: input.start ?? null,
      minutes,
      kind,
      place: { town: place.town, point: place.point },
      service: service ? { name: service.name, bookableFrom: service.bookableFrom, bookableTo: service.bookableTo } : undefined,
      booked: inputs.booked,
      blocked: inputs.blocked,
      exceptVisitId: input.visitId,
      visitStatus: visit?.status,
      customerWindow: Boolean(visit?.scheduledOn),
      currentDay: visit?.scheduledOn ?? null,
      cutoffDays,
      now: { day: today(ctx), minutes: mountainMinute(ctx.now) },
      drive: inputs.drive,
      grid: inputs.service.grid,
    })
    return { ...result, hard: result.hard as Conflict[], soft: result.soft as Conflict[], estimated: inputs.estimated ?? true, person }
}
