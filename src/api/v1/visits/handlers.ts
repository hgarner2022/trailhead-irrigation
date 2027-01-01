import "server-only"
import { randomUUID } from "node:crypto"
import { and, desc, eq, gte, lte, ne, notInArray } from "drizzle-orm"
import { passStatus } from "@/lib/pass/facts"
import { isCustomerCaller, assertBeforeCutoff } from "../portal/cutoff"
import { loadCompany } from "@/lib/settings/server/company"
import { loadVisitService } from "@/lib/portal/server/visit-service"
import { dayByTextRefusal } from "@/lib/portal/words"
import { alertCustomerChange } from "@/lib/portal/alerts"
import { resolvePassJob } from "@/lib/pass/server/resolve"
import { z } from "zod"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { afterTimeCursor, cursorPage, page, pageInput, timeCursor, WHOLE_LIST_CAP } from "../../core/pagination"
import { addDays, assertOwnsCustomer, capacityKind, Day, Id, idInput, okOutput, OK, today, VisitKind, VisitStatus, weekdayOf } from "../shared"
import { dayBeforeIfRunPassed } from "@/lib/messaging/day-before"
import { queueDateMessage } from "@/lib/scheduling/server/notify"
import { timeBooked } from "@/lib/admin/move-rules"
import { timeChosen, windowTold } from "@/lib/portal/window-told"
import { orderDay } from "@/lib/scheduling/server/order-day"
import { checkPlacement } from "../schedule/find"
import { blockedMinutes, capacityAfterBlocks } from "@/lib/admin/calendar"
import { loadBlocks } from "@/lib/jobber-feed"
import { MAX_OFFERED } from "@/lib/pass/server/area-days"
import { loadOffers, namedOffers } from "@/lib/scheduling/server/offers"
import { recommendedOf, recommendedRecord } from "@/lib/scheduling/recommended-record"
import { preferenceDates } from "@/lib/booking/pass-visits"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { SEASON_KINDS, type SeasonKind } from "@/lib/settings/season-windows"
import { bookVisitTime, SLOT_REFUSAL } from "@/lib/scheduling/server/book-time"
import { consumeHold, holderOf } from "@/lib/scheduling/server/holds"
import { AnyOfferOut, noticeFrom, readsWhy } from "../schedule/offers"
import { customerOffers } from "@/lib/scheduling/customer-view"
import { visitName } from "@/lib/events/names"
import { recordEvent, whoOf } from "@/lib/events/record"
import { emitEvent } from "../webhooks/deliver"
import { isRoutePerson, personByAnyId, resolvePersonId } from "../people/handlers"
import { recordChange } from "../passes/queries"
import { loadVisit, visitItems, visitOut, visitsQuery } from "./queries"
import { VisitOut, who } from "./schemas"
import { canSeePerson, inScope, ownOffers, ownPersonId } from "../visible"

const FINAL = ["completed", "cancelled", "skipped"] as const

/** The alias on every input that names a person: `truckId` means the same id for one season. */
export const PersonIdAlias = Id.optional().describe("Alias of personId, kept for one season: the same id (the old truck id is still understood).")

/**
 * Who a visit is assigned to, from an input that may name them either way; the person must be on the schedule and work that weekday.
 * Naming `current`, the person the visit already has, is a no-op and passes those checks, even once that person is out of service.
 */
export async function assignee(ctx: Ctx, input: { personId?: string; truckId?: string }, day: string, current?: string | null, opts: { anyDay?: boolean } = {}) {
  const id = input.personId ?? input.truckId
  if (!id) throw new ApiError("invalid", "Say who takes the visit", [{ path: "personId", message: "Give a person" }])
  const person = await personByAnyId(ctx, id)
  // a tech puts a visit only on a day they may open, their own (`callApi` has already checked the id; this is the second lock)
  if (!person || !canSeePerson(ctx, person.id)) throw notFound("Person")
  if (person.id === current) return person
  if (!isRoutePerson(person)) throw new ApiError("unprocessable", `${person.name} is not in service`)
  if (!opts.anyDay && !person.workingDays.includes(weekdayOf(day))) throw new ApiError("unprocessable", `${person.name} does not work on ${weekdayOf(day)}days`)
  return person
}

/** Visit rows, newest first: the organization's, inside the caller's scope, with whatever else the caller filters by. */
const visitRows = (ctx: Ctx, where: ReturnType<typeof and>, limit: number) =>
  visitsQuery(ctx.db)
    .where(and(eq(s.visit.organizationId, ctx.organizationId), inScope(ctx, s.visit.id, "visit"), where))
    .orderBy(desc(s.visit.createdAt), desc(s.visit.id))
    .limit(limit)

/** Every visit the caller sees, newest first, as `visits.list` answers them, in one pass (at most `WHOLE_LIST_CAP`): the admin's data load. */
export const allVisits = async (ctx: Ctx) => visitItems(ctx, await visitRows(ctx, undefined, WHOLE_LIST_CAP))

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
    const rows = await visitRows(
      ctx,
      and(
        input.from ? gte(s.visit.scheduledOn, input.from) : undefined,
        input.to ? lte(s.visit.scheduledOn, input.to) : undefined,
        personId ? eq(s.visit.personId, personId) : undefined,
        input.status ? eq(s.visit.status, input.status) : undefined,
        input.kind ? eq(s.visit.kind, input.kind) : undefined,
        passJobId ? eq(s.visit.jobId, passJobId) : undefined,
        afterTimeCursor(s.visit.createdAt, s.visit.id, input.cursor),
      ),
      input.limit + 1,
    )
    const result = cursorPage(rows, input.limit, (r) => timeCursor(r.visit))
    return { data: await visitItems(ctx, result.data), next_cursor: result.next_cursor }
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

/**
 * The one placement: the hard rules refuse, the soft ones warn, the day's date text is queued only when asked. `visits.move` and `visits.create` both run it. `personId` names the person; `truckId` is its alias.
 * The office may book over a rule (design decision D10): a visit that is done or canceled, or a person off the schedule, is refused; every other problem `schedule.check` finds (a full day, an overlap, time off,
 * outside the season, outside hours) is answered as a `conflict` with the problems in `issues` and NOTHING changes, until the caller sends `confirm: true`. A confirmed move records what it overrode.
 */
export async function placeVisit(ctx: Ctx, input: { id: string; personId?: string; truckId?: string; scheduledOn: string; startTime?: string; notify?: boolean; note?: string; confirm?: boolean }) {
    const row = await loadVisit(ctx, input.id)
    const visit = row.visit
    // A move never texts on its own (decision D5): the text goes only when the caller says so. A first placement (a new job's day) still sends the date, as it always did.
    // A Late visit (`not-closed`) has a day it is moved from, like a scheduled one.
    const moved = visit.status === "scheduled" || visit.status === "not-closed"
    const notify = input.notify ?? !moved
    if (input.note && !notify) throw new ApiError("invalid", "The note goes in the text. Leave it out when you do not text the customer.")
    if ((FINAL as readonly string[]).includes(visit.status)) throw new ApiError("unprocessable", `A ${visit.status} visit cannot be moved`)
    const person = await assignee(ctx, input, input.scheduledOn, null, { anyDay: true })
    const found = await checkPlacement(ctx, { visitId: visit.id, personId: person.id, day: input.scheduledOn, ...(input.startTime ? { start: input.startTime } : {}) })
    if (found.hard.length) throw new ApiError("unprocessable", found.hard[0]!.words)
    if (found.soft.length && !input.confirm) throw new ApiError("conflict", found.soft.map((c) => c.words).join(" "), found.soft.map((c) => ({ path: c.rule, message: c.words })))
    const overrode = found.soft.map((c) => c.rule)
    // The one writer of a booked time (`bookVisitTime`): the day, the person and the time go in one update, with the fact that the office chose it. A move with no time gives a day only,
    // which clears any time the visit had. The office may double book on purpose, so no race guard here.
    // The time it already had, sent along with a new day or person, is not a new choice: who chose it stays, and a stacked time (nobody's) is not made a promise.
    const kept = Boolean(input.startTime) && input.startTime === visit.startTime
    const chosen = !kept || (await timeChosen(ctx.db, ctx.organizationId, [{ id: visit.id, scheduledOn: visit.scheduledOn, startTime: visit.startTime, isPass: row.isPassVisit }])).has(visit.id)
    await bookVisitTime(ctx.db, { visitId: visit.id, personId: person.id, day: input.scheduledOn, start: input.startTime ?? null, by: "office", keepChoice: kept, guardRace: false })
    // Only the stop order of the two days is kept in order: moving one visit never writes another visit's time (design 5.3).
    await orderDay(ctx.db, { personId: person.id, day: input.scheduledOn }, { stack: false })
    if (moved && visit.personId && visit.scheduledOn && (visit.personId !== person.id || visit.scheduledOn !== input.scheduledOn)) await orderDay(ctx.db, { personId: visit.personId, day: visit.scheduledOn }, { stack: false })
    await ctx.db.update(s.adminAlert).set({ resolvedAt: ctx.now }).where(and(eq(s.adminAlert.organizationId, ctx.organizationId), eq(s.adminAlert.kind, "unplaced"), eq(s.adminAlert.key, visit.id)))
    // The text: a new day, or a new time on a booked visit. A property that must be home is asked "Reply YES or pick another day" and reads Waiting on customer until they answer.
    // A time Ryan chooses is a promise the customer hears (the text carries the window and who is coming), on any kind, booked or not.
    const dayChanged = visit.scheduledOn !== input.scheduledOn
    const timeGiven = Boolean(input.startTime) && input.startTime !== visit.startTime
    const changed = dayChanged || timeGiven || (moved && visit.startChosenBy !== null && (input.startTime ?? null) !== visit.startTime)
    const sameDayTime = moved && !dayChanged && timeGiven
    const [yard] = await ctx.db.select({ mustBeHome: s.property.mustBeHome }).from(s.property).where(eq(s.property.id, visit.propertyId))
    const wantsAnswer = notify && changed && moved && Boolean(yard?.mustBeHome)
    const note = input.note?.trim() || undefined
    const texted = notify && changed
      ? await queueDateMessage(ctx.db, visit, moved ? "date-moved" : "date-set", input.scheduledOn, moved ? { key: `moved-${visit.id}-${randomUUID()}`, note, asked: wantsAnswer, told: Boolean(input.startTime) && chosen, sameDay: sameDayTime } : {})
      : false
    // Told about a visit that is tomorrow after today's day-before run has gone: that message goes now, once (day-before.ts). A move that tells nobody sends nothing here either.
    if (texted) await dayBeforeIfRunPassed(ctx.db, visit.id, ctx.now)
    // Waiting on customer only when the ask went out: a customer who could not be reached was asked nothing
    const asked = wantsAnswer && texted
    await emitEvent(ctx.db, ctx.organizationId, moved ? "visit.moved" : "visit.scheduled", { visitId: visit.id, ...who(person.id), scheduledOn: input.scheduledOn, from: moved ? { ...who(visit.personId), scheduledOn: visit.scheduledOn } : null }, {
      about: "visit", aboutId: visit.id, customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, who: whoOf(ctx), at: ctx.now,
      // `asked` is the fact Waiting on customer is read from (no column): a later move, a customer's own pick or `visit.confirmed` ends it
      detail: { name: visitName(visit.kind), day: input.scheduledOn, from: moved ? visit.scheduledOn : null, personId: person.id, texted, ...(notify ? {} : { quiet: true }), ...(asked ? { asked: true } : {}), ...(note ? { note } : {}), ...(input.startTime && chosen ? { startTime: input.startTime } : {}), ...(sameDayTime ? { sameDay: true } : {}), ...(overrode.length ? { overrode } : {}) },
    })
    return visitOut(ctx, await loadVisit(ctx, visit.id))
}

export const visitsMove = defineHandler({
  name: "visits.move",
  tech: { refs: (i) => [["visit", i.id], ["person", i.personId ?? i.truckId]] },
  method: "POST",
  path: "/visits/{id}/move",
  scope: "write",
  summary: "Put a visit on a person and a day (and a start). The office may book over a rule: a visit that is done or canceled, or a person off the schedule, is refused; anything else `schedule.check` finds (an overlap, time off, a full day, outside their hours or the service's dates) is answered as a 409 `conflict` with the problems in `issues` and nothing changes, until the call is sent again with `confirm: true`. A move texts no one unless `notify` is true. `personId` names them; `truckId` is the same id for one season.",
  input: z.object({
    id: Id, personId: Id.optional(), truckId: PersonIdAlias, scheduledOn: Day, startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    confirm: z.boolean().optional().describe("Book it although `schedule.check` finds a soft problem; the move's event records which rules were overridden."),
    notify: z.boolean().optional().describe("Text the customer the new day (and time) with the visit's link. Default false: a move never texts on its own; the Schedule's Notify the customer sends the ready message."),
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
 * The visit and its open job, for the two calls a customer makes about their own day. Any visit whose service is booked online may be moved, on a
 * pass or on a one-off job (`picksOnline`, what the account's button reads; a quoted or inactive service is set with the office, whose own calls are
 * not held to it); the job must be sold and open (a pass: `passStatus` active). A customer's
 * booked day may change until the closed days before its day (`withinCutoff`, the one rule; 24 hours by default); office staff are not held to that.
 */
async function loadPickable(ctx: Ctx, id: string) {
  const row = await loadVisit(ctx, id)
  const { visit } = row
  assertOwnsCustomer(ctx, visit.customerId)
  const [job] = await ctx.db.select({ soldOn: s.job.soldOn, cancelledAt: s.job.cancelledAt, season: s.job.season }).from(s.job).where(eq(s.job.id, visit.jobId))
  if (!job) throw notFound("Job")
  if (row.isPassVisit ? passStatus(job, today(ctx)) !== "active" : !job.soldOn || job.cancelledAt) throw new ApiError("unprocessable", row.isPassVisit ? "This pass is not open" : "This job is not open")
  if (!(PICKABLE as readonly string[]).includes(visit.status)) throw new ApiError("unprocessable", `A ${visit.status} visit has no day to pick`)
  await assertBeforeCutoff(ctx, visit)
  const { online, serviceKey } = await loadVisitService(ctx.db, visit, row.isPassVisit)
  if (!online && isCustomerCaller(ctx)) throw new ApiError("unprocessable", dayByTextRefusal(await loadCompany(ctx.db, ctx.organizationId)))
  return { row, visit, season: job.season ?? 0, serviceKey }
}

/**
 * The days a visit may be moved to, for `visits.areaDays` and `visits.pick` alike, so a day shown is a day accepted. A Season Pass visit that
 * carries a Preference (Hannah, Dec 16 2026) is offered the open days inside that Preference's dates first; days outside it only fill the list
 * when the Preference holds fewer than `count`, and it is all the season's open days once the Preference has passed. One time is recommended,
 * the Preference's own when it has one. A later `page` is the plain rule.
 */
async function pickableOffers(ctx: Ctx, p: Awaited<ReturnType<typeof loadPickable>>, opts: { count: number; page?: number; holder?: boolean }) {
  const { row, visit, season, serviceKey } = p
  const ask = async (extra: { count: number; within?: { from: string; to: string }; excludeDays?: string[] }) =>
    ownOffers(ctx, await namedOffers(ctx.db, visit.organizationId, await loadOffers(ctx.db, { organizationId: visit.organizationId, kind: visit.kind, serviceKey, town: row.town, visitId: visit.id, season, today: today(ctx), noticeFrom: noticeFrom(ctx), onlyPersonId: ownPersonId(ctx), page: opts.page, ...(opts.holder ? { holder: holderOf(ctx), now: ctx.now } : {}), ...extra, excludeDays: [...(visit.scheduledOn ? [visit.scheduledOn] : []), ...(extra.excludeDays ?? [])] })))
  const within = opts.page ? null : await preferenceSpan(ctx, visit, season)
  if (!within) return ask({ count: opts.count })
  const inside = await ask({ count: opts.count, within })
  if (inside.length >= opts.count) return inside
  const rest = await ask({ count: opts.count, excludeDays: inside.map((o) => o.day) })
  const filler = rest.slice(0, opts.count - inside.length).map((o) => (inside.length ? { ...o, best: false, slots: o.slots.map((x) => ({ ...x, recommended: false })) } : o))
  return [...inside, ...filler].sort((a, b) => a.day.localeCompare(b.day))
}

/** The dates of a Season Pass visit's Preference in its season; null for a visit with none, a kind with no season, or a Preference that has passed. */
async function preferenceSpan(ctx: Ctx, visit: { kind: string; preference: "earlier" | "recommended" | "later" | null }, season: number) {
  if (!visit.preference || !season || !(SEASON_KINDS as readonly string[]).includes(visit.kind)) return null
  const timing = await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })
  const window = timing.windows[visit.kind as SeasonKind]
  const span = preferenceDates({ kind: visit.kind as SeasonKind, opens: `${season}-${window.opens}`, closes: `${season}-${window.closes}` }, timing)[visit.preference]
  return span.to > today(ctx) ? span : null
}

export const visitsAreaDays = defineHandler({
  name: "visits.areaDays",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "GET",
  path: "/visits/{id}/area-days",
  scope: "read",
  customerSelf: true,
  visitLink: true,
  summary: "The days a visit could take, whatever its service (on a pass or a one-off job), from the one offer rule (docs/plans/2026-11-18-scheduling-engine-design.md, section 4): tomorrow at the earliest, the service's bookable dates, a gap of the service's length in someone's hours, soonest days first with nearness to work already on the road ordering them. Up to `count` (default three, at most five; the portal's Reschedule asks for five), never the visit's present day. A Season Pass visit with a Preference is offered the open days inside that Preference's dates first, other days only filling the list. `days` is the dates in order; `offers` adds each day's label, whether it is the one to preselect, and the open start times with the person each belongs to. A customer asks only about their own visit, only until 24 hours before its day, and only for a service booked online (a quoted or inactive one is set with the office).",
  input: z.object({ id: Id, count: z.coerce.number().int().min(1).max(MAX_OFFERED).optional().describe("How many days to offer; three when left out."), page: z.coerce.number().int().min(0).max(10).optional().describe("0 is the soonest five days; 1 the next five, ranked the same way.") }),
  output: z.object({ days: z.array(Day), offers: z.array(AnyOfferOut).describe("The office reads the full offer; a customer or a one-visit link reads each day's open times with one marked `recommended` and nothing about why.") }),
  async run(ctx, input) {
    const picked = await loadPickable(ctx, input.id)
    const offers = await pickableOffers(ctx, picked, { count: input.count ?? 3, page: input.page })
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
  summary: "A customer picks one of the offered days, and one of that day's open start times, for their visit (a pass visit or a one-off job of any service booked online), to set it or to change it. The visit lands on that day and time with the person whose slot it is, the time is saved as chosen (nothing automatic moves it) and the customer is texted the date and time (emailed when there is no phone number number). A day or time that is not on offer, or was taken a moment ago, is refused. A `start` left out books the day only, as before; the caller's own hold on the slot (schedule.hold) is used up.",
  input: z.object({ id: Id, day: Day, start: z.string().regex(/^\d{2}:\d{2}$/).optional().describe("HH:MM, Mountain: one of the open start times offered for that day.") }),
  output: VisitOut,
  async run(ctx, input) {
    const picked = await loadPickable(ctx, input.id)
    const { visit } = picked
    // a tech picks only among their own open starts, so the visit stays theirs; the caller's own holds are not busy to them
    const offers = await pickableOffers(ctx, picked, { count: MAX_OFFERED, holder: true })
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
      await orderDay(ctx.db, { personId: slot.personId, day: input.day }, { stack: false })
      if (moved && visit.personId && visit.scheduledOn && (visit.personId !== slot.personId || visit.scheduledOn !== input.day)) await orderDay(ctx.db, { personId: visit.personId, day: visit.scheduledOn }, { stack: false })
    }
    await recordChange(ctx, { customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, kind: "day-picked", eventKind: moved ? "visit.moved" : "visit.scheduled", detail: { visit: visit.kind, name: visitName(visit.kind), day: input.day, person: slot.personName, personId: slot.personId, from: moved ? visit.scheduledOn : null, ...(input.start ? { startTime: input.start } : {}), ...recommendedRecord(recommendedOf(offers), input) } })
    // `recordChange` above writes the event (who is the customer); the outbound webhook does not record it a second time.
    await emitEvent(ctx.db, ctx.organizationId, moved ? "visit.moved" : "visit.scheduled", { visitId: visit.id, ...who(slot.personId), scheduledOn: input.day, from: moved ? { ...who(visit.personId), scheduledOn: visit.scheduledOn } : null })
    const told = await queueDateMessage(ctx.db, visit, moved ? "date-moved" : "date-set", input.day, input.start ? { told: true } : {})
    // Picked for tomorrow after today's day-before run has gone: that message goes now, once.
    if (told || isCustomerCaller(ctx)) await dayBeforeIfRunPassed(ctx.db, visit.id, ctx.now)
    // A customer moving their own day is news for Home; Ryan finds it as a row, with who has the visit now.
    if (moved && isCustomerCaller(ctx)) await alertCustomerChange(ctx, visit, { change: "moved", from: visit.scheduledOn, to: input.day, who: slot.personName })
    return visitOut(ctx, await loadVisit(ctx, visit.id))
  },
})
