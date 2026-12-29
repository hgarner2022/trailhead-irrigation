import "server-only"
import { and, eq, inArray, isNotNull, lt, notInArray, sql } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { efficiencyFacts } from "@/lib/reports/efficiency-facts"
import { personStart } from "@/lib/scheduling/offer"
import { loadTimeOff, spanOf } from "@/lib/scheduling/server/time-off"
import { loadSchedulingRules } from "@/lib/settings/server/scheduling"
import { defineHandler } from "../../core/handler"
import { Day, today } from "../shared"

// The Efficiency report's read (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 4). An admin's: it reads every person's days, hours and
// driving. Five reads, all held to the organization and none per row (the visits before today with their homes, the people, their time off, the closed
// days, the customers' scheduling records), and one pass in `efficiencyFacts`. Nothing here asks Mapbox.

export const reportsEfficiency = defineHandler({
  name: "reports.efficiency",
  tech: "deny",
  method: "GET",
  path: "/reports/efficiency",
  scope: "read",
  summary:
    "How full the days are, for the Efficiency report. `days` is one person's one day, oldest first: every Mountain day before today with a visit that has that person and day and is not canceled or skipped, with each visit's length and town, the day's planned driving in minutes (a straight-line estimate from the person's start point through the visits and back, not tracked) and the person's working minutes that day (their hours now, less time off; 0 on a weekday they do not work or a closed day). `bookings` is one row per counted visit a customer booked or moved where what was recommended was recorded, from the newest such record: the visit's day and whether the recommended time was taken. `firstDay` is the first counted day, null while there is none.",
  input: z.object({}),
  output: z.object({
    days: z.array(z.object({ day: Day, personId: z.string(), visits: z.array(z.object({ minutes: z.number(), town: z.string() })), driveMinutes: z.number(), workMinutes: z.number() })),
    bookings: z.array(z.object({ day: Day, tookRecommended: z.boolean() })),
    firstDay: Day.nullable(),
  }),
  async run(ctx) {
    const org = ctx.organizationId
    const now = today(ctx)
    const counted = and(eq(s.visit.organizationId, org), isNotNull(s.visit.personId), lt(s.visit.scheduledOn, now), notInArray(s.visit.status, ["cancelled", "skipped"]))
    const [visits, people, timeOff, rules, events] = await Promise.all([
      ctx.db
        .select({ id: s.visit.id, personId: s.visit.personId, day: s.visit.scheduledOn, startTime: s.visit.startTime, stopOrder: s.visit.stopOrder, durationMinutes: s.visit.durationMinutes, kind: s.visit.kind, town: s.property.town, lat: s.property.lat, lng: s.property.lng })
        .from(s.visit)
        .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
        .where(counted),
      ctx.db.select().from(s.person).where(eq(s.person.organizationId, org)),
      loadTimeOff(ctx.db, org, "1970-01-01", now),
      loadSchedulingRules(ctx.db, org),
      // a customer's own booking is `customer`; a Season Pass bought on the booking form is written by `system`. The office and API keys are neither.
      ctx.db
        .select({ id: s.event.id, at: s.event.at, visitId: s.visit.id, day: s.visit.scheduledOn, tookRecommended: sql<string>`${s.event.detail}->>'tookRecommended'` })
        .from(s.event)
        .innerJoin(s.visit, eq(s.visit.id, s.event.visitId))
        .where(and(eq(s.event.organizationId, org), inArray(s.event.kind, ["visit.scheduled", "visit.moved"]), inArray(s.event.who, ["customer", "system"]), sql`jsonb_typeof(${s.event.detail}->'recommended') = 'object'`, counted)),
    ])
    return efficiencyFacts({
      visits: visits.map((v) => ({ ...v, personId: v.personId!, day: v.day! })),
      people: people.map((p) => ({ id: p.id, workingDays: p.workingDays, hoursStart: p.hoursStart, hoursEnd: p.hoursEnd, start: personStart(p) })),
      timeOff: timeOff.map(spanOf),
      closed: rules.closed,
      events: events.map((e) => ({ ...e, day: e.day!, tookRecommended: e.tookRecommended === "true" })),
      today: now,
    })
  },
})
