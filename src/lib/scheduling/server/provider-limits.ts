/**
 * The free monthly allowances of the paid providers and the point at which our own counter stops calling them
 * (docs/plans/2026-11-25-scheduler-design.md 3.6 and 6.6). They are constants, not settings: a Mapbox pricing change is a code change.
 * "Mapbox must stay free and I must never be billed by surprise" (the owner, Nov 25 2026).
 */

/** The one switch: false turns Mapbox off entirely (every drive time is the straight-line estimate and nothing is called, counted or alerted). */
export const MAPBOX_ENABLED = true

/** Mapbox Matrix API free elements a month. Confirmed on mapbox.com/pricing, Dec 14 2026 ("up to 100,000 free monthly matrix elements"). */
export const MAPBOX_MATRIX_FREE_ELEMENTS = 100_000

/** Our stop, as a share of the free allowance. */
export const STOP_SHARE = 0.8

/** The counter's products. Only the Matrix is built; the design's Directions and map-load rows are added when those callers exist. */
export const PROVIDER_PRODUCTS = { "mapbox-matrix": { free: MAPBOX_MATRIX_FREE_ELEMENTS } } as const
export type ProviderProduct = keyof typeof PROVIDER_PRODUCTS

/** The element count at which a product stops (80 percent of its free allowance). */
export const stopAtFor = (product: ProviderProduct): number => Math.floor(PROVIDER_PRODUCTS[product].free * STOP_SHARE)

/** Mapbox's documented limit for the `driving` profile: 25 coordinates a request, 60 requests a minute. We keep to 50 a minute. */
export const MAPBOX_MAX_COORDINATES = 25
export const MAPBOX_REQUESTS_PER_MINUTE = 50
/** The most requests one matrix call may send (the design's five, one per candidate day); past it the estimate answers. */
export const MAPBOX_MAX_REQUESTS_PER_MATRIX = 5
