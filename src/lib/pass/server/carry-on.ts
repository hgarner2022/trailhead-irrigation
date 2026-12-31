import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import { and, eq, inArray, isNotNull, or } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { makeCtx, systemPrincipal } from "@/api/core/context"
import { recordChange } from "@/api/v1/passes/queries"
import { loadPassVisits } from "@/lib/catalogue/load"
import { passInspection, passPreferences } from "@/lib/pass/facts"
import { currentSeason } from "@/lib/pass/season"
import { makePassRows } from "@/lib/pass/server/rows"

/**
 * A Season Pass is ongoing (Hannah, Dec 15 2026): every year holds a spring turn-on and a fall blowout until the customer cancels. This makes next
 * season's pass for each pass job that is finished, by the same rows a sale makes, but with nothing sent: no confirmation, no consent, no
 * webhook, no card step, no charge. Its visits have no day, no time and no person; Ryan places them from the Schedule's Unscheduled list.
 *
 * WHEN (Hannah, Dec 15 2026: "when both of this year's are done"): a job carries on once every one of its visits is finished, meaning complete,
 * or skipped or canceled (a customer who skipped the blowout still holds the pass), with at least one visit on it. A visit still waiting for a
 * day, on a day ahead, or left Late holds it back; no date does it instead. The job must be sold and not canceled, and that home must have had
 * no pass of a later season, a canceled one included, so a second run makes nothing and a pass somebody canceled stays canceled. One pass per HOME (Hannah, Dec 30 2026): each home's pass carries on by itself, and a customer who moved keeps the old home's until the office cancels it. Not carried on: a customer marked Do not service (`customer.do_not_service_at`).
 * The mark is read on every run, so clearing it carries the pass on at the next one. `today` is the Mountain day (`YYYY-MM-DD`). Returns how many passes it made.
 */
const FINISHED = new Set(["completed", "skipped", "cancelled"])

const PREFERENCES = ["earlier", "recommended", "later"] as const
type Preference = (typeof PREFERENCES)[number]

/** Next spring's turn-on timing a pass's buyer gave when the pass itself held no turn-on (`renewalTurnOn` on its `job.sold` event), if any. */
async function renewalPreferences(db: Database, organizationId: string, jobId: string): Promise<{ turnOnPreference?: Preference }> {
  const sold = await db.select({ detail: s.event.detail }).from(s.event).where(and(eq(s.event.organizationId, organizationId), eq(s.event.jobId, jobId), eq(s.event.kind, "job.sold")))
  const asked = sold.map((e) => (e.detail as { renewalTurnOn?: string } | null)?.renewalTurnOn).find((p): p is Preference => (PREFERENCES as readonly string[]).includes(p ?? ""))
  return asked ? { turnOnPreference: asked } : {}
}

export async function carryPassesOn(db: Database, input: { organizationId: string; today: string; now: Date }): Promise<number> {
  const { organizationId: org, today, now } = input
  const held = await db
    .select()
    .from(s.job)
    .where(and(eq(s.job.organizationId, org), isNotNull(s.job.season)))
  const jobs = held.filter((j) => !j.cancelledAt)
  if (jobs.length === 0) return 0
  const ids = jobs.map((j) => j.id)
  const visits = await db.select().from(s.visit).where(and(eq(s.visit.organizationId, org), inArray(s.visit.jobId, ids)))
  const lines = await db.select().from(s.lineItem).where(and(eq(s.lineItem.organizationId, org), inArray(s.lineItem.jobId, ids)))
  const catalogue = await loadPassVisits(org, { database: () => db })
  const timing = await loadSeasonTiming(org, { database: () => db })
  const ctx = makeCtx(db, systemPrincipal(org), { now })
  const marked = new Set((await db.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.organizationId, org), or(isNotNull(s.customer.doNotServiceAt), isNotNull(s.customer.archivedAt))))).map((c) => c.id))
  // The newest season each home has had a pass for. A pending one counts, and so does a canceled one: canceling next season's pass must not bring it back on the next run.
  const newest = new Map<string, number>()
  for (const j of held) newest.set(j.propertyId, Math.max(newest.get(j.propertyId) ?? 0, j.season!))

  let made = 0
  for (const old of jobs) {
    if (!old.soldOn) continue
    if (marked.has(old.customerId)) continue
    if (old.season! < (newest.get(old.propertyId) ?? 0)) continue
    const mine = visits.filter((v) => v.jobId === old.id)
    if (mine.length === 0 || mine.some((v) => !FINISHED.has(v.status))) continue
    const [property] = await db.select().from(s.property).where(eq(s.property.id, old.propertyId))
    if (!property) continue
    const season = Math.max(currentSeason(today, timing), old.season! + 1)
    const inspection = passInspection(lines.filter((l) => l.jobId === old.id))
    // The whole season, whatever today is: next year's turn-on is not dropped because it is autumn now.
    const keys = inspection ? ["turn-on", "inspection", "blowout"] : ["turn-on", "blowout"]
    const onSale = keys.map((k) => catalogue.find((v) => v.key === k)).filter((v): v is NonNullable<typeof v> => !!v)
    // A pass bought after its spring (the booking form's pass path) holds no turn-on visit: the timing its buyer chose for next spring is kept on the sale's event and read here.
    const carried = mine.some((v) => v.kind === "turn-on") ? {} : await renewalPreferences(db, org, old.id)
    const pass = await makePassRows(db, {
      organizationId: org,
      customerId: old.customerId,
      propertyId: old.propertyId,
      season,
      onSale,
      zones: property.zones ?? 6,
      inspection,
      ...passPreferences(mine),
      inspectionPreference: mine.find((v) => v.kind === "inspection")?.preference ?? undefined,
      ...carried,
      status: "active",
      source: "renewal",
      renewsJobId: old.id,
      timing,
      now,
    })
    await recordChange(ctx, { customerId: old.customerId, jobId: pass.id, kind: "renewed", detail: { source: "renewal", auto: true, name: "Season Pass", passNumber: pass.number, renewsJobId: old.id, from: old.id, season } })
    newest.set(old.propertyId, season)
    made++
  }
  return made
}
