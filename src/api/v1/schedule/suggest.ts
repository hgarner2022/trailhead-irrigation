import "server-only"
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { defineHandler } from "../../core/handler"
import { Day, Id, today } from "../shared"
import { MAX_OFFERED } from "@/lib/pass/server/area-days"
import { holderOf } from "@/lib/scheduling/server/holds"
import { loadOffers, loadOfferShared, namedOffers } from "@/lib/scheduling/server/offers"
import { ownOffers, ownPersonId } from "../visible"
import { addDays } from "@/lib/scheduling/calendar"
import { preferenceDates } from "@/lib/booking/pass-visits"
import { SEASON_KINDS, type SeasonKind } from "@/lib/settings/season-windows"
import type { BookedVisit } from "@/lib/scheduling/offer"

/** The most visits one call asks about (the Unscheduled panel's rows). */
export const MAX_SUGGESTED = 50
/** Visits asked about at once: the visits of a group see the times recommended to the groups before it as busy, and each other's only through the pad below. */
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
  outsidePreference: z.boolean().optional().describe("The visit has a Preference and none of its days has an open time (or they have passed): this day is outside it."),
})
export type SuggestedDay = z.infer<typeof SuggestedDay>

export const SuggestedVisit = z.object({ id: Id, days: z.array(SuggestedDay).describe("The offered days in the rule's order; empty when the service has no open day in its dates.") })
export type SuggestedVisit = z.infer<typeof SuggestedVisit>

/** Minutes kept clear around a time recommended earlier in the same answer. */
const PAD = 15
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

export const scheduleSuggest = defineHandler({
  name: "schedule.suggest",
  tech: { refs: (i) => i.visitIds.map((id) => ["visit", id] as const) },
  method: "POST",
  path: "/schedule/suggest",
  scope: "read",
  summary: `The days the one offer rule (docs/plans/2026-11-18-scheduling-engine-design.md, section 4) would offer for each of up to ${MAX_SUGGESTED} visits that still need a day or may be moved: tomorrow at the earliest, the visit's own yard, length, kind and service dates, soonest days first, up to five. A Season Pass visit with no day is offered the days of its customer's Preference; when none of those has an open time, or they have passed, it is offered its season's open days with \`outsidePreference\` on each. Each day carries the rule's first open start of it and the person it belongs to, and \`best\` marks the day the rule preselects. One answer never recommends the same time twice: the visits are read in the order asked, and a time recommended to one is busy for the next. A visit that is complete, canceled or skipped, on a job that is not sold or is canceled, or not in this organization is left out of the answer; a visit whose service has no open day in its dates comes back with no days. Only reads: nothing is held, booked, recorded or sent (a POST only because the list of visits is long). A tech asks only about their own visits and is offered only their own starts.`,
  input: z.object({ visitIds: z.array(Id).min(1).max(MAX_SUGGESTED) }),
  output: z.object({ visits: z.array(SuggestedVisit) }),
  async run(ctx, input) {
    const ids = [...new Set(input.visitIds)]
    const found = await ctx.db
      .select({ id: s.visit.id, kind: s.visit.kind, day: s.visit.scheduledOn, preference: s.visit.preference, minutes: s.visit.durationMinutes, town: s.property.town, lat: s.property.lat, lng: s.property.lng, zones: s.property.zones, season: s.job.season })
      .from(s.visit)
      .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
      .innerJoin(s.job, eq(s.job.id, s.visit.jobId))
      .where(and(eq(s.visit.organizationId, ctx.organizationId), inArray(s.visit.id, ids), inArray(s.visit.status, ["unscheduled", "scheduled"]), isNull(s.job.cancelledAt), isNotNull(s.job.soldOn)))
    // the order asked for: a time recommended to an earlier visit is busy for a later one
    const rows = ids.flatMap((id) => found.find((r) => r.id === id) ?? [])
    const tomorrow = addDays(today(ctx), 1)
    if (rows.length === 0) return { visits: [] }
    // The organization's schedule (people, booked visits, holds, calendar blocks, time off, settings, services) is read ONCE for the whole list, over the days of every season asked
    // about; each visit then only works the rule out for its own yard and length.
    const asks = rows.map((row) => ({ today: today(ctx), season: row.season ?? 0 }))
    const shared = await loadOfferShared(ctx.db, ctx.organizationId, asks, ctx.now)
    const timing = rows.some((r) => r.preference && !r.day) ? await shared.seasonTiming() : null
    /** The Preference's days of a pass visit that has no day yet; null when it has none, or they have passed. */
    const withinOf = (row: (typeof rows)[number]) => {
      if (!timing || !row.preference || row.day || !row.season || !(SEASON_KINDS as readonly string[]).includes(row.kind)) return null
      const window = timing.windows[row.kind as SeasonKind]
      const span = preferenceDates({ kind: row.kind as SeasonKind, opens: `${row.season}-${window.opens}`, closes: `${row.season}-${window.closes}` }, timing)[row.preference]
      return span.to >= tomorrow ? span : null
    }
    const taken: BookedVisit[] = []
    const clear = (x: { personId: string; start: string; end: string }, day: string) =>
      !taken.some((b) => b.personId === x.personId && b.day === day && b.start && minutesOf(x.start) < minutesOf(b.start) + b.minutes + PAD && minutesOf(b.start) < minutesOf(x.end) + PAD)
    const answers = new Map<string, SuggestedVisit>()
    for (let i = 0; i < rows.length; i += AT_ONCE) {
      const group = rows.slice(i, i + AT_ONCE)
      const alsoBooked = [...taken]
      const offered = await Promise.all(
        group.map(async (row) => {
          const ask = async (within: { from: string; to: string } | null) =>
            ownOffers(ctx, await namedOffers(ctx.db, ctx.organizationId, await loadOffers(ctx.db, { organizationId: ctx.organizationId, kind: row.kind, town: row.town, visitId: row.id, own: { minutes: row.minutes, lat: row.lat, lng: row.lng, zones: row.zones }, season: row.season ?? 0, today: today(ctx), noticeFrom: null, count: MAX_OFFERED, excludeDays: row.day ? [row.day] : [], holder: holderOf(ctx), onlyPersonId: ownPersonId(ctx), now: ctx.now, within: within ?? undefined, alsoBooked }, shared), shared))
          const within = withinOf(row)
          const inside = within ? await ask(within) : null
          // a Preference with no open time (or one that has passed) falls back to the season's open days, each marked as outside it
          const outside = Boolean(row.preference && !row.day && !inside?.length)
          return { row, outside, offers: inside?.length ? inside : await ask(null) }
        }),
      )
      // within the group, in the order asked: each visit takes the first start of each day that an earlier visit of this answer has not been recommended
      for (const { row, outside, offers } of offered) {
        const days = offers.flatMap((o) => {
          const slot = o.slots.find((x) => clear(x, o.day))
          return slot ? [{ day: o.day, best: o.best, start: slot.start, end: slot.end, personId: slot.personId, personName: slot.personName, added: slot.added, ...(outside ? { outsidePreference: true } : {}) }] : []
        })
        // the rule's own day when it still has a clear start, else the first day that has one
        const best = days.find((d) => d.best) ?? days[0]
        answers.set(row.id, { id: row.id, days: days.map((d) => ({ ...d, best: d === best })) })
        if (best && !outside) taken.push({ personId: best.personId, day: best.day, start: best.start, minutes: minutesOf(best.end) - minutesOf(best.start), kind: row.kind, town: row.town, point: row.lat !== null && row.lng !== null ? { lat: row.lat, lng: row.lng } : null })
      }
    }
    // the order asked for
    return { visits: ids.flatMap((id) => answers.get(id) ?? []) }
  },
})
