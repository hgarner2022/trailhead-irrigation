import "server-only"
import { and, asc, eq, gte, lte, notInArray } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { normalizeRole } from "@/lib/roles"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { addDays, Day, Id, Town, today, VisitKind } from "../shared"
import { assertHoldOpen } from "@/lib/booking/server/flag"
import { holderOf, holdSlots } from "@/lib/scheduling/server/holds"
import { streetPoint } from "@/lib/scheduling/server/street-point"
import { bookingLimitRange } from "@/lib/settings/booking-limits"
import { loadOffers, loadOfferShared, loadOpenDays, namedOffers } from "@/lib/scheduling/server/offers"
import { firstBookableDay } from "@/lib/settings/scheduling"
import { loadSchedulingRules } from "@/lib/settings/server/scheduling"
import { AnyOfferOut, noticeFrom, readsWhy, StreetInput } from "./offers"
import { customerOffers } from "@/lib/scheduling/customer-view"
import { lowestScore } from "@/lib/scheduling/offer"
import { timeText } from "@/emails/format"
import { OFFERED } from "@/lib/pass/server/area-days"
import { inBookableWindow, windowWords } from "@/lib/services-window"
import { listPeople, resolvePersonId, Role } from "../people/handlers"
import { PersonIdAlias } from "../visits/handlers"
import { visitOut, visitsQuery, withJobCredit } from "../visits/queries"
import { VisitOut } from "../visits/schemas"
import { inScope, canSeePerson, ownOffers, ownPersonId } from "../visible"

const WeekPerson = z.object({ id: Id, name: z.string(), role: Role, truck: z.string().nullable(), workingDays: z.array(z.string()), active: z.boolean() })

export const scheduleWeek = defineHandler({
  name: "schedule.week",
  tech: "filtered",
  method: "GET",
  path: "/schedule/week",
  scope: "read",
  summary: "The week grid: the people who drive a route (owner first), the visits on each day for seven days from `from`, and the tray of visits still to schedule.",
  input: z.object({ from: Day }),
  output: z.object({
    from: Day,
    to: Day,
    people: z.array(WeekPerson),
    visits: z.array(VisitOut),
    tray: z.array(VisitOut),
  }),
  async run(ctx, input) {
    const to = addDays(input.from, 6)
    // Everyone with a truck, in or out of service: a visit still on someone who left stays readable in the grid.
    const people = (await listPeople(ctx)).filter((p) => p.truck !== null && canSeePerson(ctx, p.id)).map((p) => ({ id: p.id, name: p.name, role: normalizeRole(p.role), truck: p.truck, workingDays: p.workingDays, active: p.active }))
    const visits = await visitsQuery(ctx.db)
      .where(and(eq(s.visit.organizationId, ctx.organizationId), gte(s.visit.scheduledOn, input.from), lte(s.visit.scheduledOn, to), notInArray(s.visit.status, ["cancelled", "skipped"]), inScope(ctx, s.visit.id, "visit")))
      .orderBy(asc(s.visit.scheduledOn), asc(s.visit.stopOrder), asc(s.visit.startTime), asc(s.visit.id))
    const tray = await visitsQuery(ctx.db)
      .where(and(eq(s.visit.organizationId, ctx.organizationId), eq(s.visit.status, "unscheduled"), inScope(ctx, s.visit.id, "visit")))
      .orderBy(asc(s.visit.createdAt), asc(s.visit.id))
      .limit(200)
    return {
      from: input.from,
      to,
      people,
      visits: (await withJobCredit(ctx.db, ctx.organizationId, visits)).map((v) => visitOut(ctx, v)),
      tray: (await withJobCredit(ctx.db, ctx.organizationId, tray)).map((v) => visitOut(ctx, v)),
    }
  },
})

const Stop = z.object({
  visitId: Id,
  personId: Id.nullable(),
  order: z.number().int().describe("1-based position in the person's day."),
  kind: VisitKind,
  firstName: z.string(),
  town: Town,
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  startTime: z.string().nullable(),
  durationMinutes: z.number().int().nullable(),
  status: z.string(),
})

export const scheduleDay = defineHandler({
  name: "schedule.day",
  tech: { refs: (i) => [["person", i.personId ?? i.truckId]] },
  method: "GET",
  path: "/schedule/day",
  scope: "read",
  summary: "The map's pins and stop order for one day, optionally for one person.",
  input: z.object({
    day: Day,
    personId: Id.optional().describe("Only this person's stops; an unknown id answers not_found."),
    truckId: PersonIdAlias.describe("Alias of personId, kept for one season: the same id (the old truck id is still understood); an unknown id answers not_found."),
  }),
  output: z.object({ day: Day, stops: z.array(Stop) }),
  async run(ctx, input) {
    const filterId = input.personId ?? input.truckId
    const personId = filterId ? await resolvePersonId(ctx, filterId) : undefined
    const rows = await visitsQuery(ctx.db)
      .where(and(eq(s.visit.organizationId, ctx.organizationId), eq(s.visit.scheduledOn, input.day), personId ? eq(s.visit.personId, personId) : undefined, notInArray(s.visit.status, ["cancelled", "skipped"]), inScope(ctx, s.visit.id, "visit")))
      .orderBy(asc(s.visit.personId), asc(s.visit.stopOrder), asc(s.visit.startTime), asc(s.visit.id))
    const position = new Map<string, number>()
    return {
      day: input.day,
      stops: rows.map((r) => {
        const key = r.visit.personId ?? ""
        const next = (position.get(key) ?? 0) + 1
        position.set(key, next)
        const v = r.visit
        return { visitId: v.id, personId: v.personId, order: v.stopOrder ?? next, kind: v.kind, firstName: r.firstName, town: r.town, lat: r.lat, lng: r.lng, startTime: v.startTime, durationMinutes: v.durationMinutes, status: v.status }
      }),
    }
  },
})


/** One day of open starts. The office reads each person's own list; a customer, a one-visit link or the public checkout reads one list per day with no person, count or length (`readsWhy`). */
const SlotDay = z.object({
  day: Day,
  personId: Id.optional(),
  personName: z.string().optional(),
  remaining: z.number().int().optional(),
  slotMinutes: z.number().int().optional(),
  starts: z.array(z.string()),
  slots: z.array(z.object({ start: z.string(), end: z.string(), recommended: z.boolean().describe("The one start across the range that the engine suggests.") })),
})

export const scheduleSlots = defineHandler({
  name: "schedule.slots",
  tech: "filtered",
  method: "GET",
  path: "/schedule/slots",
  scope: "read",
  checkout: true,
  summary: "Open days for a service, zone count and town, from tomorrow (for a customer, from the first day the saved notice allows), per person, from the one offer rule (docs/plans/2026-11-18-scheduling-engine-design.md, section 4): they work the weekday, have a gap of the service's length inside their hours after the drive cushion to the visits already booked and the busy time on their Jobber calendar, and are under their count for the kind. `starts` is that person's open start times (every half hour, a blowout every 15 minutes; `settings.startEvery`); `remaining` is how many.",
  input: z.object({ service: z.string().min(1).describe("A service key, e.g. `turn-on-8`."), zones: z.coerce.number().int().min(1).max(16).optional(), town: Town, street: StreetInput, from: Day.optional(), days: z.coerce.number().int().min(1).max(60).default(14) }),
  output: z.object({ data: z.array(SlotDay) }),
  async run(ctx, input) {
    // with no day named the range starts at the caller's first day: tomorrow for the office, the saved notice after today for a customer (read beside the service, one wait for both)
    const from = noticeFrom(ctx)
    const [[service], notice] = await Promise.all([
      ctx.db.select().from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.key, input.service))),
      !input.from && from ? loadSchedulingRules(ctx.db, ctx.organizationId).then((rules) => rules.notice) : undefined,
    ])
    if (!service) throw notFound("Service")
    if (!service.active || !service.bookable || service.quoteOnly) throw new ApiError("unprocessable", "This service is not booked online")
    if (input.zones !== undefined && ((service.minZones && input.zones < service.minZones) || (service.maxZones && input.zones > service.maxZones)))
      throw new ApiError("unprocessable", `This service covers ${service.minZones} to ${service.maxZones} zones`)
    const first = input.from ?? (from && notice ? firstBookableDay(notice, from) : addDays(today(ctx), 1))
    const last = addDays(first, input.days - 1)
    // A service carries the span of the year its visits may fall in (Settings > Services); a stretch with no day in it has nothing to offer.
    if (!Array.from({ length: input.days }, (_, i) => addDays(first, i)).some((d) => inBookableWindow(service, d)))
      throw new ApiError("unprocessable", `${service.name} days are ${windowWords(service)}; none of ${first} to ${last} fall in it`)
    // The one offer rule: each open day in the range, per person who has a gap of the service's length, with that person's open starts. Asked exactly as `bookings.create` asks it (counted from
    // today, the caller's own holds free, the season's window), so a day offered here is a day a booking takes.
    // the street's point and the organization's schedule are read together; the people's names come from the same read
    const [point, shared] = await Promise.all([streetPoint(ctx.db, ctx.organizationId, { street: input.street, town: input.town }), loadOfferShared(ctx.db, ctx.organizationId, [{ today: today(ctx) }], ctx.now)])
    const { open } = await loadOpenDays(ctx.db, { organizationId: ctx.organizationId, kind: service.kind, serviceKey: service.key, town: input.town, point, zones: input.zones, today: today(ctx), noticeFrom: noticeFrom(ctx), holder: holderOf(ctx), onlyPersonId: ownPersonId(ctx), now: ctx.now, seasonWindow: true }, 120, shared)
    const names = new Map(shared.people.map((p) => [p.id, p.name]))
    // a tech reads only their own open starts (who else is free is their schedule)
    const inRange = open.filter((o) => o.day >= first && o.day <= last).map((o) => ({ ...o, slots: o.slots.filter((x) => canSeePerson(ctx, x.personId)) })).filter((o) => o.slots.length > 0)
    // exactly one start across the range is the engine's pick: the lowest score (ties: earlier day, earlier start, lower person id)
    const pick = lowestScore(inRange.flatMap((o) => o.slots.map((slot) => ({ day: o.day, slot }))))
    const flagged = (day: string, x: { start: string; personId: string }) => pick?.day === day && pick.slot.start === x.start && pick.slot.personId === x.personId
    if (!readsWhy(ctx)) {
      // a customer, a one-visit link or the public checkout reads the day, the starts and the one marked time, nothing about why (scheduler design 5.2)
      const days = customerOffers(inRange.map((o) => ({ day: o.day, slots: o.slots.map((x) => ({ start: x.start, end: x.end, recommended: flagged(o.day, x) })) })))
      return { data: days.map((d) => ({ day: d.day, starts: d.slots.map((x) => x.start), slots: d.slots })) }
    }
    const data: z.infer<typeof SlotDay>[] = []
    for (const o of inRange) {
      for (const personId of [...new Set(o.slots.map((x) => x.personId))]) {
        const mine = o.slots.filter((x) => x.personId === personId).sort((x, y) => x.start.localeCompare(y.start))
        data.push({ day: o.day, personId, personName: names.get(personId) ?? "", remaining: mine.length, slotMinutes: service.slotMinutes, starts: mine.map((x) => x.start), slots: mine.map((x) => ({ start: x.start, end: x.end, recommended: flagged(o.day, x) })) })
      }
    }
    return { data }
  },
})

const PassKind = z.enum(["turn-on", "inspection", "blowout"])

export const scheduleOfferDays = defineHandler({
  name: "schedule.offerDays",
  tech: "filtered",
  method: "GET",
  path: "/schedule/offer-days",
  scope: "read",
  checkout: true,
  summary: "The best open days for one pass visit that does not exist yet, for the checkout's \"Your days\" step, from the one offer rule (docs/plans/2026-11-18-scheduling-engine-design.md, section 4): tomorrow at the earliest, the service's bookable dates, a gap of the service's length inside someone's hours under their cap, soonest days first with nearness to the customer's town (and street, when `lat` and `lng` are given) ordering them. `days` keeps its old shape (the day, the person who would take it, the start of the best open time and the two-hour window around it) in date order; `offers` adds each day's label, the one to preselect and every open start time. Fewer open days gives fewer days; none gives an empty list.",
  input: z.object({ town: Town, kind: PassKind, season: z.coerce.number().int().min(2026).max(2100), zones: z.coerce.number().int().min(1).max(16), lat: z.coerce.number().min(-90).max(90).optional(), lng: z.coerce.number().min(-180).max(180).optional(), count: z.coerce.number().int().min(1).max(5).optional() }),
  output: z.object({
    days: z.array(z.object({ day: Day, personId: Id.optional(), personName: z.string().optional(), start: z.string().describe("HH:MM, Mountain."), window: z.string().describe("The exact start, \"8:00 am\".") })),
    offers: z.array(AnyOfferOut).describe("The office reads the full offer; a customer, a one-visit link or the public checkout reads each day's open times with one marked `recommended` and nothing about why."),
  }),
  async run(ctx, input) {
    const point = input.lat !== undefined && input.lng !== undefined ? { lat: input.lat, lng: input.lng } : null
    const shared = await loadOfferShared(ctx.db, ctx.organizationId, [{ today: today(ctx), season: input.season }], ctx.now)
    const offers = ownOffers(ctx, await namedOffers(ctx.db, ctx.organizationId, await loadOffers(ctx.db, { organizationId: ctx.organizationId, kind: input.kind, town: input.town, point, zones: input.zones, season: input.season, today: today(ctx), noticeFrom: noticeFrom(ctx), count: input.count ?? OFFERED, holder: holderOf(ctx), onlyPersonId: ownPersonId(ctx), now: ctx.now }, shared), shared))
    // the day's suggested start: the recommended one when the day holds it, else the first (lowest score)
    const lead = (o: (typeof offers)[number]) => o.slots.find((x) => x.recommended) ?? o.slots[0]!
    if (!readsWhy(ctx)) {
      const view = customerOffers(offers)
      return { days: view.map((o) => { const x = o.slots.find((y) => y.recommended) ?? o.slots[0]!; return { day: o.day, start: x.start, window: timeText(x.start) } }), offers: view }
    }
    return { days: offers.map((o) => ({ day: o.day, personId: lead(o).personId, personName: lead(o).personName, start: lead(o).start, window: timeText(lead(o).start) })), offers }
  },
})

export const scheduleHold = defineHandler({
  name: "schedule.hold",
  tech: "deny",
  method: "POST",
  path: "/schedule/hold",
  scope: "read",
  checkout: true,
  customerSelf: true,
  summary: "Hold the start times a customer tapped for the few minutes it takes to finish booking (`expiresAt` says until when), so nobody else is offered them (a Season Pass holds both visits' times in one call: every slot or none). Each slot must be open by the one offer rule. A second call with the same bookingKey renews the slots it names (up to a longest time from the first call) and lets go of the ones it leaves out; a hold that has run out is simply gone. A caller holds only a few slots at once; past that the call answers rate_limited. Booking the slot (visits.pick, bookings.create) uses the hold up.",
  input: z.object({
    bookingKey: z.string().min(8).max(64).describe("The booking's own name, made by the caller and kept for the whole booking; a repeat call with it renews."),
    street: StreetInput,
    purpose: z.enum(["booking", "season-pass"]).default("booking").describe("What the hold is for. `booking` (the default) is the booking form's and is open to the anonymous caller only while that form is on; `season-pass` is the Season Pass checkout's (turn-on, inspection and blowout only) and is open to it only while the checkout is on."),
    slots: z.array(z.object({
      kind: VisitKind,
      service: z.string().min(1).optional().describe("A service key, e.g. `turn-on-8`; the kind's own service when left out."),
      town: Town,
      zones: z.number().int().min(1).max(16).optional(),
      season: z.number().int().min(2026).max(2100).optional(),
      day: Day,
      start: z.string().regex(/^\d{2}:\d{2}$/),
      personId: Id.optional().describe("The person the offered slot belongs to; any open person at that start when left out."),
    })).min(1).max(bookingLimitRange("heldTimesPerCaller")[1]),
  }),
  output: z.object({ expiresAt: z.string().describe("When the soonest hold runs out."), holds: z.array(z.object({ day: Day, start: z.string(), personId: Id.optional(), personName: z.string().optional(), expiresAt: z.string() })) }),
  async run(ctx, input) {
    // The anonymous caller holds only for a purpose whose own flag is on: the booking form's holds follow APP_BOOKING_FORM, the Season Pass checkout's follow SEASON_PASS_CHECKOUT.
    assertHoldOpen(ctx, input.purpose)
    if (input.purpose === "season-pass" && input.slots.some((x) => x.kind !== "turn-on" && x.kind !== "inspection" && x.kind !== "blowout")) throw new ApiError("invalid", "A Season Pass hold is for the pass's own visits.")
    const points = await Promise.all(input.slots.map((x) => streetPoint(ctx.db, ctx.organizationId, { street: input.street, town: x.town })))
    const holds = await holdSlots(ctx, input.bookingKey, input.slots.map((x, i) => ({ point: points[i], kind: x.kind, serviceKey: x.service, town: x.town, zones: x.zones, season: x.season, day: x.day, start: x.start, personId: x.personId })))
    // who holds the slot is a schedule: a customer, a one-visit link and the public checkout read the day, the start and when it runs out, not the person
    return { expiresAt: holds.map((h) => h.expiresAt).sort()[0]!, holds: readsWhy(ctx) ? holds : holds.map((h) => ({ day: h.day, start: h.start, expiresAt: h.expiresAt })) }
  },
})
