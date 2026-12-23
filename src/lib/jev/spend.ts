import "server-only"
import { and, eq, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { monthKey, raiseRow } from "@/lib/scheduling/server/provider-usage"
import { JEV_PRODUCT } from "@/lib/admin/jev-row"
import { monthlyCap } from "./limits"

// Jev's money counter: one `provider_usage` row a month, product "jev", in hundredths of a cent. The Mapbox counter (`reserve` in provider-usage.ts) fixes its stop when the row is made; Jev's cap is
// a setting the owner may change mid-month, so the saved cap is read and compared on every call.

/** The scheduler design's own words for Jev at its limit (docs/plans/2026-11-25-scheduler-design.md, 4.4). */
export const JEV_LIMIT_ROW = "Jev is resting."

const thisMonth = (organizationId: string, month: string) => and(eq(s.providerUsage.organizationId, organizationId), eq(s.providerUsage.product, JEV_PRODUCT), eq(s.providerUsage.month, month))

/** Sets `units` aside BEFORE a call, in one atomic statement, so parallel calls cannot pass the cap together. False refuses the call, and so does a counter that cannot be read. */
export async function reserveSpend(db: Database, organizationId: string, units: number, now: Date): Promise<boolean> {
  const month = monthKey(now)
  try {
    const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, organizationId))
    if (!org) return false
    const cap = monthlyCap(org.settings)
    if (units <= cap) {
      const got = await db
        .insert(s.providerUsage)
        .values({ organizationId, product: JEV_PRODUCT, month, used: units, stopAt: cap })
        .onConflictDoUpdate({
          target: [s.providerUsage.organizationId, s.providerUsage.product, s.providerUsage.month],
          set: { used: sql`${s.providerUsage.used} + ${units}`, stopAt: cap, updatedAt: now },
          setWhere: sql`${s.providerUsage.used} + ${units} <= ${cap}`,
        })
        .returning({ used: s.providerUsage.used })
      if (got[0]) return true
    }
    const first = await db
      .update(s.providerUsage)
      .set({ pausedAt: now, updatedAt: now })
      .where(and(thisMonth(organizationId, month), sql`${s.providerUsage.pausedAt} is null`))
      .returning({ id: s.providerUsage.id })
    if (first[0]) await raiseRow(db, organizationId, `${JEV_PRODUCT}-${month}`, JEV_LIMIT_ROW, now)
    return false
  } catch {
    return false
  }
}

/** Replaces what was set aside with what the call did cost. A call that failed is never settled: it stays counted at its worst. */
export async function settleSpend(db: Database, organizationId: string, reserved: number, actual: number, now: Date): Promise<void> {
  try {
    await db
      .update(s.providerUsage)
      .set({ used: sql`greatest(0, ${s.providerUsage.used} + ${actual - reserved})`, updatedAt: now })
      .where(thisMonth(organizationId, monthKey(now)))
  } catch {
    // the worst case stays counted
  }
}
