/**
 * The free monthly allowances of the paid providers and the point at which our own counter stops calling them
 * (docs/plans/2026-11-25-scheduler-design.md 3.6 and 6.6). They are constants, not settings: a Mapbox pricing change is a code change.
 * "Mapbox must stay free and I must never be billed by surprise" (the owner, Nov 25 2026).
 */

import { readOptionalEnv } from "@/lib/env"

/** The one switch: false turns Mapbox off entirely (every drive time is the straight-line estimate and nothing is called, counted or alerted). */
export const MAPBOX_ENABLED = true

/** Mapbox Matrix API free elements a month. Confirmed on mapbox.com/pricing, Dec 14 2026 ("up to 100,000 free monthly matrix elements"). */
export const MAPBOX_MATRIX_FREE_ELEMENTS = 100_000

/**
 * Where OUR counter stops the Matrix each month. The owner's account is DEMO ACCESS (no card): Mapbox's demo caps are far below the standard free tier
 * (her console shows Maps caps at one tenth) and reaching one switches ALL Mapbox APIs off until a card is added; it does not reset. The Matrix demo cap is not
 * published, so this is the testing stop for a card-free account: 5,000 elements, about half of an assumed 10,000. When the owner adds a card it becomes
 * 80_000, 80 percent of `MAPBOX_MATRIX_FREE_ELEMENTS`. The counter, the Home row and the tests all read this one constant.
 */
export const MAPBOX_MATRIX_STOP_ELEMENTS = 5_000

/**
 * Where OUR counter stops the address type-ahead's Google Places calls each Mountain month (`/api/places`: one unit per call to Google, a suggestion list or an address's details).
 * Far above what the booking form and the checkout use (a typed address is a dozen or two calls), so only a script reaches it; past it the route answers as it does with no key and the
 * address step opens its typed fields. `GOOGLE_PLACES_STOP_CALLS` (a whole number, 0 turns the lookups off) replaces it for a deployment; a month's row keeps the stop it was made with.
 */
export const GOOGLE_PLACES_STOP_CALLS = 20_000

/** The month's stop for the address lookups: the deployment's number when it is a whole number from 0, else the constant. */
export function googlePlacesStop(): number {
  const raw = readOptionalEnv("GOOGLE_PLACES_STOP_CALLS")
  const typed = Number(raw)
  return raw !== undefined && Number.isInteger(typed) && typed >= 0 ? typed : GOOGLE_PLACES_STOP_CALLS
}

/** The counter's products. Of Mapbox only the Matrix is built; the design's Directions and map-load rows are added when those callers exist. */
export const PROVIDER_PRODUCTS = { "mapbox-matrix": { free: MAPBOX_MATRIX_FREE_ELEMENTS, stop: MAPBOX_MATRIX_STOP_ELEMENTS }, "google-places": { stop: GOOGLE_PLACES_STOP_CALLS } } as const
export type ProviderProduct = keyof typeof PROVIDER_PRODUCTS

/** The count at which a product stops. */
export const stopAtFor = (product: ProviderProduct): number => (product === "google-places" ? googlePlacesStop() : PROVIDER_PRODUCTS[product].stop)

/** Mapbox's documented limit for the `driving` profile: 25 coordinates a request, 60 requests a minute. We keep to 50 a minute. */
export const MAPBOX_MAX_COORDINATES = 25
export const MAPBOX_REQUESTS_PER_MINUTE = 50
/** The most requests one matrix call may send (the design's five, one per candidate day); past it the estimate answers. */
export const MAPBOX_MAX_REQUESTS_PER_MATRIX = 5
