import "server-only"
import { and, eq, gt, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Ctx } from "./context"
import { ApiError } from "./errors"
import { loadBookingLimits } from "@/lib/settings/server/booking-limits"

// Global caps for the anonymous (`public`) caller, counted in the database across every anonymous caller together. The per-address and per-email brakes count in one instance's memory and the hourly
// caps in `bookings.create` and `requests.create` count one known customer or one address, so a caller using new emails and new streets would get past all of them; these do not look at who it is.
// The numbers are settings (`settings.bookingLimits`, `loadBookingLimits`).

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS
const tooMany = (what: string, when: string) => new ApiError("rate_limited", `Too many ${what} ${when}. Try again later or call us.`, [{ path: "reason", message: "too-many" }])

async function count(ctx: Ctx, table: typeof s.job | typeof s.request, since: Date): Promise<number> {
  if (table === s.job) {
    const [row] = await ctx.db.select({ n: sql<number>`count(*)::int` }).from(s.job).where(and(eq(s.job.organizationId, ctx.organizationId), eq(s.job.source, "site"), gt(s.job.createdAt, since)))
    return row?.n ?? 0
  }
  const [row] = await ctx.db.select({ n: sql<number>`count(*)::int` }).from(s.request).where(and(eq(s.request.organizationId, ctx.organizationId), gt(s.request.receivedAt, since)))
  return row?.n ?? 0
}

/** Refuses an anonymous booking when the site has made the most it may in the last hour or day, whoever the callers were. */
export async function assertSiteBookingRoom(ctx: Ctx): Promise<void> {
  if (ctx.principal.kind !== "public") return
  const limits = await loadBookingLimits(ctx.db, ctx.organizationId)
  if ((await count(ctx, s.job, new Date(ctx.now.getTime() - HOUR_MS))) >= limits.siteBookingsPerHour) throw tooMany("bookings", "in the last hour")
  if ((await count(ctx, s.job, new Date(ctx.now.getTime() - DAY_MS))) >= limits.siteBookingsPerDay) throw tooMany("bookings", "today")
}

/** Refuses an anonymous request when the site has taken the most it may in the last hour or day, whoever the callers were. */
export async function assertPublicRequestRoom(ctx: Ctx): Promise<void> {
  if (ctx.principal.kind !== "public") return
  const limits = await loadBookingLimits(ctx.db, ctx.organizationId)
  if ((await count(ctx, s.request, new Date(ctx.now.getTime() - HOUR_MS))) >= limits.siteRequestsPerHour) throw tooMany("requests", "in the last hour")
  if ((await count(ctx, s.request, new Date(ctx.now.getTime() - DAY_MS))) >= limits.siteRequestsPerDay) throw tooMany("requests", "today")
}
