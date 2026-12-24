import type { BookingLimitsSettings } from "@/lib/admin/types"
import { DEFAULT_BOOKING_LIMITS } from "./defaults"

/** The most each limit may be set to: a typing slip never opens the door for good. */
export const MAX_BOOKING_LIMIT = 10_000

export const BOOKING_LIMIT_KEYS = Object.keys(DEFAULT_BOOKING_LIMITS) as (keyof BookingLimitsSettings)[]

/** The limits whose range is not 1 to `MAX_BOOKING_LIMIT`: a hold is minutes, never an afternoon, and one caller can always hold a Season Pass's three visit times. */
const RANGES: Partial<Record<keyof BookingLimitsSettings, readonly [number, number]>> = { holdMinutes: [2, 60], holdLifetimeMinutes: [2, 240], heldTimesPerCaller: [3, 20] }

/** The least and the most a limit may be. */
export const bookingLimitRange = (key: keyof BookingLimitsSettings): readonly [number, number] => RANGES[key] ?? [1, MAX_BOOKING_LIMIT]

const valid = (key: keyof BookingLimitsSettings, n: unknown): n is number => {
  const [min, max] = bookingLimitRange(key)
  return typeof n === "number" && Number.isInteger(n) && n >= min && n <= max
}

/** The saved limits (`settings.bookingLimits`), each one alone falling back to its seed when it was never saved or is not a whole number in its range. A hold's longest time is never under its minutes. */
export function bookingLimitsOf(settings: { bookingLimits?: Partial<BookingLimitsSettings> | null } | null | undefined): BookingLimitsSettings {
  const out = Object.fromEntries(BOOKING_LIMIT_KEYS.map((k) => { const n = settings?.bookingLimits?.[k]; return [k, valid(k, n) ? n : DEFAULT_BOOKING_LIMITS[k]] })) as unknown as BookingLimitsSettings
  return { ...out, holdLifetimeMinutes: Math.max(out.holdLifetimeMinutes, out.holdMinutes) }
}

/** What a save may not be, once each number is in its range; null when it is fine. */
export const bookingLimitsProblem = (v: BookingLimitsSettings): string | null => (v.holdLifetimeMinutes < v.holdMinutes ? "holdLifetimeMinutes is at least holdMinutes" : null)

/** How often a screen that is still open renews its hold: twice inside the saved minutes with room to spare, so one missed beat does not lose the time (every four minutes of ten). */
export const holdRenewMs = (holdMinutes: number): number => Math.round(holdMinutes * 0.4 * 60_000)
