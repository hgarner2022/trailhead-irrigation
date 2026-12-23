import type { BookingLimitsSettings } from "@/lib/admin/types"
import { DEFAULT_BOOKING_LIMITS } from "./defaults"

/** The most each limit may be set to: a typing slip never opens the door for good. */
export const MAX_BOOKING_LIMIT = 10_000

export const BOOKING_LIMIT_KEYS = Object.keys(DEFAULT_BOOKING_LIMITS) as (keyof BookingLimitsSettings)[]

const valid = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= MAX_BOOKING_LIMIT

/** The saved limits (`settings.bookingLimits`), each one alone falling back to its seed when it was never saved or is not a whole number from 1. */
export function bookingLimitsOf(settings: { bookingLimits?: Partial<BookingLimitsSettings> | null } | null | undefined): BookingLimitsSettings {
  return Object.fromEntries(BOOKING_LIMIT_KEYS.map((k) => { const n = settings?.bookingLimits?.[k]; return [k, valid(n) ? n : DEFAULT_BOOKING_LIMITS[k]] })) as unknown as BookingLimitsSettings
}
