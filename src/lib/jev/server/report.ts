import "server-only"
import { and, asc, eq, gte, inArray, isNotNull, lte } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { JEV_PRODUCT } from "@/lib/admin/jev-row"
import { monthKey } from "@/lib/scheduling/server/provider-usage"
import { monthlyCap, UNITS_PER_DOLLAR } from "../limits"
import { jevFigures, type BookedTime, type LoggedRow, type LoggedTime } from "../report"

// What the Jev report page reads (docs/JEV.md, "The log and shadow mode"). It only reads. What the person then chose is not stored: it is read from the visit as it stands now,
// so a visit moved later shows where it is today.

/** A New job question is matched to the visit booked at its property within this long. */
const BOOKED_WITHIN_MS = 2 * 60 * 60 * 1000

type Stored = typeof s.jevSuggestion.$inferSelect

const timeOf = (day: string | null, start: string | null, personId: string | null, added: number | null): LoggedTime | null =>
  day && start && personId ? { day, start, personId, added: added ?? 0 } : null

const booked = (v: { scheduledOn: string | null; startTime: string | null; personId: string | null } | undefined): BookedTime | null =>
  v?.scheduledOn ? { day: v.scheduledOn, start: v.startTime, personId: v.personId } : null

export async function loadJevReport(db: Database, organizationId: string, now: Date, days = 90) {
  const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
  const all = await db
    .select()
    .from(s.jevSuggestion)
    .where(and(eq(s.jevSuggestion.organizationId, organizationId), gte(s.jevSuggestion.createdAt, since)))
    .orderBy(asc(s.jevSuggestion.createdAt))
  // Unscheduled is asked again every time the list is opened, and New job again when the service or the zones change, so one visit or one address has many rows. Each counts once,
  // as its newest asking: a visit by its id, a New job address by the day it was asked. A New job question with a town and no address cannot be told from another, so each stands.
  const onceKey = (r: Stored): string | null => (r.question === "day" ? r.visitId : r.propertyId ? `${r.propertyId}|${r.createdAt.toISOString().slice(0, 10)}` : null)
  const newest = new Map(all.flatMap((r) => (onceKey(r) ? [[onceKey(r)!, r.id] as const] : [])))
  const stored = all.filter((r) => !onceKey(r) || newest.get(onceKey(r)!) === r.id)

  const visitFields = { id: s.visit.id, propertyId: s.visit.propertyId, scheduledOn: s.visit.scheduledOn, startTime: s.visit.startTime, personId: s.visit.personId, createdAt: s.visit.createdAt }
  const visitIds = stored.flatMap((r) => r.visitId ?? [])
  const asked = visitIds.length ? await db.select(visitFields).from(s.visit).where(and(eq(s.visit.organizationId, organizationId), inArray(s.visit.id, visitIds))) : []
  const byId = new Map(asked.map((v) => [v.id, v]))

  const times = stored.filter((r) => r.question === "time" && r.propertyId)
  const made = times.length
    ? await db
        .select(visitFields)
        .from(s.visit)
        .where(
          and(
            eq(s.visit.organizationId, organizationId),
            inArray(s.visit.propertyId, times.map((r) => r.propertyId!)),
            isNotNull(s.visit.scheduledOn),
            gte(s.visit.createdAt, since),
            lte(s.visit.createdAt, new Date(now.getTime() + BOOKED_WITHIN_MS)),
          ),
        )
        .orderBy(asc(s.visit.createdAt))
    : []

  const chosenFor = (r: Stored): BookedTime | null => {
    if (r.question === "day") return booked(r.visitId ? byId.get(r.visitId) : undefined)
    // a town with no address has no property, so what was booked is not known
    const at = r.createdAt.getTime()
    return booked(made.find((v) => v.propertyId === r.propertyId && v.createdAt.getTime() >= at && v.createdAt.getTime() <= at + BOOKED_WITHIN_MS))
  }

  const rows: LoggedRow[] = stored.map((r) => ({
    runId: r.runId,
    question: r.question === "time" ? "time" : "day",
    mode: r.mode === "on" ? "on" : "shadow",
    answered: r.answered,
    rule: timeOf(r.ruleDay, r.ruleStart, r.rulePersonId, r.ruleAdded),
    jev: timeOf(r.jevDay, r.jevStart, r.jevPersonId, r.jevAdded),
    ms: r.ms,
    createdAt: r.createdAt,
    town: r.town,
    serviceKey: r.serviceKey,
    chosen: chosenFor(r),
  }))

  const [usage] = await db
    .select({ used: s.providerUsage.used })
    .from(s.providerUsage)
    .where(and(eq(s.providerUsage.organizationId, organizationId), eq(s.providerUsage.product, JEV_PRODUCT), eq(s.providerUsage.month, monthKey(now))))
  const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, organizationId))

  // first names, only so two times that differ by the person alone can be told apart
  const staff = await db.select({ id: s.person.id, name: s.person.name }).from(s.person).where(eq(s.person.organizationId, organizationId))
  const people = Object.fromEntries(staff.map((p) => [p.id, p.name.split(" ")[0]!]))

  return { ...jevFigures(rows), people, spentUsd: (usage?.used ?? 0) / UNITS_PER_DOLLAR, capUsd: monthlyCap(org?.settings) / UNITS_PER_DOLLAR }
}
