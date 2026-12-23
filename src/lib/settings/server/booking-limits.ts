import "server-only"
import { asc, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import type { BookingLimitsSettings } from "@/lib/admin/types"
import { bookingLimitsOf } from "../booking-limits"
import { DEFAULT_BOOKING_LIMITS } from "../defaults"

/** How many bookings and requests the website takes (`settings.bookingLimits`): the one read every counted limit takes its number from (`core/public-caps.ts`, `bookings/booker.ts`, `requests/create.ts`, `passes.create`, `scheduling/server/holds.ts`, the checkout page). */
export async function loadBookingLimits(db: Database, organizationId: string): Promise<BookingLimitsSettings> {
  const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, organizationId))
  return bookingLimitsOf(org?.settings)
}

/** How long an instance keeps the numbers of the in-memory brakes before it reads them again. */
const BRAKE_FRESH_MS = 60_000
let brakes = new Map<string, { at: number; db: Database; limits: BookingLimitsSettings }>()

/**
 * The same limits for the brakes that count in memory (`core/public-rate.ts`, `api/public/limits.ts`): kept a minute, so a caller being refused in a loop costs no database read each time, and the
 * seed when they cannot be read, so a brake is never off. A save reaches the instance that saved it at once and every other within the minute. With no organization it is Trailhead's (the oldest, as
 * `ctxForCheckout` resolves it): the public endpoint's cap comes before anything knows whose call it is.
 */
export async function loadBrakeLimits(database: () => Database, organizationId?: string): Promise<BookingLimitsSettings> {
  const key = organizationId ?? "site"
  const held = brakes.get(key)
  try {
    const db = database()
    if (held && held.db === db && Date.now() - held.at < BRAKE_FRESH_MS) return held.limits
    const limits = organizationId ? await loadBookingLimits(db, organizationId) : bookingLimitsOf((await db.select({ settings: s.organization.settings }).from(s.organization).orderBy(asc(s.organization.createdAt)).limit(1))[0]?.settings)
    brakes.set(key, { at: Date.now(), db, limits })
    return limits
  } catch (error) {
    console.warn("loadBrakeLimits: the limits could not be read, using the last ones or the defaults", error instanceof Error ? error.message : error)
    return held?.limits ?? DEFAULT_BOOKING_LIMITS
  }
}

/** Forgets what `loadBrakeLimits` kept: after a save, and in tests. */
export const forgetBrakeLimits = (): void => { brakes = new Map() }
