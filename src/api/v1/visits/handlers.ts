import "server-only"
import { randomUUID } from "node:crypto"
import { and, desc, eq, gte, lte, ne, notInArray } from "drizzle-orm"
import { passStatus } from "@/lib/pass/facts"
import { isCustomerCaller, assertBeforeCutoff } from "../portal/cutoff"
import { alertCustomerChange } from "@/lib/portal/alerts"
import { resolvePassJob } from "@/lib/pass/server/resolve"
import { z } from "zod"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { afterTimeCursor, cursorPage, page, pageInput, timeCursor } from "../../core/pagination"
import { addDays, assertOwnsCustomer, capacityKind, Day, Id, idInput, okOutput, OK, today, VisitKind, VisitStatus, weekdayOf } from "../shared"
import { queueDateMessage } from "@/lib/scheduling/server/notify"
import { timeBooked } from "@/lib/admin/move-rules"
import { windowTold } from "@/lib/portal/window-told"
import { windowAt } from "@/lib/services-window"
import { orderDay } from "@/lib/scheduling/server/order-day"
import { blockedMinutes, capacityAfterBlocks } from "@/lib/admin/calendar"
import { loadBlocks } from "@/lib/jobber-feed"
import { MAX_OFFERED } from "@/lib/pass/server/area-days"
import { loadOffers, namedOffers } from "@/lib/scheduling/server/offers"
import { bookVisitTime, SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { consumeHold, holderOf } from "@/lib/scheduling/server/holds"
import { AnyOfferOut, readsWhy } from "../schedule/offers"
import { customerOffers } from "@/lib/scheduling/customer-view"
import { visitName } from "@/lib/events/names"
import { recordEvent, whoOf } from "@/lib/events/record"
import { emitEvent } from "../webhooks/deliver"
import { isRoutePerson, personByAnyId, resolvePersonId } from "../people/handlers"
import { recordChange } from "../passes/queries"
import { loadVisit, visitOut, visitsQuery, withJobCredit } from "./queries"
import { VisitOut, who } from "./schemas"
import { canSeePerson, inScope, ownOffers } from "../visible"

const FINAL = ["completed", "cancelled", "skipped"] as const

/** The alias on every input that names a person: `truckId` means the same id for one season. */
export const PersonIdAlias = Id.optional().describe("Alias of personId, kept for one season: the same id (the old truck id is still understood).")

/**
 * Who a visit is assigned to, from an input that may name them either way; the person must be on the schedule and work that weekday.
 * Naming `current`, the person the visit already has, is a no-op and passes those checks, even once that person is out of service.
 */
export async function assignee(ctx: Ctx, input: { personId?: string; truckId?: string }, day: string, current?: string | null) {
  const id = input.personId ?? input.truckId
  if (!id) throw new ApiError("invalid", "Say who takes the visit", [{ path: "personId", message: "Give a person" }])
  const person = await personByAnyId(ctx, id)
  // a tech puts a visit only on a day they may open, their own (`callApi` has already checked the id; this is the second lock)
  if (!person || !canSeePerson(ctx, person.id)) throw notFound("Person")
  if (person.id === current) return person
  if (!isRoutePerson(person)) throw new ApiError("unprocessable", `${person.name} is not in service`)
  if (!person.workingDays.includes(weekdayOf(day))) throw new ApiError("unprocessable", `${person.name} does not work on ${weekdayOf(day)}days`)
  return person
}

export const visitsList = defineHandler({
  name: "visits.list",
  tech: { refs: (i) => [["person", i.personId ?? i.truckId], ["pass", i.passId]] },
  method: "GET",
  path: "/visits",
  scope: "read",
  summary: "List visits, newest first. Filter by day range, person, status, kind or pass.",
  input: z.object({
    from: Day.optional(),
    to: Day.optional(),
    personId: Id.optional().describe("Only the visits assigned to this person; an unknown id answers not_found."),
    truckId: PersonIdAlias.describe("Alias of personId, kept for one season: the same id (the old truck id is still understood); an unknown id answers not_found."),
    status: VisitStatus.optional(),
    kind: VisitKind.optional(),
    passId: Id.optional(),
    ...pageInput,
  }),
  output: page(VisitOut),
  async run(ctx, input) {
    const filterId = input.personId ?? input.truckId
    const personId = filterId ? await resolvePersonId(ctx, filterId) : undefined
    // The pass is its job; an id from before the move (the old pass id) names the same job. A pass that is not there matches no visit.
    const passJobId = input.passId ? ((await resolvePassJob(ctx.db, ctx.organizationId, input.passId))?.id ?? "no-such-pass") : undefined
    const rows = await visitsQuery(ctx.db)
      .where(
        and(
          eq(s.visit.organizationId, ctx.organizationId),
          input.from ? gte(s.visit.scheduledOn, input.from) : undefined,
          input.to ? lte(s.visit.scheduledOn, input.to) : undefined,
          personId ? eq(s.visit.personId, personId) : undefined,
          input.status ? eq(s.visit.status, input.status) : undefined,
          input.kind ? eq(s.visit.kind, input.kind) : undefined,
          passJobId ? eq(s.visit.jobId, passJobId) : undefined,
          inScope(ctx, s.visit.id, "visit"),
          afterTimeCursor(s.visit.createdAt, s.visit.id, input.cursor),
        ),
      )
      .orderBy(desc(s.visit.createdAt), desc(s.visit.id))
      .limit(input.limit + 1)
    const result = cursorPage(rows, input.limit, (r) => timeCursor(r.visit))
    return { data: (await withJobCredit(ctx.db, ctx.organizationId, result.data)).map((r) => visitOut(ctx, r)), next_cursor: result.next_cursor }
  },
})

export const visitsGet = defineHandler({
  name: "visits.get",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "GET",
  path: "/visits/{id}",
  scope: "read",
  summary: "One visit, with the person assigned, the day and the customer's first name.",
  input: idInput,
  output: VisitOut,
  async run(ctx, input) {
    return visitOut(ctx, await loadVisit(ctx, input.id))
  },
})

/** The one placement: every hard rule, the day ordered, the date text queued. `visits.move` and `visits.create` both run it. `personId` names the person; `truckId` is its alias. */
export async function placeVisit(ctx: Ctx, input: { id: string; personId?: string; truckId?: string; scheduledOn: string; startTime?: string; notify?: boolean; note?: string }) {
    const row = await loadVisit(ctx, input.id)
    const visit = row.visit
    const notify = input.notify ?? true
    if (input.note && !notify) throw new ApiError("invalid", "The note goes in the text. Leave it out when you do not text the customer.")
    // A booked time (a told window, or a time on a one-off) always texts the customer when it moves: nothing promised moves silently.
    const booked = timeBooked({ isPass: row.isPassVisit, startTime: visit.startTime, startChosenBy: visit.startChosenBy, windowTold: visit.scheduledOn ? (await windowTold(ctx.db, ctx.organizationId, [{ id: visit.id, scheduledOn: visit.scheduledOn }])).has(visit.id) : false })
    if (!notify && visit.status === "scheduled" && booked) throw new ApiError("unprocessable", "This visit has a booked time, so the customer is always texted. Move it and text them.")
    if (!notify && visit.status === "scheduled" && input.startTime && input.startTime !== visit.startTime) throw new ApiError("unprocessable", "A time you choose is always told to the customer. Move it and text them.")
    if ((FINAL as readonly string[]).includes(visit.status)) throw new ApiError("unprocessable", `A ${visit.status} visit cannot be moved`)
    const person = await assignee(ctx, input, input.scheduledOn)
    const [org] = await ctx.db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, ctx.organizationId))
    const saved = row.isPassVisit ? org?.settings.windows.find((w) => w.kind === visit.kind) : undefined
    // read year-agnostic (`windowAt`): the day is checked against the season that holds it, whatever year the saved window carries
    const window = saved ? windowAt(saved, input.scheduledOn) : undefined
    if (window && (input.scheduledOn < window.opensOn.slice(0, 10) || input.scheduledOn > window.closesOn.slice(0, 10)))
      throw new ApiError("unprocessable", `A ${visit.kind} visit must land between ${window.opensOn.slice(0, 10)} and ${window.closesOn.slice(0, 10)}`)
    const others = await visitsQuery(ctx.db).where(
      and(eq(s.visit.organizationId, ctx.organizationId), eq(s.visit.personId, person.id), eq(s.visit.scheduledOn, input.scheduledOn), ne(s.visit.id, visit.id), notInArray(s.visit.status, ["cancelled", "skipped"])),
    )
    const kind = capacityKind(visit.kind)
    // The person's own Jobber calendar shrinks the day; Ryan may use the buffer the scheduler holds back.
    const blocks = await loadBlocks(ctx.db, ctx.organizationId, new Date(`${addDays(input.scheduledOn, -1)}T00:00:00Z`), new Date(`${addDays(input.scheduledOn, 2)}T00:00:00Z`))
    const room = capacityAfterBlocks(person.capacityByKind[kind], blockedMinutes(blocks, person.id, input.scheduledOn, "America/Denver"))
    if (others.filter((o) => capacityKind(o.visit.kind) === kind).length >= room)
      throw new ApiError("unprocessable", `${person.name} is full of ${kind} visits on ${input.scheduledOn}`)
    const areas = await ctx.db.select().from(s.area).where(eq(s.area.organizationId, ctx.organizationId))
    const areaOf = (town: string) => areas.find((a) => a.towns.includes(town as never))?.id ?? town
    if (others.some((o) => areaOf(o.town) !== areaOf(row.town)))
      throw new ApiError("unprocessable", `${person.name} already works a different area on ${input.scheduledOn}`)
    const moved = visit.status === "scheduled"
    // The one writer of a booked time (`bookVisitTime`): the day, the person and the time go in one update, with the fact that the office chose it. A move with no time gives a day only,
    // which clears any time the visit had. The office may double book on purpose, so no race guard here.
    await bookVisitTime(ctx.db, { visitId: visit.id, personId: person.id, day: input.scheduledOn, start: input.startTime ?? null, by: "office", guardRace: false })
    await orderDay(ctx.db, { personId: person.id, day: input.scheduledOn })
    if (moved && visit.personId && visit.scheduledOn && (visit.personId !== person.id || visit.scheduledOn !== input.scheduledOn)) await orderDay(ctx.db, { personId: visit.personId, day: visit.scheduledOn })
    await ctx.db.update(s.adminAlert).set({ resolvedAt: ctx.now }).where(and(eq(s.adminAlert.organizationId, ctx.organizationId), eq(s.adminAlert.kind, "unplaced"), eq(s.adminAlert.key, visit.id)))
    // The text: a new day, or a new time on a booked visit. A property that must be home is asked "Reply YES or pick another day" and reads Waiting on customer until they answer.
    // A time Ryan chooses is a promise the customer hears (the text carries the window and who is coming), on any kind, booked or not.
    const dayChanged = visit.scheduledOn !== input.scheduledOn
    const timeGiven = Boolean(input.startTime) && input.startTime !== visit.startTime
    const changed = dayChanged || timeGiven || (moved && booked && (input.startTime ?? null) !== visit.startTime)
    const sameDayTime = moved && !dayChanged && timeGiven
    const [yard] = await ctx.db.select({ mustBeHome: s.property.mustBeHome }).from(s.property).where(eq(s.property.id, visit.propertyId))
    const wantsAnswer = notify && changed && moved && Boolean(yard?.mustBeHome)
    const note = input.note?.trim() || undefined
    const texted = notify && changed
      ? await queueDateMessage(ctx.db, visit, moved ? "date-moved" : "date-set", input.scheduledOn, moved ? { key: `moved-${visit.id}-${randomUUID()}`, note, asked: wantsAnswer, told: Boolean(input.startTime), sameDay: sameDayTime } : {})
      : false
    // Waiting on customer only when the ask went out: a customer who could not be reached was asked nothing
    const asked = wantsAnswer && texted
    await emitEvent(ctx.db, ctx.organizationId, moved ? "visit.moved" : "visit.scheduled", { visitId: visit.id, ...who(person.id), scheduledOn: input.scheduledOn, from: moved ? { ...who(visit.personId), scheduledOn: visit.scheduledOn } : null }, {
      about: "visit", aboutId: visit.id, customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, who: whoOf(ctx), at: ctx.now,
      // `asked` is the fact Waiting on customer is read from (no column): a later move, a customer's own pick or `visit.confirmed` ends it
      detail: { name: visitName(visit.kind), day: input.scheduledOn, from: moved ? visit.scheduledOn : null, personId: person.id, texted, ...(notify ? {} : { quiet: true }), ...(asked ? { asked: true } : {}), ...(note ? { note } : {}), ...(input.startTime ? { startTime: input.startTime } : {}), ...(sameDayTime ? { sameDay: true } : {}) },
    })
    return visitOut(ctx, await loadVisit(ctx, visit.id))
}

export const visitsMove = defineHandler({
  name: "visits.move",
  tech: { refs: (i) => [["visit", i.id], ["person", i.personId ?? i.truckId]] },
  method: "POST",
  path: "/visits/{id}/move",
  scope: "write",
  summary: "Put a visit on a person and a day. Hard rules: the person is on the schedule and works that weekday, the day is inside the visit's window, their day has capacity for the kind, and it stays in one area group. `personId` names them; `truckId` is the same id for one season.",
  input: z.object({
    id: Id, personId: Id.optional(), truckId: PersonIdAlias, scheduledOn: Day, startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    notify: z.boolean().optional().describe("Text the customer the new day (and time). Default true; false is refused for a visit with a booked time (a told window, or a time on a one-off), which always texts."),
    note: z.string().trim().max(140).optional().describe("One line from Ryan, said in the text after the new day. Only with `notify`, and only on a move (a first placement ignores it)."),
  }),
  output: VisitOut,
  async run(ctx, input) {
    return placeVisit(ctx, input)
  },
})

export const visitsConfirm = defineHandler({
  name: "visits.confirm",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "POST",
  path: "/visits/{id}/confirm",
  scope: "write",
  summary: "Record that the customer confirmed the day Ryan moved their visit to (a YES by phone or in person), which ends Waiting on customer. A `visit.confirmed` event; nothing is texted.",
  input: idInput,
  output: VisitOut,
  async run(ctx, input) {
    const { visit } = await loadVisit(ctx, input.id)
    if (visit.status !== "scheduled" || !visit.scheduledOn) throw new ApiError("unprocessable", "Only a scheduled visit has a day to confirm")
    await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "visit", aboutId: visit.id, customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, kind: "visit.confirmed", detail: { name: visitName(visit.kind), day: visit.scheduledOn }, who: whoOf(ctx), at: ctx.now })
    return visitOut(ctx, await loadVisit(ctx, visit.id))
  },
})

export const visitsStretch = defineHandler({
  name: "visits.stretch",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "POST",
  path: "/visits/{id}/stretch",
  scope: "write",
  summary: "Change the length of a scheduled visit after it is booked.",
  input: z.object({ id: Id, durationMinutes: z.number().int().min(15).max(480).multipleOf(15) }),
  output: VisitOut,
  async run(ctx, input) {
    const { visit } = await loadVisit(ctx, input.id)
    if (visit.status !== "scheduled") throw new ApiError("unprocessable", "Only a scheduled visit can be stretched")
    await ctx.db.update(s.visit).set({ durationMinutes: input.durationMinutes }).where(eq(s.visit.id, visit.id))
    if (input.durationMinutes !== visit.durationMinutes)
      await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "visit", aboutId: visit.id, customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, kind: "visit.edited", detail: { name: visitName(visit.kind), durationMinutes: { from: visit.durationMinutes, to: input.durationMinutes } }, who: whoOf(ctx), at: ctx.now })
    return visitOut(ctx, await loadVisit(ctx, visit.id))
  },
})

export const visitsRequestMove = defineHandler({
  name: "visits.requestMove",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "POST",
  path: "/visits/{id}/request-move",
  scope: "write",
  customerSelf: true,
  summary: "A customer asks for a different day or week. Recorded for the admin; nothing moves until someone places the visit.",
  input: z.object({ id: Id, preferredWeek: Day.optional().describe("A day in the week the customer would like."), note: z.string().max(500).optional() }),
  output: okOutput,
  async run(ctx, input) {
    const { visit } = await loadVisit(ctx, input.id)
    const p = ctx.principal
    if (p.kind === "person" && p.type === "customer" && p.customerId !== visit.customerId) throw new ApiError("forbidden", "That visit belongs to another customer")
    if ((FINAL as readonly string[]).includes(visit.status)) throw new ApiError("unprocessable", `A ${visit.status} visit cannot be moved`)
    await recordChange(ctx, { customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, kind: "move-requested", detail: { preferredWeek: input.preferredWeek ?? null, note: input.note ?? null } })
    return OK
  },
})


export const visitsLinkRequest = defineHandler({
  name: "visits.linkRequest",
  tech: "deny",
  method: "POST",
  path: "/visits/{id}/jobber-request",
  scope: "write",
  summary: "Record the Jobber request created for a placed visit, so the Jobber routine does not create it twice. Visits with `jobberRequestUrl` null still need one.",
  input: z.object({ id: Id, url: z.string().url().max(500).describe("The request's address in Jobber.") }),
  output: VisitOut,
  async run(ctx, input) {
    const { visit } = await loadVisit(ctx, input.id)
    await ctx.db.update(s.visit).set({ jobberJobUrl: input.url }).where(eq(s.visit.id, visit.id))
    return visitOut(ctx, await loadVisit(ctx, visit.id))
  },
})

const PICKABLE = ["unscheduled", "scheduled"] as const

/**
 * The visit and its open job, for the two calls a customer makes about their own day. Any visit of a kind with a season window (turn-on,
 * inspection, blowout) may be moved, on a pass or on a one-off job; the job must be sold and open (a pass: `passStatus` active). A customer's
 * booked day may change until 24 hours before its day (`withinCutoff`, the one rule); office staff are not held to that.
 */
async function loadPickable(ctx: Ctx, id: string) {
  const row = await loadVisit(ctx, id)
  const { visit } = row
  assertOwnsCustomer(ctx, visit.customerId)
  const [job] = await ctx.db.select({ soldOn: s.job.soldOn, cancelledAt: s.job.cancelledAt, season: s.job.season }).from(s.job).where(eq(s.job.id, visit.jobId))
  if (!job) throw notFound("Job")
  if (row.isPassVisit ? passStatus(job, today(ctx)) !== "active" : !job.soldOn || job.cancelledAt) throw new ApiError("unprocessable", row.isPassVisit ? "This pass is not open" : "This job is not open")
  if (!(PICKABLE as readonly string[]).includes(visit.status)) throw new ApiError("unprocessable", `A ${visit.status} visit has no day to pick`)
  assertBeforeCutoff(ctx, visit)
  return { row, visit, season: job.season ?? 0 }
}

export const visitsAreaDays = defineHandler({
  name: "visits.areaDays",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "GET",
  path: "/visits/{id}/area-days",
  scope: "read",
  customerSelf: true,
  visitLink: true,
  summary: "The days a visit with a season window (a turn-on, inspection or blowout, on a pass or a one-off job) could take, from the one offer rule (docs/plans/2026-11-18-scheduling-engine-design.md, section 4): tomorrow at the earliest, the service's bookable dates, a gap of the service's length in someone's hours, soonest days first with nearness to work already on the road ordering them. Up to `count` (default three, at most five; the portal's Reschedule asks for five), never the visit's present day. `days` is the dates in order; `offers` adds each day's label, whether it is the one to preselect, and the open start times with the person each belongs to. A customer asks only about their own visit, and only until 24 hours before its day.",
  input: z.object({ id: Id, count: z.coerce.number().int().min(1).max(MAX_OFFERED).optional().describe("How many days to offer; three when left out."), page: z.coerce.number().int().min(0).max(10).optional().describe("0 is the soonest five days; 1 the next five, ranked the same way.") }),
  output: z.object({ days: z.array(Day), offers: z.array(AnyOfferOut).describe("The office reads the full offer; a customer or a one-visit link reads each day's open times with one marked `recommended` and nothing about why.") }),
  async run(ctx, input) {
    const { row, visit, season } = await loadPickable(ctx, input.id)
    const offers = ownOffers(ctx, await namedOffers(ctx.db, visit.organizationId, await loadOffers(ctx.db, { organizationId: visit.organizationId, kind: visit.kind, town: row.town, visitId: visit.id, season, today: today(ctx), count: input.count, page: input.page, excludeDays: visit.scheduledOn ? [visit.scheduledOn] : [] })))
    return { days: offers.map((o) => o.day), offers: readsWhy(ctx) ? offers : customerOffers(offers) }
  },
})

export const visitsPick = defineHandler({
  name: "visits.pick",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "POST",
  path: "/visits/{id}/pick",
  scope: "write",
  customerSelf: true,
  visitLink: true,
  summary: "A customer picks one of the offered days, and one of that day's open start times, for their visit (a pass visit or a one-off job's turn-on or blowout), to set it or to change it. The visit lands on that day and time with the person whose slot it is, the time is saved as chosen (nothing automatic moves it) and the customer is texted the date and time (emailed when there is no mobile number). A day or time that is not on offer, or was taken a moment ago, is refused. A `start` left out books the day only, as before; the caller's own hold on the slot (schedule.hold) is used up.",
  input: z.object({ id: Id, day: Day, start: z.string().regex(/^\d{2}:\d{2}$/).optional().describe("HH:MM, Mountain: one of the open start times offered for that day.") }),
  output: VisitOut,
  async run(ctx, input) {
    const { row, visit, season } = await loadPickable(ctx, input.id)
    // a tech picks only among their own open starts, so the visit stays theirs; the caller's own holds are not busy to them
    const offers = ownOffers(ctx, await namedOffers(ctx.db, visit.organizationId, await loadOffers(ctx.db, { organizationId: visit.organizationId, kind: visit.kind, town: row.town, visitId: visit.id, season, today: today(ctx), count: MAX_OFFERED, excludeDays: visit.scheduledOn ? [visit.scheduledOn] : [], holder: holderOf(ctx), now: ctx.now })))
    // With a start the slot is that start's (the person whose slot it is); without one the person whose slot adds the least drive that day, and no time is written (a day is the promise).
    const offer = offers.find((o) => o.day === input.day)
    const best = input.start ? offer?.slots.find((x) => x.start === input.start) : offer?.slots[0]
    if (!best) throw new ApiError("unprocessable", SLOT_REFUSAL)
    const slot = { personId: best.personId, personName: best.personName }
    const moved = visit.status === "scheduled"
    // the one writer of a booked time: the same call the office's move makes, with the race guard so two customers who tap the same time at once cannot both have it
    await bookVisitTime(ctx.db, { visitId: visit.id, personId: slot.personId, day: input.day, start: input.start ?? null, by: isCustomerCaller(ctx) ? "customer" : "office", guardRace: true })
    if (input.start) {
      await consumeHold(ctx.db, ctx, { personId: slot.personId, day: input.day, start: input.start })
      await orderDay(ctx.db, { personId: slot.personId, day: input.day })
      if (moved && visit.personId && visit.scheduledOn && (visit.personId !== slot.personId || visit.scheduledOn !== input.day)) await orderDay(ctx.db, { personId: visit.personId, day: visit.scheduledOn })
    }
    await recordChange(ctx, { customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, kind: "day-picked", eventKind: moved ? "visit.moved" : "visit.scheduled", detail: { visit: visit.kind, name: visitName(visit.kind), day: input.day, person: slot.personName, personId: slot.personId, from: moved ? visit.scheduledOn : null, ...(input.start ? { startTime: input.start } : {}) } })
    // `recordChange` above writes the event (who is the customer); the outbound webhook does not record it a second time.
    await emitEvent(ctx.db, ctx.organizationId, moved ? "visit.moved" : "visit.scheduled", { visitId: visit.id, ...who(slot.personId), scheduledOn: input.day, from: moved ? { ...who(visit.personId), scheduledOn: visit.scheduledOn } : null })
    await queueDateMessage(ctx.db, visit, moved ? "date-moved" : "date-set", input.day, input.start ? { told: true } : {})
    // A customer moving their own day is news for Home; Ryan finds it as a row, with who has the visit now.
    if (moved && isCustomerCaller(ctx)) await alertCustomerChange(ctx, visit, { change: "moved", from: visit.scheduledOn, to: input.day, who: slot.personName })
    return visitOut(ctx, await loadVisit(ctx, visit.id))
  },
})
