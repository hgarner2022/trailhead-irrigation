import "server-only"
import { and, asc, eq, gte, lte, notInArray } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { clockToMinutes, hoursSpan } from "@/components/blocks/time-grid-model"
import { shortDay } from "@/lib/admin/format"
import { HHMM } from "@/lib/admin/people"
import { daysOf, insideTimeOff } from "@/lib/scheduling/time-off"
import { loadTimeOff, type TimeOffRow } from "@/lib/scheduling/server/time-off"
import { defaultMinutes } from "@/lib/scheduling/types"
import { ApiError, notFound } from "../../core/errors"
import type { Ctx } from "../../core/context"
import { defineHandler } from "../../core/handler"
import { byPrincipal, Day, Id } from "../shared"
import { loadPerson, resolvePersonId } from "../people/handlers"
import { logSettingsChanges } from "../settings/log"
import { canSeePerson, inScope } from "../visible"

// A person's time off (docs/plans/2026-11-25-scheduler-design.md, 5.1, 6.1 and 7.9). Whole days or blocked hours; the offer rule, the scheduler and the day's
// open time read it as busy time, so nothing is offered or booked into it. The office may still book over it (`visits.move` and `visits.create` do not
// refuse), and adding time off over booked visits lists them and moves nothing. An admin sets anyone's; a tech sets only their own (the `person` ref
// in `tech` below answers not found for a colleague, the same as a person who does not exist). Removing sets `removed_at`: nothing is deleted.
// One row is one day, so each day can be removed alone, as Settings, People lists them; a span of days is the rows of its days.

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
})
type TimeOffOutType = z.infer<typeof TimeOffOut>

const out = (r: TimeOffRow): TimeOffOutType => ({ id: r.id, personId: r.personId, fromDay: r.fromDay, toDay: r.toDay, startTime: r.startTime, endTime: r.endTime, note: r.note, createdBy: r.createdBy, createdAt: r.createdAt.toISOString() })

const Hhmm = z.string().regex(HHMM, "Use a time like 13:00")

/** "Mon, Nov 30, all day" or "Fri, Nov 20, 12 to 2 pm", the way Settings, People words one. */
function words(r: Pick<TimeOffRow, "fromDay" | "toDay" | "startTime" | "endTime">): string {
  const what = r.startTime && r.endTime ? hoursSpan(clockToMinutes(r.startTime)!, clockToMinutes(r.endTime)!) : "all day"
  return `${shortDay(r.fromDay)}${r.toDay === r.fromDay ? "" : ` to ${shortDay(r.toDay)}`}, ${what}`
}

export const scheduleTimeOffList = defineHandler({
  name: "schedule.timeOff.list",
  tech: { refs: (i) => [["person", i.personId]] },
  method: "GET",
  path: "/schedule/time-off",
  scope: "read",
  summary: "The time off that touches a range of days, soonest first, for everyone or for one person. A tech reads only their own.",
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
  summary: "Add time off for a person: whole days when no times are given, else the hours on each day from `fromDay` to `toDay`. Each day is its own row. Nothing is offered or booked into it. Visits already inside it are listed in `visitsInside` and stay where they are. An admin may add anyone's; a tech only their own.",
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
    const base = { organizationId: ctx.organizationId, personId: person.id, startTime: input.startTime ?? null, endTime: input.endTime ?? null, note: input.note || null, createdBy: byPrincipal(ctx) }
    // A day already off for the same hours is not added a second time (a second press, or a span that overlaps one saved earlier): the saved row is answered.
    const saved = (await loadTimeOff(ctx.db, ctx.organizationId, input.fromDay, toDay, person.id)).filter((r) => r.fromDay === r.toDay && r.startTime === base.startTime && r.endTime === base.endTime)
    const have = new Map(saved.map((r) => [r.fromDay, r]))
    const fresh = days.filter((d) => !have.has(d))
    const added = fresh.length ? await ctx.db.insert(s.timeOff).values(fresh.map((d) => ({ ...base, fromDay: d, toDay: d }))).returning() : []
    const byDay = new Map(added.map((r) => [r.fromDay, r]))
    const rows = days.map((d) => (byDay.get(d) ?? have.get(d))!)
    if (fresh.length) await logSettingsChanges(ctx, [{ field: `${person.name} time off`, from: "None", to: words({ fromDay: input.fromDay, toDay, startTime: base.startTime, endTime: base.endTime }) }])
    return { data: rows.map(out), visitsInside: await visitsInside(ctx, { personId: person.id, fromDay: input.fromDay, toDay, startTime: base.startTime, endTime: base.endTime }) }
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
    await logSettingsChanges(ctx, [{ field: `${person.name} time off`, from: words(row), to: "Removed" }])
    return { timeOff: out(row), removedAt: ctx.now.toISOString() }
  },
})
