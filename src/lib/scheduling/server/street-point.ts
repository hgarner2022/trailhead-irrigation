import "server-only"
import { propertyOnFile } from "@/api/v1/bookings/booker"
import { TOWN_CENTRES } from "@/components/blocks/day-map-helpers"
import type { Database } from "@/db/types"
import type { Town } from "@/lib/admin/types"
import { normalizeStreet } from "@/lib/booking/known-address"
import { readOptionalEnv } from "@/lib/env"
import { cleanText } from "@/lib/format/contact"
import { addressQuery } from "@/lib/geocode"
import { searchAddress } from "@/lib/geocode/nominatim"
import { placePoint } from "@/lib/places/google-server"
import { haversine } from "../order"
import type { LatLng } from "../order"

// The map point of the address a new booking is for, so the offer rule reads the customer's own street and not the centre of the town
// (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 2). The ONE place a browser's street becomes a point: the browser sends words,
// never a latitude. The same words and town give the same answer wherever a time is offered, held or booked. Nothing is stored.

/** The longest an offer waits for a lookup before the town centre answers. */
export const STREET_LOOKUP_MS = 1500
/** A point farther than this from the centre of the town the address names is a wrong match and is ignored. */
export const MAX_FROM_TOWN_KM = 25
const HIT_MS = 30 * 60_000
/** A miss is remembered too, long enough to cover one booking, so an offer and the booking of it read the same answer. */
const MISS_MS = 5 * 60_000
const MAX_CACHED = 500
/** The most live lookups a server instance makes in a minute, whoever asks: past it the town centre answers. */
export const LOOKUPS_A_MINUTE = 60

export type StreetGeocoder = (query: string) => Promise<LatLng | null>

/** Looked up the way a property is (`geocodeProperty`): Google Places first when the site has its key, Nominatim otherwise or on a miss. */
const liveGeocoder: StreetGeocoder = async (query) => {
  const key = readOptionalEnv("GOOGLE_PLACES_KEY")
  const google = key ? { key, referer: readOptionalEnv("APP_URL") ?? "https://www.trailheadirrigation.com" } : null
  const found = google ? await placePoint(google, query).catch(() => null) : null
  return found ?? (await searchAddress(query))
}

let geocoder: StreetGeocoder = liveGeocoder
let timeout = STREET_LOOKUP_MS
const cache = new Map<string, { until: number; point: Promise<LatLng | null> }>()
let recent: number[] = []

/** Tests only: a pretend geocoder (and a short wait), with an empty cache. Called with nothing it puts the real one back. */
export function setStreetGeocoder(fake?: StreetGeocoder, timeoutMs = STREET_LOOKUP_MS): void {
  geocoder = fake ?? liveGeocoder
  timeout = timeoutMs
  cache.clear()
  recent = []
}

const nearTown = (p: LatLng, town: Town) => {
  const [lng, lat] = TOWN_CENTRES[town]
  return haversine(p, { lat, lng }) <= MAX_FROM_TOWN_KM
}

function lookUp(line1: string, town: Town): Promise<LatLng | null> {
  const key = `${town}|${normalizeStreet(line1)}`
  const now = Date.now()
  const have = cache.get(key)
  if (have && have.until > now) return have.point
  recent = recent.filter((at) => at > now - 60_000)
  if (recent.length >= LOOKUPS_A_MINUTE) return Promise.resolve(null)
  recent.push(now)
  let timer: ReturnType<typeof setTimeout> | undefined
  const point = Promise.race([
    Promise.resolve().then(() => geocoder(addressQuery({ address: line1, town }))),
    new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), timeout))),
  ])
    .then((found) => (found && nearTown(found, town) ? found : null))
    .catch(() => null)
    .finally(() => clearTimeout(timer))
  const entry = { until: now + MISS_MS, point }
  cache.delete(key)
  cache.set(key, entry)
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!)
  void point.then((found) => {
    if (found) entry.until = now + HIT_MS
  })
  return point
}

/**
 * The point of a street in a town: a property on file answers with its own, any other street with a house number is looked up. Null (the town
 * centre, as before) for no street, a miss, a slow or failing lookup and a match far from the town. Never throws.
 */
export async function streetPoint(db: Database, organizationId: string, address: { street?: string | null; town: Town }): Promise<LatLng | null> {
  try {
    const line1 = cleanText(address.street ?? "")
    if (!/^\d+\S*\s+\S/.test(line1)) return null
    const onFile = await propertyOnFile({ db, organizationId }, line1, address.town)
    if (onFile?.geocodedAt) return onFile.lat !== null && onFile.lng !== null ? { lat: onFile.lat, lng: onFile.lng } : null
    return await lookUp(line1, address.town)
  } catch {
    return null
  }
}
