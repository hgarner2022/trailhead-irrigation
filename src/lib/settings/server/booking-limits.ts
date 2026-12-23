import "server-only"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import type { BookingLimitsSettings } from "@/lib/admin/types"
import { bookingLimitsOf } from "../booking-limits"

/** How many bookings and requests the website takes (`settings.bookingLimits`): the one read every counted limit takes its number from (`core/public-caps.ts`, `bookings/booker.ts`, `requests/create.ts`, `passes.create`). */
export async function loadBookingLimits(db: Database, organizationId: string): Promise<BookingLimitsSettings> {
  const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, organizationId))
  return bookingLimitsOf(org?.settings)
}
