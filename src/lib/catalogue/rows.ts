// The service catalogue as the customer meets it: the `service` table rows that Settings > Services edits, mapped to the `ServiceDef` shape every
// pure module already reads. `SERVICE_LIST` (src/lib/services.ts) is only the default: it seeds the table and stands in when no rows can be read
// (Storybook, unit tests, a build with no database). Pure, no secrets: marketing, the booking form, the checkout and the API may all import it.
import { SERVICE_LIST, SERVICES, type ServiceDef, type ServiceKind } from "@/lib/services"

/** A `service` row as the database or `services.list` returns it: nullable where the column is. */
export interface ServiceRowLike {
  key: string
  name: string
  description: string | null
  kind: ServiceKind
  bookable: boolean
  taxable: boolean
  active: boolean
  minZones: number | null
  maxZones: number | null
  includedZones: number | null
  price: number | null
  extraZonePrice: number | null
  /** absent from an older reader's row: read as fixed */
  priceUnit?: string | null
  slotMinutes: number
  quoteOnly: boolean
  bookableFrom: string | null
  bookableTo: string | null
}

const opt = <T,>(v: T | null | undefined): T | undefined => (v === null ? undefined : v)

/** One row as a `ServiceDef`. A row with no description keeps the default text for its key, else none. */
export function serviceDefOfRow(r: ServiceRowLike): ServiceDef {
  return {
    key: r.key,
    name: r.name,
    description: r.description ?? SERVICES[r.key]?.description ?? "",
    kind: r.kind,
    bookable: r.bookable,
    ...(opt(r.minZones) !== undefined ? { minZones: r.minZones! } : {}),
    ...(opt(r.maxZones) !== undefined ? { maxZones: r.maxZones! } : {}),
    ...(opt(r.includedZones) !== undefined ? { includedZones: r.includedZones! } : {}),
    ...(opt(r.price) !== undefined ? { price: r.price! } : {}),
    ...(opt(r.extraZonePrice) !== undefined ? { extraZonePrice: r.extraZonePrice! } : {}),
    ...(r.priceUnit === "hour" ? { priceUnit: "hour" as const } : {}),
    slotMinutes: r.slotMinutes,
    quoteOnly: r.quoteOnly,
    taxable: r.taxable,
    active: r.active,
    bookableFrom: r.bookableFrom,
    bookableTo: r.bookableTo,
  }
}

/**
 * The catalogue a customer surface reads: the active rows, or the defaults when there are none (no database, or an organization not seeded yet).
 * An inactive row is dropped, so a service switched off in Settings is offered nowhere and priced nowhere a customer looks.
 */
export function catalogueOf(rows: readonly ServiceRowLike[] | null | undefined): ServiceDef[] {
  if (!rows || rows.length === 0) return [...SERVICE_LIST]
  return rows.filter((r) => r.active).map(serviceDefOfRow)
}

/** A `ServiceDef` as the seed writes its row: the inverse of `serviceDefOfRow`, for stories and tests that edit one field of the defaults. */
export function rowOfDef(d: ServiceDef): ServiceRowLike {
  return {
    key: d.key, name: d.name, description: d.description, kind: d.kind, bookable: d.bookable, taxable: d.taxable ?? false, active: d.active ?? true,
    minZones: d.minZones ?? null, maxZones: d.maxZones ?? null, includedZones: d.includedZones ?? null, price: d.price ?? null,
    extraZonePrice: d.extraZonePrice ?? null, priceUnit: d.priceUnit ?? "fixed", slotMinutes: d.slotMinutes, quoteOnly: d.quoteOnly, bookableFrom: d.bookableFrom ?? null, bookableTo: d.bookableTo ?? null,
  }
}

/** The default catalogue, for every caller that has not loaded rows (stories, tests, the static fallbacks). */
export const DEFAULT_CATALOGUE: readonly ServiceDef[] = SERVICE_LIST
