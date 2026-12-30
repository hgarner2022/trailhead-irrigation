import "server-only"
import { and, asc, desc, eq, isNull, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { TOWN_CENTRES } from "@/components/blocks/day-map-helpers"
import { ADDRESS_NEEDED, needsAddress } from "@/lib/admin/address-needed"
import type { Town } from "@/lib/admin/types"
import { enqueue } from "@/lib/queue"
import { searchAddress, type NominatimDeps } from "./nominatim"

/** The Nominatim query for a property: street, town, state, country. */
export const addressQuery = (p: { address: string; town: string }) => `${p.address}, ${p.town}, CO, USA`

/**
 * Geocode a property once and keep the answer forever: a property with `geocoded_at` set is never looked up again (a miss is
 * cached too, as a null pair, and the map draws it at the town centre with a hollow pin). Returns the point, or null.
 */
export async function geocodeProperty(db: Database, propertyId: string, deps: NominatimDeps & { now?: Date; places?: (query: string) => Promise<{ lat: number; lng: number } | null> } = {}) {
  const [p] = await db.select().from(s.property).where(eq(s.property.id, propertyId))
  if (!p || needsAddress(p.address)) return null
  if (p.geocodedAt) return p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : null
  // Google Places first when the site has its key (street-level, the same service the address box uses); Nominatim otherwise or on a miss.
  const point = (deps.places ? await deps.places(addressQuery(p)) : null) ?? (await searchAddress(addressQuery(p), deps))
  await db.update(s.property).set({ lat: point?.lat ?? null, lng: point?.lng ?? null, geocodedAt: deps.now ?? new Date() })
    // written only while the address is still the one looked up: one corrected meanwhile has a lookup of its own queued
    .where(and(eq(s.property.id, propertyId), eq(s.property.address, p.address), eq(s.property.town, p.town)))
  return point
}

/** Queue a geocode, spaced a second after the last queued one so a burst of new properties drains at Nominatim's pace. A property that already has a point is skipped. The queue keeps one item per key, so a corrected address (`again`) goes under a new one. */
export async function enqueueGeocode(db: Database, organizationId: string, propertyId: string, now = new Date(), o: { again?: boolean } = {}) {
  const [p] = await db.select({ geocodedAt: s.property.geocodedAt }).from(s.property).where(and(eq(s.property.id, propertyId), eq(s.property.organizationId, organizationId)))
  if (!p || p.geocodedAt) return false
  const [last] = await db.select({ runAfter: s.queueItem.runAfter }).from(s.queueItem)
    .where(and(eq(s.queueItem.kind, "geocode"), eq(s.queueItem.status, "pending"))).orderBy(desc(s.queueItem.runAfter)).limit(1)
  const runAfter = new Date(Math.max(now.getTime(), last ? last.runAfter.getTime() + 1000 : 0))
  return enqueue(db, organizationId, "geocode", o.again ? `${propertyId}:${crypto.randomUUID()}` : propertyId, { propertyId }, runAfter)
}

/** The lookup query for a person's start address: the address as written, with the state added when it does not name one. */
export const startAddressQuery = (address: string) => (/\b(CO|Colorado)\b/i.test(address) ? address : `${address}, CO, USA`)

/**
 * Queue the lookup of a person's start address (Settings, People, Start point) on the same `geocode` task a property uses. The key is new for each change,
 * so a later edit is looked up again; the task looks up only the address the person still has.
 */
export async function enqueuePersonStartGeocode(db: Database, organizationId: string, personId: string, address: string, now = new Date()) {
  return enqueue(db, organizationId, "geocode", `person-start:${personId}:${crypto.randomUUID()}`, { personId, address }, now)
}

/**
 * Look up a person's start address the way a property is looked up (Google Places first when the site has its key, Nominatim otherwise or on a miss)
 * and keep the point on the person. An address the person no longer has (edited again since it was queued) is skipped. A miss leaves the point empty, so
 * the scheduler keeps starting their day from Erie. Returns the point, or null.
 */
export async function geocodePersonStart(db: Database, personId: string, address: string, deps: NominatimDeps & { places?: (query: string) => Promise<{ lat: number; lng: number } | null> } = {}) {
  const [p] = await db.select({ startAddress: s.person.startAddress }).from(s.person).where(eq(s.person.id, personId))
  if (!p || !p.startAddress || p.startAddress !== address) return null
  const query = startAddressQuery(address)
  const point = (deps.places ? await deps.places(query) : null) ?? (await searchAddress(query, deps))
  // written only while the address is still the one looked up
  await db.update(s.person).set({ startLat: point?.lat ?? null, startLng: point?.lng ?? null }).where(and(eq(s.person.id, personId), eq(s.person.startAddress, address)))
  return point
}

/** The most properties one cron pass queues for a first lookup. */
export const GEOCODE_BACKFILL_LIMIT = 50

/**
 * Queue a lookup for properties nobody has looked up yet (older ones, and any whose enqueue was lost), oldest first, at most
 * `GEOCODE_BACKFILL_LIMIT` a pass. Idempotent: `enqueueGeocode` skips a looked-up property and the queue's own key dedupes a
 * pending one. Returns how many it queued.
 */
export async function enqueueMissingGeocodes(db: Database, now = new Date(), limit = GEOCODE_BACKFILL_LIMIT) {
  const missing = await db.select({ id: s.property.id, organizationId: s.property.organizationId }).from(s.property)
    .where(and(isNull(s.property.geocodedAt), ne(s.property.address, ADDRESS_NEEDED))).orderBy(asc(s.property.createdAt), asc(s.property.id)).limit(limit)
  let queued = 0
  for (const p of missing) if (await enqueueGeocode(db, p.organizationId, p.id, now)) queued++
  return queued
}

/** Where the map draws a visit: its own point, else the town's centre (the map's own `TOWN_CENTRES`). `exact` is false for the fallback. */
export function mapPoint(p: { lat: number | null; lng: number | null; town: Town }) {
  if (p.lat !== null && p.lng !== null) return { lat: p.lat, lng: p.lng, exact: true }
  const [lng, lat] = TOWN_CENTRES[p.town]
  return { lat, lng, exact: false }
}
