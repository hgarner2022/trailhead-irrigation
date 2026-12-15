import "server-only"
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { defineHandler } from "../../core/handler"
import { Day, Id, today } from "../shared"
import { MAX_OFFERED } from "@/lib/pass/server/area-days"
import { holderOf } from "@/lib/scheduling/server/holds"
import { preferenceSpan } from "@/lib/scheduling/preference-span"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { loadOffers, namedOffers } from "@/lib/scheduling/server/offers"
import { ownOffers } from "../visible"

/** The most visits one call asks about (the Unscheduled panel's rows). */
export const MAX_SUGGESTED = 50
/** Visits asked about at once: each one reads the booked days again, so a long list is taken in small groups. */
const AT_ONCE = 6

/** One offered day for a visit: the day, the rule's first open start of it (least added drive first) and the person whose start that is. */
export const SuggestedDay = z.object({
  day: Day,
  best: z.boolean().describe("The one day the rule preselects for this visit."),
  start: z.string().describe("HH:MM, Mountain: the day's first open start (least added drive first)."),
  end: z.string().describe("HH:MM: the start plus the visit's length."),
  personId: Id,
  personName: z.string(),
  added: z.number().describe("Minutes of drive this start adds to the person's day."),
})
export type SuggestedDay = z.infer<typeof SuggestedDay>

export const SuggestedVisit = z.object({ id: Id, days: z.array(SuggestedDay).describe("The offered days in the rule's order; empty when the service has no open day in its dates.") })
export type SuggestedVisit = z.infer<typeof SuggestedVisit>

export const scheduleSuggest = defineHandler({
  name: "schedule.suggest",
  tech: { refs: (i) => i.visitIds.map((id) => ["visit", id] as const) },
  method: "POST",
  path: "/schedule/suggest",
  scope: "read",
  summary: `The days the one offer rule (docs/plans/2026-11-18-scheduling-engine-design.md, section 4) would offer for each of up to ${MAX_SUGGESTED} visits that still need a day or may be moved: tomorrow at the earliest, the visit's own yard, length, kind and service dates, soonest days first, up to five. Each day carries the rule's first open start of it and the person it belongs to, and \`best\` marks the day the rule preselects. A visit that is complete, canceled or skipped, on a job that is not sold or is canceled, or not in this organization is left out of the answer; a visit whose service has no open day in its dates comes back with no days. Only reads: nothing is held, booked, recorded or sent (a POST only because the list of visits is long). A tech asks only about their own visits and is offered only their own starts.`,
  input: z.object({ visitIds: z.array(Id).min(1).max(MAX_SUGGESTED) }),
  output: z.object({ visits: z.array(SuggestedVisit) }),
  async run(ctx, input) {
    const ids = [...new Set(input.visitIds)]
    const rows = await ctx.db
      .select({ id: s.visit.id, kind: s.visit.kind, day: s.visit.scheduledOn, town: s.property.town, season: s.job.season, preference: s.visit.preference })
      .from(s.visit)
      .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
      .innerJoin(s.job, eq(s.job.id, s.visit.jobId))
      .where(and(eq(s.visit.organizationId, ctx.organizationId), inArray(s.visit.id, ids), inArray(s.visit.status, ["unscheduled", "scheduled"]), isNull(s.job.cancelledAt), isNotNull(s.job.soldOn)))
    const answers = new Map<string, SuggestedVisit>()
    // A pass visit with a timing preference is suggested days inside that preference's dates in its season (the dates come from the one timing reader); the span being past, or
    // having no open day, falls back to the unrestricted rule. Only the office's suggestions read this: what a customer is offered is unchanged.
    const timing = rows.some((r) => r.preference && r.season) ? await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db }) : null
    for (let i = 0; i < rows.length; i += AT_ONCE) {
      await Promise.all(
        rows.slice(i, i + AT_ONCE).map(async (row) => {
          const base = { organizationId: ctx.organizationId, kind: row.kind, town: row.town, visitId: row.id, season: row.season ?? 0, today: today(ctx), count: MAX_OFFERED, excludeDays: row.day ? [row.day] : [], holder: holderOf(ctx), now: ctx.now }
          const span = timing && row.preference && row.season ? preferenceSpan(row.kind, row.preference, row.season, timing) : null
          const within = span && span.to > today(ctx) ? await loadOffers(ctx.db, { ...base, earliest: span.from, latest: span.to }) : []
          const offers = ownOffers(ctx, await namedOffers(ctx.db, ctx.organizationId, within.length ? within : await loadOffers(ctx.db, base)))
          answers.set(row.id, { id: row.id, days: offers.flatMap((o) => (o.slots[0] ? [{ day: o.day, best: o.best, start: o.slots[0].start, end: o.slots[0].end, personId: o.slots[0].personId, personName: o.slots[0].personName, added: o.slots[0].added }] : [])) })
        }),
      )
    }
    // the order asked for
    return { visits: ids.flatMap((id) => answers.get(id) ?? []) }
  },
})
