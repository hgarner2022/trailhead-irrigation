import "server-only"
import type { BookingLimitsSettings } from "@/lib/admin/types"

// A brake on the anonymous checkout, per client address and per email. It lives in the instance's memory (the `api_call` table
// logs the public principal as one shared "checkout" id, so it cannot tell visitors apart): each serverless instance counts what it
// sees, which stops a script or a stuck double-click loop without a table to migrate. The per-key limits are far above what a
// person can do (the screens send a handful of calls a minute), and a call over the limit gets a plain "wait a minute".
// The numbers are settings (`settings.bookingLimits`), handed in by the caller from `loadBrakeLimits`.

const WINDOW_MS = 60_000
const MAX_KEYS = 5000

const hits = new Map<string, number[]>()

/** Counts one hit for the key and says whether it is still within `limit` for the minute ending at `now`. */
function allow(key: string, limit: number, now: number): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= limit) {
    hits.set(key, recent)
    return false
  }
  recent.push(now)
  hits.set(key, recent)
  if (hits.size > MAX_KEYS) for (const [k, times] of hits) if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(k)
  return true
}

/** True when this call from the public checkout is within the limits for its address and (when it names one) its email. */
export function publicCallAllowed(clientIp: string | undefined, email: string | undefined, now: Date, limits: Pick<BookingLimitsSettings, "callsPerCallerPerMinute" | "callsPerEmailPerMinute">): boolean {
  const t = now.getTime()
  const ip = clientIp ? allow(`ip:${clientIp}`, limits.callsPerCallerPerMinute, t) : true
  const mail = email ? allow(`email:${email.trim().toLowerCase()}`, limits.callsPerEmailPerMinute, t) : true
  return ip && mail
}

/**
 * The repeat-customer lookups of the booking form (`bookings.knownAddress`, `bookings.knownEmail`) are capped by the hour as well, much tighter than the minute's brake, so the
 * two answers cannot be used to walk a street to learn which houses are customers or to try email after email against one address. A person picks one address (two with a
 * slip) and types one email (a few with typos); a script hits the cap at once. In memory, like the brake above: each instance counts what it sees.
 *   `addressLookupsPerCallerPerHour`: address lookups an hour per client address;
 *   `emailChecksPerCallerPerHour`: email checks an hour per client address;
 *   `emailChecksPerAddressPerHour`: email checks an hour against one street and ZIP, whoever sends them.
 */
const HOUR_MS = 3_600_000
const hourly = new Map<string, number[]>()

function allowHourly(key: string, limit: number, now: number): boolean {
  const recent = (hourly.get(key) ?? []).filter((t) => now - t < HOUR_MS)
  if (recent.length >= limit) {
    hourly.set(key, recent)
    return false
  }
  recent.push(now)
  hourly.set(key, recent)
  if (hourly.size > MAX_KEYS) for (const [k, times] of hourly) if (times.every((t) => now - t >= HOUR_MS)) hourly.delete(k)
  return true
}

/** True when this repeat-customer lookup is within the hour's caps. A caller with no client address is counted under one shared key, so it is held tighter, never looser. */
export function knownLookupAllowed(kind: "address" | "email", clientIp: string | undefined, address: string, now: Date, limits: Pick<BookingLimitsSettings, "addressLookupsPerCallerPerHour" | "emailChecksPerCallerPerHour" | "emailChecksPerAddressPerHour">): boolean {
  const t = now.getTime()
  const ip = clientIp ?? "unknown"
  if (kind === "address") return allowHourly(`known-address:${ip}`, limits.addressLookupsPerCallerPerHour, t)
  const byIp = allowHourly(`known-email:${ip}`, limits.emailChecksPerCallerPerHour, t)
  const byAddress = allowHourly(`known-email-at:${address}`, limits.emailChecksPerAddressPerHour, t)
  return byIp && byAddress
}

/** The one sentence a caller over a brake reads, here and wherever a brake refuses. */
export const SLOW_DOWN = "Too many requests. Wait a minute and try again."

/**
 * Brakes on the public routes that are not API calls (the website's contact form, the address type-ahead, the sign-in link). Guards on this server and on the providers' bills, not on the
 * business, so they are constants here and not settings; in memory, like the brakes above. A caller with no client address is counted under one shared key: held tighter, never looser.
 *   contact form: each post emails the office through Resend, the account sign-in links and receipts share; a person sends one, two with a slip;
 *   address type-ahead: each call is a billed Google Places call; the box asks once per pause in typing (150 ms), so a whole address is a dozen or two;
 *   sign-in links: asked from one client address, whatever emails it names (the cap per email is counted in the database, `auth/sign-in-limit.ts`).
 */
export const CONTACT_POSTS_PER_CALLER_PER_MINUTE = 5
export const CONTACT_POSTS_PER_CALLER_PER_HOUR = 20
export const PLACES_CALLS_PER_CALLER_PER_MINUTE = 60
export const SIGN_IN_ASKS_PER_CALLER_PER_HOUR = 20

/** True when this post of the website's contact form is within its caller's minute and hour. */
export function contactPostAllowed(clientIp: string | undefined, now: Date): boolean {
  const t = now.getTime()
  const ip = clientIp ?? "unknown"
  return allow(`contact:${ip}`, CONTACT_POSTS_PER_CALLER_PER_MINUTE, t) && allowHourly(`contact:${ip}`, CONTACT_POSTS_PER_CALLER_PER_HOUR, t)
}

/** True when this address lookup is within its caller's minute. */
export function placesCallAllowed(clientIp: string | undefined, now: Date): boolean {
  return allow(`places:${clientIp ?? "unknown"}`, PLACES_CALLS_PER_CALLER_PER_MINUTE, now.getTime())
}

/** True when this request for a sign-in link is within its caller's hour. */
export function signInAskAllowed(clientIp: string | undefined, now: Date): boolean {
  return allowHourly(`sign-in:${clientIp ?? "unknown"}`, SIGN_IN_ASKS_PER_CALLER_PER_HOUR, now.getTime())
}

/** Forgets every count; for tests. */
export function resetPublicRate(): void {
  hits.clear()
  hourly.clear()
}
