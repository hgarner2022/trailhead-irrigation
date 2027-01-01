import "server-only"
import { and, asc, eq, gte, inArray, isNull, lte, notInArray, or, ne } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { clockToMinutes, hoursSpan } from "@/components/blocks/time-grid-model"
import { requestRowWords, requestWords } from "@/components/blocks/time-off-requests"
import { shortDay } from "@/lib/admin/format"
import { HHMM } from "@/lib/admin/people"
import { readAppUrl } from "@/lib/env"
import { queueStaffMessage, queueStaffNote } from "@/lib/messaging/queue"
import { daysOf, insideTimeOff } from "@/lib/scheduling/time-off"
import { loadTimeOff, type TimeOffRow } from "@/lib/scheduling/server/time-off"
import { defaultMinutes } from "@/lib/scheduling/types"
import { ApiError, notFound } from "../../core/errors"
import type { Ctx } from "../../core/context"
import { defineHandler } from "../../core/handler"
import { byPrincipal, Day, Id } from "../shared"
import { loadPerson, resolvePersonId } from "../people/handlers"
import { logSettingsChanges } from "../settings/log"
import { canSeePerson, inScope, isTech } from "../visible"

// A person's time off (docs/plans/2026-11-25-scheduler-design.md, 5.1, 6.1 and 7.9). Whole days or blocked hours; the offer rule, the scheduler and the day's
// open time read it as busy time, so nothing is offered or booked into it. The office may still book over it (`visits.move` and `visits.create` do not
// refuse), and adding time off over booked visits lists them and moves nothing. An admin sets anyone's; a tech sets only their own (the `person` ref
// in `tech` below answers not found for a colleague, the same as a person who does not exist). Removing sets `removed_at`: nothing is deleted.
// One row is one day, so each day can be removed alone, as Settings, People lists them; a span of days is the rows of its days.
// What a TECH adds is a request (Dec 28 2026, docs/plans/2026-12-28-personal-settings-time-off-research.md): its rows are "pending" and block nothing
// until an admin answers (`decide`). The rows of one Add share a `request_id`, so a span is one request with one answer and one Withdraw. An admin's
// add, their own or somebody's, is "approved" at once. A request raises one Home row and an email to the admins; the answer is emailed to the person.

export const NOTE_MAX = 140
/** The most days one call adds. */
export const MAX_DAYS = 31

export const TimeOffOut = z.object({
  id: Id,
  personId: Id,
  fromDay: Day,
  toDay: Day,
  startTime: z.string().nullable().describe("\"HH:MM\"; null with endTime null is the whole day."),
  endTime: z.string().nullable(),
  note: z.string().nullable().describe("Staff only."),
  createdBy: z.string(),
  createdAt: z.string(),
  status: z.enum(["pending", "approved", "declined"]).describe("\"pending\" is a request nobody has answered; only \"approved\" time blocks the schedule."),
})
type TimeOffOutType = z.infer<typeof TimeOffOut>

const out = (r: TimeOffRow): TimeOffOutType => ({ id: r.id, personId: r.personId, fromDay: r.fromDay, toDay: r.toDay, startTime: r.startTime, endTime: r.endTime, note: r.note, createdBy: r.createdBy, createdAt: r.createdAt.toISOString(), status: r.status })

const Hhmm = z.string().regex(HHMM, "Use a time like 13:00")

/** "Mon, Nov 30, all day" or "Fri, Nov 20, 12 to 2 pm", the way Settings, People words one. */
function words(r: Pick<TimeOffRow, "fromDay" | "toDay" | "startTime" | "endTime">): string {
  const what = r.startTime && r.endTime ? hoursSpan(clockToMinutes(r.startTime)!, clockToMinutes(r.endTime)!) : "all day"
  return `${shortDay(r.fromDay)}${r.toDay === r.fromDay ? "" : ` to ${shortDay(r.toDay)}`}, ${what}`
}

/** The Home row's kind; its key is the request's id. */
const REQUEST_ALERT = "time-off-request"

/** A request as the words and the screens read it. */
const asWords = (r: Pick<TimeOffRow, "fromDay" | "toDay" | "startTime" | "endTime">) => ({ from: r.fromDay, to: r.toDay, start: clockToMinutes(r.startTime), end: clockToMinutes(r.endTime) })

/** The request is answered or taken back: its Home row has nothing left to ask. */
async function resolveAlert(ctx: Ctx, requestId: string) {
  await ctx.db.update(s.adminAlert).set({ resolvedAt: ctx.now }).where(and(eq(s.adminAlert.organizationId, ctx.organizationId), eq(s.adminAlert.kind, REQUEST_ALERT), eq(s.adminAlert.key, requestId), isNull(s.adminAlert.resolvedAt)))
}

/** The rows of one request that still stand (an older row with no request id is a request of itself). */
async function requestRows(ctx: Ctx, id: string): Promise<TimeOffRow[]> {
  return ctx.db
    .select()
    .from(s.timeOff)
    .where(and(eq(s.timeOff.organizationId, ctx.organizationId), isNull(s.timeOff.removedAt), or(eq(s.timeOff.requestId, id), and(isNull(s.timeOff.requestId), eq(s.timeOff.id, id)))))
    .orderBy(asc(s.timeOff.fromDay), asc(s.timeOff.id))
}

/** The first and last day of a request's rows, with the hours they share. */
const spanned = (rows: TimeOffRow[]) => ({ fromDay: rows[0]!.fromDay, toDay: rows[rows.length - 1]!.toDay, startTime: rows[0]!.startTime, endTime: rows[0]!.endTime })

export const scheduleTimeOffList = defineHandler({
  name: "schedule.timeOff.list",
  tech: { refs: (i) => [["person", i.personId]] },
  method: "GET",
  path: "/schedule/time-off",
  scope: "read",
  summary: "The approved time off that touches a range of days, soonest first, for everyone or for one person. A tech reads only their own.",
  input: z.object({ from: Day, to: Day.optional().describe("The last day; left out, every day from `from` on."), personId: Id.optional() }),
  output: z.object({ data: z.array(TimeOffOut) }),
  async run(ctx, input) {
    const personId = input.personId ? await resolvePersonId(ctx, input.personId) : undefined
    const rows = await loadTimeOff(ctx.db, ctx.organizationId, input.from, input.to, personId)
    return { data: rows.filter((r) => canSeePerson(ctx, r.personId)).map(out) }
  },
})

/** The visits of the person that sit inside the time off, as "Cassie, Erie": a visit with no time is inside only a whole day off. They are listed and never moved. */
async function visitsInside(ctx: Ctx, input: { personId: string; fromDay: string; toDay: string; startTime: string | null; endTime: string | null }): Promise<{ id: string; label: string }[]> {
  const rows = await ctx.db
    .select({ id: s.visit.id, day: s.visit.scheduledOn, startTime: s.visit.startTime, minutes: s.visit.durationMinutes, kind: s.visit.kind, first: s.customer.firstName, town: s.property.town })
    .from(s.visit)
    .innerJoin(s.customer, eq(s.customer.id, s.visit.customerId))
    .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
    .where(and(eq(s.visit.organizationId, ctx.organizationId), eq(s.visit.personId, input.personId), gte(s.visit.scheduledOn, input.fromDay), lte(s.visit.scheduledOn, input.toDay), notInArray(s.visit.status, ["cancelled", "skipped"]), inScope(ctx, s.visit.id, "visit")))
    .orderBy(asc(s.visit.scheduledOn), asc(s.visit.startTime), asc(s.visit.id))
  return rows
    .filter((r) => insideTimeOff(input, clockToMinutes(r.startTime), r.minutes ?? defaultMinutes(r.kind)))
    .map((r) => ({ id: r.id, label: `${r.first}, ${r.town}` }))
}

export const scheduleTimeOffAdd = defineHandler({
  name: "schedule.timeOff.add",
  tech: { refs: (i) => [["person", i.personId]] },
  method: "POST",
  path: "/schedule/time-off",
  scope: "write",
  status: 201,
  summary: "Add time off for a person: whole days when no times are given, else the hours on each day from `fromDay` to `toDay`. Each day is its own row. What a tech adds is a request (\"pending\") that blocks nothing until an admin answers it; an admin's is approved at once, and nothing is offered or booked into it. Visits already inside it are listed in `visitsInside` and stay where they are. An admin may add anyone's; a tech only their own.",
  input: z.object({
    personId: Id,
    fromDay: Day,
    toDay: Day.optional().describe("The last day; left out, the same day."),
    startTime: Hhmm.optional(),
    endTime: Hhmm.optional(),
    note: z.string().trim().max(NOTE_MAX).optional().describe("Staff only."),
  }),
  output: z.object({ data: z.array(TimeOffOut), visitsInside: z.array(z.object({ id: Id, label: z.string() })) }),
  async run(ctx, input) {
    const toDay = input.toDay ?? input.fromDay
    if (toDay < input.fromDay) throw new ApiError("unprocessable", "The last day is before the first day.")
    if ((input.startTime === undefined) !== (input.endTime === undefined)) throw new ApiError("unprocessable", "Give both times or neither.")
    if (input.startTime && input.endTime && input.endTime <= input.startTime) throw new ApiError("unprocessable", "The end is before the start.")
    const days = daysOf({ fromDay: input.fromDay, toDay })
    if (days.length > MAX_DAYS || days[days.length - 1] !== toDay) throw new ApiError("unprocessable", `At most ${MAX_DAYS} days at a time.`)
    const person = await loadPerson(ctx, await resolvePersonId(ctx, input.personId))
    const asks = isTech(ctx)
    const requestId = `tor_${crypto.randomUUID()}`
    const base = { organizationId: ctx.organizationId, personId: person.id, startTime: input.startTime ?? null, endTime: input.endTime ?? null, note: input.note || null, createdBy: byPrincipal(ctx), status: asks ? ("pending" as const) : ("approved" as const), requestId }
    // A day already off (or, for a tech, already asked for) with the same hours is not added a second time (a second press, or a span that overlaps one saved earlier): the saved row is answered.
    const standing = await ctx.db
      .select()
      .from(s.timeOff)
      .where(and(eq(s.timeOff.organizationId, ctx.organizationId), eq(s.timeOff.personId, person.id), isNull(s.timeOff.removedAt), inArray(s.timeOff.status, asks ? ["approved", "pending"] : ["approved"]), gte(s.timeOff.toDay, input.fromDay), lte(s.timeOff.fromDay, toDay)))
    const have = new Map(standing.filter((r) => r.fromDay === r.toDay && r.startTime === base.startTime && r.endTime === base.endTime).map((r) => [r.fromDay, r]))
    const fresh = days.filter((d) => !have.has(d))
    const added = fresh.length ? await ctx.db.insert(s.timeOff).values(fresh.map((d) => ({ ...base, fromDay: d, toDay: d }))).returning() : []
    const byDay = new Map(added.map((r) => [r.fromDay, r]))
    const rows = days.map((d) => (byDay.get(d) ?? have.get(d))!)
    const span = { fromDay: input.fromDay, toDay, startTime: base.startTime, endTime: base.endTime }
    if (fresh.length && asks) {
      const message = requestRowWords({ id: requestId, personId: person.id, personName: person.name, ...asWords(span), note: base.note ?? "", state: "pending" })
      await ctx.db.insert(s.adminAlert).values({ organizationId: ctx.organizationId, kind: REQUEST_ALERT, key: requestId, message }).onConflictDoNothing()
      await queueStaffMessage(ctx.db, ctx.organizationId, "admin-alert", `${REQUEST_ALERT}:${requestId}`, { origin: readAppUrl(), title: message, detail: base.note || "Nothing is blocked on the Schedule until it is approved.", path: "/admin" })
    }
    if (fresh.length && !asks) await logSettingsChanges(ctx, [{ field: `${person.name} time off`, from: "None", to: words(span) }])
    return { data: rows.map(out), visitsInside: await visitsInside(ctx, { personId: person.id, ...span }) }
  },
})

export const TimeOffRequestOut = z.object({
  id: Id,
  personId: Id,
  personName: z.string(),
  fromDay: Day,
  toDay: Day,
  startTime: z.string().nullable(),
  endTime: z.string().nullable(),
  note: z.string().nullable(),
  status: z.enum(["pending", "approved", "declined"]),
  declineNote: z.string().nullable(),
  visitsInside: z.array(z.object({ id: Id, label: z.string() })).describe("While it waits: the visits already on those days, which stay where they are."),
})

export const scheduleTimeOffRequests = defineHandler({
  name: "schedule.timeOff.requests",
  tech: { refs: (i) => [["person", i.personId]] },
  method: "GET",
  path: "/schedule/time-off/requests",
  scope: "read",
  summary: "Time off as requests, the days of one Add together: waiting, approved and declined, from today on. A tech reads only their own.",
  input: z.object({ from: Day.describe("Requests that end on or after this day."), personId: Id.optional() }),
  output: z.object({ data: z.array(TimeOffRequestOut) }),
  async run(ctx, input) {
    const personId = input.personId ? await resolvePersonId(ctx, input.personId) : undefined
    const found = await ctx.db
      .select({ row: s.timeOff, name: s.person.name })
      .from(s.timeOff)
      .innerJoin(s.person, eq(s.person.id, s.timeOff.personId))
      .where(and(eq(s.timeOff.organizationId, ctx.organizationId), isNull(s.timeOff.removedAt), or(gte(s.timeOff.toDay, input.from), eq(s.timeOff.status, "pending")), personId ? eq(s.timeOff.personId, personId) : undefined))
      .orderBy(asc(s.timeOff.fromDay), asc(s.timeOff.id))
    const groups = new Map<string, { name: string; rows: TimeOffRow[] }>()
    for (const f of found) {
      if (!canSeePerson(ctx, f.row.personId)) continue
      const id = f.row.requestId ?? f.row.id
      const group = groups.get(id) ?? { name: f.name, rows: [] }
      group.rows.push(f.row)
      groups.set(id, group)
    }
    const data = await Promise.all(
      [...groups].map(async ([id, { name, rows }]) => {
        const span = spanned(rows)
        const { personId: who, status, note, declineNote } = rows[0]!
        return { id, personId: who, personName: name, ...span, note, status, declineNote, visitsInside: status === "pending" ? await visitsInside(ctx, { personId: who, ...span }) : [] }
      }),
    )
    return { data }
  },
})

export const scheduleTimeOffWithdraw = defineHandler({
  name: "schedule.timeOff.withdraw",
  tech: "filtered",
  method: "DELETE",
  path: "/schedule/time-off/requests/{id}",
  scope: "write",
  summary: "Take back a whole request, or give back a whole stretch of approved time off: every day of it is removed. A tech only their own; a colleague's answers not found.",
  input: z.object({ id: Id }),
  output: z.object({ removed: z.number() }),
  async run(ctx, input) {
    const rows = await requestRows(ctx, input.id)
    if (rows.length === 0 || !canSeePerson(ctx, rows[0]!.personId)) throw notFound("Time off")
    const person = await loadPerson(ctx, rows[0]!.personId)
    await ctx.db.update(s.timeOff).set({ removedAt: ctx.now }).where(inArray(s.timeOff.id, rows.map((r) => r.id)))
    await resolveAlert(ctx, input.id)
    if (rows[0]!.status === "approved") await logSettingsChanges(ctx, [{ field: `${person.name} time off`, from: words(spanned(rows)), to: "Removed" }])
    return { removed: rows.length }
  },
})

export const scheduleTimeOffDecide = defineHandler({
  name: "schedule.timeOff.decide",
  tech: "deny",
  method: "POST",
  path: "/schedule/time-off/requests/{id}/decide",
  scope: "write",
  summary: "Answer a waiting request: approve makes it time off, decline keeps it with an optional line. The person is told by email. A request already answered or withdrawn is refused.",
  input: z.object({ id: Id, answer: z.enum(["approve", "decline"]), note: z.string().trim().max(NOTE_MAX).optional().describe("With decline: a line for the person.") }),
  output: z.object({ status: z.enum(["approved", "declined"]), told: z.boolean().describe("Whether the person has an email to be told at."), visitsInside: z.array(z.object({ id: Id, label: z.string() })) }),
  async run(ctx, input) {
    const status = input.answer === "approve" ? ("approved" as const) : ("declined" as const)
    const declineNote = status === "declined" ? input.note || null : null
    // one conditional update: two presses, or two admins, answer it once
    const rows = await ctx.db
      .update(s.timeOff)
      .set({ status, declineNote, decidedBy: byPrincipal(ctx), decidedAt: ctx.now })
      .where(and(eq(s.timeOff.organizationId, ctx.organizationId), eq(s.timeOff.requestId, input.id), eq(s.timeOff.status, "pending"), isNull(s.timeOff.removedAt)))
      .returning()
    if (rows.length === 0) throw new ApiError("conflict", "That request was already answered or withdrawn.")
    rows.sort((a, b) => a.fromDay.localeCompare(b.fromDay))
    const span = spanned(rows)
    const person = await loadPerson(ctx, rows[0]!.personId)
    await resolveAlert(ctx, input.id)
    // the office may have entered the same time while it waited: the request's rows stand and the other copy goes, one row a day
    if (status === "approved") for (const r of rows) await ctx.db.update(s.timeOff).set({ removedAt: ctx.now }).where(and(eq(s.timeOff.organizationId, ctx.organizationId), eq(s.timeOff.personId, r.personId), eq(s.timeOff.fromDay, r.fromDay), eq(s.timeOff.toDay, r.toDay), r.startTime ? eq(s.timeOff.startTime, r.startTime) : isNull(s.timeOff.startTime), r.endTime ? eq(s.timeOff.endTime, r.endTime) : isNull(s.timeOff.endTime), eq(s.timeOff.status, "approved"), isNull(s.timeOff.removedAt), ne(s.timeOff.id, r.id), or(isNull(s.timeOff.requestId), ne(s.timeOff.requestId, input.id))))
    if (status === "approved") await logSettingsChanges(ctx, [{ field: `${person.name} time off`, from: "None", to: words(span) }])
    const title = `Time off ${status}: ${requestWords(asWords(span))}`
    if (person.email) await queueStaffNote(ctx.db, ctx.organizationId, person.email, `${REQUEST_ALERT}:${input.id}:${status}`, { origin: readAppUrl(), title, detail: declineNote ?? "", path: "/admin/profile" })
    return { status, told: Boolean(person.email), visitsInside: status === "approved" ? await visitsInside(ctx, { personId: person.id, ...span }) : [] }
  },
})

export const scheduleTimeOffRemove = defineHandler({
  name: "schedule.timeOff.remove",
  tech: "filtered",
  method: "DELETE",
  path: "/schedule/time-off/{id}",
  scope: "write",
  summary: "Remove one day of time off. The row stays with `removed_at` set (nothing is deleted); the hours open again for the offer rule. A tech may remove only their own; a colleague's answers not found.",
  input: z.object({ id: Id }),
  output: z.object({ timeOff: TimeOffOut, removedAt: z.string() }),
  async run(ctx, input) {
    const [row] = await ctx.db.select().from(s.timeOff).where(and(eq(s.timeOff.id, input.id), eq(s.timeOff.organizationId, ctx.organizationId)))
    if (!row || row.removedAt || !canSeePerson(ctx, row.personId)) throw notFound("Time off")
    const person = await loadPerson(ctx, row.personId)
    await ctx.db.update(s.timeOff).set({ removedAt: ctx.now }).where(eq(s.timeOff.id, row.id))
    if (row.requestId && (await requestRows(ctx, row.requestId)).length === 0) await resolveAlert(ctx, row.requestId)
    if (row.status === "approved") await logSettingsChanges(ctx, [{ field: `${person.name} time off`, from: words(row), to: "Removed" }])
    return { timeOff: out(row), removedAt: ctx.now.toISOString() }
  },
})
