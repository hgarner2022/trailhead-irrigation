// Season Pass pricing. The pass is the spring turn-on and the fall blowout;
// the July inspection is an add-on the customer chooses (Hannah, 2026-11-12:
// "the default be a spring turn on and then a blowout, and they can do an
// add-on for a summer inspection"). Each visit is invoiced at its standard
// per-zone rate, after the visit. What the customer buys is the reserved
// blowout date, the schedule kept for them, and one card on file.
//
// The per-visit prices are the turn-on, inspection and blowout rows of the
// `service` table (Settings > Services): `passVisitsFrom(rows)` reads them,
// and every caller that has loaded the rows passes the result in. The numbers
// below are only the defaults (they seed the rows through SERVICE_LIST, and
// stand in where no rows are loaded: stories, tests, a build with no database).

import { defaultWindows } from "@/lib/settings/defaults"

/** The default price for each zone past the ones a visit includes. */
export const EXTRA_ZONE_PRICE = 10

export type PassVisitKey = "turn-on" | "inspection" | "blowout"

export interface SeasonPassVisit {
  key: PassVisitKey
  name: string
  when: string
  /** whole dollars for up to `includedZones` */
  base: number
  includedZones: number
  /** whole dollars for each zone past `includedZones` */
  extraZonePrice: number
}

const DEFAULT_VISITS = [
  {
    key: "turn-on",
    name: "Spring turn-on & system check",
    when: "April to May",
    base: 145,
    includedZones: 8,
    extraZonePrice: EXTRA_ZONE_PRICE,
  },
  {
    key: "inspection",
    name: "Mid-season inspection & tune-up",
    when: "July",
    base: 145,
    includedZones: 8,
    extraZonePrice: EXTRA_ZONE_PRICE,
  },
  {
    key: "blowout",
    name: "Fall blowout & winterization",
    when: "October",
    base: 95,
    includedZones: 6,
    extraZonePrice: EXTRA_ZONE_PRICE,
  },
] as const satisfies readonly SeasonPassVisit[]

/** The three visits at the default prices, in season order. */
export const SEASON_PASS_VISITS: readonly SeasonPassVisit[] = DEFAULT_VISITS

/** What `passVisitsFrom` reads from a service row (a `ServiceDef`, structurally, so this module imports nothing from services.ts). */
export interface PassRateRow {
  kind: string
  price?: number
  includedZones?: number
  extraZonePrice?: number
  minZones?: number
}

/**
 * The pass's visits priced from the service rows Settings edits: for each visit, the row of its kind with the smallest zone band (the turn-on and the
 * inspection have one row per band, edited together), its price, included zones and price per extra zone. A kind with no priced row keeps the default.
 */
export function passVisitsFrom(rows: readonly PassRateRow[]): readonly SeasonPassVisit[] {
  return DEFAULT_VISITS.map((visit) => {
    const row = rows
      .filter((r) => r.kind === visit.key && r.price !== undefined)
      .sort((a, b) => (a.minZones ?? 0) - (b.minZones ?? 0))[0]
    if (!row) return visit
    return { ...visit, base: row.price!, includedZones: row.includedZones ?? visit.includedZones, extraZonePrice: row.extraZonePrice ?? 0 }
  })
}

const visitOf = (visits: readonly SeasonPassVisit[], key: PassVisitKey) => visits.find((v) => v.key === key) ?? DEFAULT_VISITS.find((v) => v.key === key)!

/** The version of the Season Pass terms a checkout records with its consent; bump it when the Season Pass section of /terms changes. */
export const TERMS_VERSION = "2026-11"

export const MIN_ZONES = 6
export const MAX_ZONES = 16

export function visitPrice(visit: Pick<SeasonPassVisit, "base" | "includedZones" | "extraZonePrice">, zones: number): number {
  return visit.base + Math.max(0, zones - visit.includedZones) * visit.extraZonePrice
}

/** The two visits every pass has, in season order. */
export const SEASON_PASS_CORE: readonly SeasonPassVisit[] = [DEFAULT_VISITS[0], DEFAULT_VISITS[2]]
/** The July visit, added when the customer asks for it. */
export const SEASON_PASS_ADD_ON: SeasonPassVisit = DEFAULT_VISITS[1]
/** The July visit of the visits given (priced from the rows). */
export const addOnOf = (visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS): SeasonPassVisit => visitOf(visits, "inspection")

/** The visits on a pass, in season order: the two, or the three with the inspection. `visits` are the priced visits (`passVisitsFrom`), the defaults when left out. */
export function passVisits(inspection: boolean, visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS): readonly SeasonPassVisit[] {
  const keys: readonly PassVisitKey[] = inspection ? ["turn-on", "inspection", "blowout"] : ["turn-on", "blowout"]
  return keys.map((k) => visitOf(visits, k))
}

export function seasonPassPrice(zones: number, inspection = false, visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS): number {
  return passVisits(inspection, visits).reduce((sum, v) => sum + visitPrice(v, zones), 0)
}

/** The day each visit's window closes for the season (MM-DD); after November 1 the next season is on sale (wiring plan, decision 15). */
export const WINDOW_CLOSES = Object.fromEntries(defaultWindows(2000).map((w) => [w.kind, w.closesOn.slice(5, 10)])) as Record<PassVisitKey, string>
const SEASON_ROLLS = "11-01"

/**
 * The visits a pass bought today still has ahead: all of them from November
 * to May, the blowout alone (with July while July is open) once the turn-on
 * window has closed. `today` is YYYY-MM-DD in Mountain time. (The scheduling
 * flow, 2026-11-12: a pass bought mid-season sells only what is ahead.)
 */
export function visitsOnSale(inspection: boolean, today: string, visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS): readonly SeasonPassVisit[] {
  const monthDay = today.slice(5, 10)
  if (monthDay >= SEASON_ROLLS) return passVisits(inspection, visits)
  return passVisits(inspection, visits).filter((v) => monthDay <= WINDOW_CLOSES[v.key])
}

/** The price of what is on sale today. */
export function priceOnSale(zones: number, inspection: boolean, today: string, visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS): number {
  return visitsOnSale(inspection, today, visits).reduce((sum, v) => sum + visitPrice(v, zones), 0)
}

/** Rows for the static price table (also what AI answers can quote): the pass, and the pass with the July inspection. */
export function seasonPassTable(visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS) {
  return [6, 8, 10, 12, 14, 16].map((zones) => ({
    zones,
    turnOn: visitPrice(visitOf(visits, "turn-on"), zones),
    blowout: visitPrice(visitOf(visits, "blowout"), zones),
    total: seasonPassPrice(zones, false, visits),
    inspection: visitPrice(visitOf(visits, "inspection"), zones),
    totalWithInspection: seasonPassPrice(zones, true, visits),
  }))
}
export const SEASON_PASS_TABLE = seasonPassTable()

/** The pass for the fewest zones, and the July add-on for the fewest zones, at the visits given. */
export const seasonPassFrom = (visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS) => seasonPassPrice(MIN_ZONES, false, visits)
export const inspectionFrom = (visits: readonly SeasonPassVisit[] = SEASON_PASS_VISITS) => visitPrice(addOnOf(visits), MIN_ZONES)
export const SEASON_PASS_FROM = seasonPassFrom()
export const INSPECTION_FROM = inspectionFrom()
