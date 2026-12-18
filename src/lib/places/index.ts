/**
 * Address search for the checkout and the booking form. A `PlaceProvider`
 * turns what the customer has typed into a short list of real addresses (the
 * fixture provider in stories and tests; `googlePlaces` in google.ts, which
 * asks `/api/places`, on the live site) and `serviceability` says whether a
 * picked address is in the service area (Settings data, `serviceAreaOf`). A customer the search cannot
 * find types the address instead (`typedPlace`), and the rest of the checkout
 * cannot tell the two apart. No key lives here: client-safe.
 */
import type { Town } from "@/lib/admin/types"
import { DEFAULT_SERVICE_AREA_DETAILS, type ServiceArea } from "@/lib/settings/service-area"

export interface PlaceSuggestion {
  /** the provider's id: a Google place id, or `typed:` and the address when the customer typed it */
  id: string
  /** the whole address on one line, as the box shows it once picked */
  label: string
  line1: string
  town: string
  /** two letters */
  state: string
  /** empty on a Google suggestion until its details answer, and on a typed address with no zip */
  zip: string
  /** the point Google's details give (WGS84); absent on a typed address and on a suggestion before its details */
  lat?: number
  lng?: number
}

export type PlaceProvider = (query: string, signal?: AbortSignal) => Promise<PlaceSuggestion[]>

/** Fewer characters than this and the provider is not asked. */
export const MIN_QUERY = 3
/** A query this long that finds nothing opens the typed fields on its own. */
export const NO_MATCH_QUERY = 5
/** The id prefix of an address the customer typed rather than picked. */
export const TYPED_PREFIX = "typed:"

export const isTypedPlace = (id: string) => id.startsWith(TYPED_PREFIX)

/** A Google suggestion carries no zip until its details are fetched; a typed address and the fixture are complete as they are. */
export const needsDetails = (place: PlaceSuggestion) => place.zip === "" && !isTypedPlace(place.id)

const squash = (text: string) => text.trim().replace(/\s+/g, " ")

/** The address as the customer typed it in the three fields: the same shape as a picked one, so the checkout treats it the same. */
export function typedPlace(line1: string, city: string, zip = ""): PlaceSuggestion {
  const street = squash(line1)
  const town = squash(city)
  const code = zip.trim()
  return {
    id: `${TYPED_PREFIX}${street.toLowerCase()}|${town.toLowerCase()}|${code}`,
    label: `${street}, ${town}, CO${code ? ` ${code}` : ""}`,
    line1: street,
    town,
    state: "CO",
    zip: code,
  }
}

export type Serviceability = { ok: true; town: Town } | { ok: false; place: string }

/** Five digits: a ZIP code a person can have typed or a provider can have answered. */
export const isZip = (zip: string) => /^\d{5}$/.test(zip.trim())

/**
 * Whether Trailhead serves the address. **The ZIP decides** (Hannah, Nov 22 2026: "we are validating the city by ZIP code, that's our region"): a ZIP in the service area's ZIP codes is served and
 * gives the town, any other ZIP is outside, whatever the city says. Only an address with no ZIP yet (a Google suggestion before its details answer) falls back to the town name in Colorado for the
 * moment the details take to come. The ZIP codes are Settings data (`serviceAreaOf`); a server caller passes `loadServiceArea`'s, a screen `useServiceArea`'s, and the seed's are the default.
 */
export function serviceability(place: Pick<PlaceSuggestion, "town" | "state" | "zip">, area: ServiceArea = DEFAULT_SERVICE_AREA_DETAILS): Serviceability {
  const zip = place.zip.trim()
  if (isZip(zip)) {
    const byZip = area.zips[zip]
    if (byZip) return { ok: true, town: byZip }
    const city = place.state && place.state !== "CO" ? `${place.town}, ${place.state}` : place.town
    return { ok: false, place: city.trim() || zip }
  }
  const town = area.towns.find((t) => t.toLowerCase() === place.town.trim().toLowerCase())
  if (town && place.state === "CO") return { ok: true, town }
  return { ok: false, place: place.town || "that address" }
}

/** Whether a ZIP is one of the service area's. */
export const isServedZip = (zip: string, area: ServiceArea = DEFAULT_SERVICE_AREA_DETAILS) => area.zips[zip.trim()] !== undefined

/**
 * The quiet error for a typed address whose city is not the town of its ZIP ("ZIP 80516 is in Erie."), or null when they agree, the ZIP is not one we serve (that is the out-of-area line), or no city
 * has been typed. A picked address is never checked: the provider's own city is not ours to second-guess.
 */
export function zipCityMismatch(place: Pick<PlaceSuggestion, "id" | "town" | "zip">, area: ServiceArea = DEFAULT_SERVICE_AREA_DETAILS): string | null {
  const town = area.zips[place.zip.trim()]
  if (!isTypedPlace(place.id) || !town || place.town.trim() === "") return null
  return place.town.trim().toLowerCase() === town.toLowerCase() ? null : `ZIP ${place.zip.trim()} is in ${town}.`
}

/** The line under the box when the picked address is outside the service area: "We don't serve Boulder yet. We work in Erie, ... and Broomfield." */
export function outOfAreaMessage(s: Extract<Serviceability, { ok: false }>, area: ServiceArea = DEFAULT_SERVICE_AREA_DETAILS): string {
  return `We don't serve ${s.place} yet. ${area.sentence}`
}
