import "server-only"
import { and, desc, eq, gte, isNotNull, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"

/**
 * The Season Pass a home already has for a season, or for that season or a later one with `orLater`: one pass per HOME per season (Hannah, Dec 30 2026), so a customer with two homes may
 * hold two. A canceled pass is none. The one check every sale asks (`passes.sell`, `bookings.createPass`); `soldOnly` leaves out a checkout nobody finished.
 */
export async function passHeldAt(db: Database, at: { organizationId: string; propertyId: string; season: number }, { orLater = false, soldOnly = false } = {}): Promise<{ id: string; number: string | null } | undefined> {
  const [held] = await db
    .select({ id: s.job.id, number: s.job.passNumber })
    .from(s.job)
    .where(and(eq(s.job.organizationId, at.organizationId), eq(s.job.propertyId, at.propertyId), isNotNull(s.job.season), orLater ? gte(s.job.season, at.season) : eq(s.job.season, at.season), soldOnly ? isNotNull(s.job.soldOn) : undefined, isNull(s.job.cancelledAt)))
    .orderBy(desc(s.job.season))
    .limit(1)
  return held
}
