import "server-only"
import { MAX_PUBLIC_HOLDS, HOLD_MINUTES, MAX_HELD_SLOTS } from "@/lib/scheduling/server/holds"
import { KNOWN_ADDRESS_PER_HOUR, KNOWN_EMAIL_PER_ADDRESS_PER_HOUR, KNOWN_EMAIL_PER_HOUR, PUBLIC_EMAIL_PER_MINUTE, PUBLIC_IP_PER_MINUTE } from "../core/public-rate"
import { MAX_BOOKINGS_PER_ADDRESS_PER_HOUR, MAX_BOOKINGS_PER_EMAIL_PER_HOUR } from "../v1/bookings/create"
import { MAX_PUBLIC_REQUESTS_PER_DAY, MAX_PUBLIC_REQUESTS_PER_HOUR, MAX_SITE_BOOKINGS_PER_DAY, MAX_SITE_BOOKINGS_PER_HOUR } from "../core/public-caps"
import { ApiError } from "../core/errors"

// The limits on the public endpoint, every one a number written here or where it is enforced. They protect the schedule and apply to a person and an agent alike.
//   endpoint: PUBLIC_REQUESTS_PER_MINUTE requests a minute per address (every request, the protocol's own included), in memory;
//   tool calls: PUBLIC_IP_PER_MINUTE (20) a minute per address and PUBLIC_EMAIL_PER_MINUTE (10) a minute per email, the public brake in `callApi`;
//   holds: MAX_HELD_SLOTS (4) per caller, MAX_PUBLIC_HOLDS (30) across every anonymous caller, each ten minutes;
//   bookings: 3 an hour per email and 3 an hour per address (counted in the database);
//   all anonymous callers together, counted in the database (`core/public-caps.ts`): MAX_SITE_BOOKINGS_PER_HOUR (10) and MAX_SITE_BOOKINGS_PER_DAY (40) site bookings, MAX_PUBLIC_REQUESTS_PER_HOUR (20) and MAX_PUBLIC_REQUESTS_PER_DAY (100) requests;
//   body: PUBLIC_BODY_MAX_BYTES.
// The booking form's repeat-customer lookups (`bookings.knownAddress`, `bookings.knownEmail`) are NOT public tools, but they are anonymous and capped here too: KNOWN_ADDRESS_PER_HOUR (10)
// address lookups and KNOWN_EMAIL_PER_HOUR (10) email checks an hour per client address, and KNOWN_EMAIL_PER_ADDRESS_PER_HOUR (5) email checks an hour against one street and ZIP (`core/public-rate.ts`).
export const PUBLIC_REQUESTS_PER_MINUTE = 60
export const PUBLIC_BODY_MAX_BYTES = 16_384
export { KNOWN_ADDRESS_PER_HOUR, KNOWN_EMAIL_PER_HOUR, KNOWN_EMAIL_PER_ADDRESS_PER_HOUR, MAX_PUBLIC_HOLDS, MAX_HELD_SLOTS, PUBLIC_IP_PER_MINUTE, PUBLIC_EMAIL_PER_MINUTE, MAX_BOOKINGS_PER_EMAIL_PER_HOUR, MAX_BOOKINGS_PER_ADDRESS_PER_HOUR, MAX_SITE_BOOKINGS_PER_HOUR, MAX_SITE_BOOKINGS_PER_DAY, MAX_PUBLIC_REQUESTS_PER_HOUR, MAX_PUBLIC_REQUESTS_PER_DAY }

const WINDOW_MS = 60_000
const MAX_KEYS = 5000
const hits = new Map<string, number[]>()

/** Counts one request from this address and says whether it is within the minute's limit. */
export function endpointAllowed(clientIp: string | undefined, now: Date): boolean {
  const t = now.getTime()
  const key = clientIp ?? "unknown"
  const recent = (hits.get(key) ?? []).filter((x) => t - x < WINDOW_MS)
  if (recent.length >= PUBLIC_REQUESTS_PER_MINUTE) {
    hits.set(key, recent)
    return false
  }
  recent.push(t)
  hits.set(key, recent)
  if (hits.size > MAX_KEYS) for (const [k, times] of hits) if (times.every((x) => t - x >= WINDOW_MS)) hits.delete(k)
  return true
}

export const resetEndpointRate = () => hits.clear()

/** How long, in seconds, a caller refused for `error` should wait before it can succeed: read from the reason the handler gave, so an agent can act on it. */
export function retryAfterSeconds(error: ApiError, tool?: string): number {
  const reason = error.issues?.find((i) => i.path === "reason")?.message
  if (reason === "too-many") return 3600
  if (reason === "holds-full") return HOLD_MINUTES * 60
  if (reason === "slow-down" && tool === "schedule.hold") return HOLD_MINUTES * 60
  return 60
}

/** The one error shape every public answer uses; a rate limit adds `retry_after_seconds`. */
export function errorBody(error: ApiError, tool?: string) {
  return { error: { code: error.code, message: error.message, ...(error.issues ? { issues: error.issues } : {}), ...(error.code === "rate_limited" ? { retry_after_seconds: retryAfterSeconds(error, tool) } : {}) } }
}

export const tooBig = () => new ApiError("invalid", `The request is over ${PUBLIC_BODY_MAX_BYTES} bytes`)
