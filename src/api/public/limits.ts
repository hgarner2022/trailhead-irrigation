import "server-only"
import { ApiError } from "../core/errors"

// The limits on the public endpoint. They protect the schedule and apply to a person and an agent alike. Every number that can change is a setting (`settings.bookingLimits`), read where it is counted:
//   endpoint: `publicRequestsPerCallerPerMinute` requests a minute per address (every request, the protocol's own included), in memory, here;
//   tool calls: `callsPerCallerPerMinute` per address and `callsPerEmailPerMinute` per email, the public brake in `callApi` (`core/public-rate.ts`);
//   holds: `heldTimesPerCaller` per caller, `heldTimesSite` across every anonymous caller, each `holdMinutes` long (`scheduling/server/holds.ts`);
//   bookings and requests: an hour per email and per address, and all anonymous callers together an hour and a day, counted in the database (`core/public-caps.ts`).
// The one number that is not a setting is the body's size, a guard on this server and not on the business: PUBLIC_BODY_MAX_BYTES.
// The booking form's repeat-customer lookups (`bookings.knownAddress`, `bookings.knownEmail`) are NOT public tools, but they are anonymous and capped by the hour too (`core/public-rate.ts`).
export const PUBLIC_BODY_MAX_BYTES = 16_384

const WINDOW_MS = 60_000
const MAX_KEYS = 5000
const hits = new Map<string, number[]>()

/** Counts one request from this address and says whether it is within `limit` for the minute (`publicRequestsPerCallerPerMinute`). */
export function endpointAllowed(clientIp: string | undefined, now: Date, limit: number): boolean {
  const t = now.getTime()
  const key = clientIp ?? "unknown"
  const recent = (hits.get(key) ?? []).filter((x) => t - x < WINDOW_MS)
  if (recent.length >= limit) {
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
export function retryAfterSeconds(error: ApiError): number {
  if (error.retryAfter) return error.retryAfter
  const reason = error.issues?.find((i) => i.path === "reason")?.message
  if (reason === "too-many") return 3600
  return 60
}

/** The one error shape every public answer uses; a rate limit adds `retry_after_seconds`. */
export function errorBody(error: ApiError) {
  return { error: { code: error.code, message: error.message, ...(error.issues ? { issues: error.issues } : {}), ...(error.code === "rate_limited" ? { retry_after_seconds: retryAfterSeconds(error) } : {}) } }
}

export const tooBig = () => new ApiError("invalid", `The request is over ${PUBLIC_BODY_MAX_BYTES} bytes`)
