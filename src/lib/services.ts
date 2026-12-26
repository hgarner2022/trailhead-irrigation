import type { VisitKind } from "@/lib/admin/types"
import { EXTRA_ZONE_PRICE, SEASON_PASS_VISITS, visitPrice } from "@/lib/season-pass"
import { RACHIO_PRICING } from "@/lib/rachio-data"
import { checklistFor } from "@/lib/checklists"

/**
 * The services Trailhead sells, as data. Prices come from the site's own
 * modules (`season-pass.ts`, `rachio-data.ts`) and /pricing; nothing here is
 * a copied number except the repair's hourly rate ($145, /pricing and /pricing.md,
 * which have no shared constant). The database `service` table is seeded from
 * this list, and the Jobber catalogue is aligned to it once. Hannah settled
 * 2026-11-12 that the site's prices win. No secrets: marketing may import it.
 *
 * A turn-on or inspection has one entry per zone band because the slot
 * length changes with the band (audit medians: 60 minutes up to 8 zones, 90
 * to 12, 120 above). The cost of any zone count is `serviceCost`.
 */
/** Every kind a service can be: the screens' visit kinds plus the ones only booking and the catalogue use (the `visit_kind` enum). */
export type ServiceKind = VisitKind | "consult" | "rachio-install" | "aeration" | "lights"

export interface ServiceDef {
  key: string
  name: string
  /** what the visit includes, from Ryan's Jobber text with every price removed; shown on the job sheet and the pass page */
  description: string
  kind: ServiceKind
  bookable: boolean
  minZones?: number
  maxZones?: number
  /** zones the price covers */
  includedZones?: number
  /** whole dollars; undefined when the service is quoted */
  price?: number
  extraZonePrice?: number
  /** how the price is charged; the defaults leave it out for a fixed price (`PriceUnit`) */
  priceUnit?: PriceUnit
  slotMinutes: number
  quoteOnly: boolean
  /** the row's taxable flag; the defaults leave it out (false) */
  taxable?: boolean
  /** false once deactivated in Settings; the defaults leave it out (true). `loadCatalogue` drops inactive rows. */
  active?: boolean
  /** the span of the year a visit may fall in, "MM-DD" (src/lib/services-window.ts); the defaults leave it out (all year, or the kind's scheduling window) */
  bookableFrom?: string | null
  bookableTo?: string | null
  /** the visit's checklist template, item labels in order (src/lib/checklists.ts); copied to each visit when it is made. Empty or absent: no template */
  checklist?: readonly string[]
}

/**
 * How a service's price is charged (`service.price_unit`, Settings > Services, the owner's words "Fixed" and "Hourly"): "fixed" is the price, with its
 * zones rule when it has one (a blowout); "hour" is the hourly rate (repair). An hourly job's hours and its parts are lines the office adds to the job,
 * quote or invoice; the unit changes only how the price reads, never how a line's money is counted (quantity x unit price).
 */
export type PriceUnit = "fixed" | "hour"
export const PRICE_UNITS: readonly PriceUnit[] = ["fixed", "hour"]
export const PRICE_UNIT_WORDS: Record<PriceUnit, string> = { fixed: "Fixed", hour: "Hourly" }
export const isPriceUnit = (v: unknown): v is PriceUnit => v === "fixed" || v === "hour"

/** The change log's words for a service that was added ("Drip check" from "Not a service" to "Added") or deleted ("A service" to "Deleted"); Settings reads them to list the line under Services. */
export const SERVICE_ABSENT = "Not a service"
export const SERVICE_PRESENT = "A service"

const dollars = (n: number) => `$${n.toLocaleString("en-US")}`

/**
 * THE words for a service's price rule, read by every screen that names a catalogue price (the booking form, the account's offers, New job, Settings):
 * "$145 an hour" (the site's own "Sprinkler repair is $145 an hour, plus parts"), "$95 up to 6 zones, then $10 a zone", or "$145". Undefined when the
 * service has no price; each caller says that in its own words.
 */
export function priceRuleWords(s: Pick<ServiceDef, "price" | "includedZones" | "extraZonePrice" | "priceUnit">): string | undefined {
  if (s.price === undefined) return undefined
  if (s.priceUnit === "hour") return `${dollars(s.price)} an hour`
  if (s.includedZones && s.extraZonePrice) return `${dollars(s.price)} up to ${s.includedZones} zones, then ${dollars(s.extraZonePrice)} a zone`
  return dollars(s.price)
}

/**
 * How a service is offered online, the ONE reading of the two flags behind Settings > Services' Online select (Book a day, We quote, Off), used by
 * Settings and the booking form alike. `quoteOnly` wins (a row with both flags on reads We quote everywhere; services.create and services.update now
 * refuse that state), then a deactivated or not-bookable row is Off.
 */
export type OnlineMode = "book" | "quote" | "off"
export function onlineModeOf(row: { bookable?: boolean; quoteOnly?: boolean; active?: boolean }): OnlineMode {
  if (row.active === false) return "off"
  if (row.quoteOnly) return "quote"
  return row.bookable === false ? "off" : "book"
}

const [TURN_ON, INSPECTION, BLOWOUT] = SEASON_PASS_VISITS
/** What each visit includes, by service kind (the zone bands share one text; "other" has no catalogue entry) plus the quoted larger repair, which is its own text. The turn-on, inspection, blowout and repair texts are Ryan's Jobber wording with every price removed; the rest restate what the service's own page on the site says. Prices live on the service row. */
const DESCRIPTION: Record<Exclude<ServiceKind, "other"> | "repair-large", string> = {
  "turn-on":
    "Complete system activation and check: sprinkler head adjustments, minor leak fixes where possible, controller programming and a water efficiency evaluation. Larger repairs are quoted separately and may need a return visit.",
  inspection:
    "A full system check: head adjustments, a look at the backflow and manifold for leaks, controller programming and a water efficiency evaluation. Repairs are quoted separately.",
  blowout:
    "Compressor hookup and a blowout of every zone to clear water from the lines, valves and heads, and the backflow and controller readied for winter. We need access to the system, the controller and the backflow.",
  repair: "A visit to find the fault and fix what can be fixed on the spot. Larger repairs are quoted and may need a return visit.",
  consult: "A visit to look at the property and talk over what you have in mind, with a quote to follow. For a new system Ryan checks the water pressure and flow and puts the zone layout and price in writing before anyone digs.",
  "rachio-install":
    "A Rachio 3 for your zone count, mounted and wired to your existing valves, with the Wi-Fi set up, the zones named, the schedules built and a walkthrough of the app before we leave.",
  install:
    "A new sprinkler system designed for the yard: zones laid out from your water pressure and flow, heads and rotors matched per zone with head-to-head coverage, the controller and the backflow assembly, and a full system walkthrough after the install. Quoted on site after walking the property, with the zone layout and price in writing before anyone digs.",
  "repair-large": "The bigger repair found on a visit, one that needs parts we do not carry or more time: a valve rebuild, a line repair or a controller swap. Priced before any of that work starts, and you decide.",
  aeration: "Core aeration of the lawn: plugs pulled out of the compacted clay so water, air and fertilizer can get down to the roots. The plugs stay on the lawn and break down within a couple of weeks.",
  lights: "C9 bulbs on socket wire, cut to length for each run of the house and hung along the rooflines and peaks, with trees, bushes, walkways and railings lit if you want them. We supply the lights, and the takedown in January is included.",
}
const REPAIR_HOURLY_PRICE = 145
const WATER_EFFICIENCY_PRICE = 145
const WATER_EFFICIENCY_DESCRIPTION = "A visit to look at your yard and what you want to improve."
// A repair and a water efficiency visit are one hour on the schedule (the owner, Dec 26 2026; they were 120 and 90). Seed values only: a database that has rows keeps what Settings > Services holds.
const REPAIR_SLOT_MINUTES = 60
const WATER_EFFICIENCY_SLOT_MINUTES = 60
const LARGE_REPAIR_SLOT_MINUTES = 120
const BANDS = [
  { suffix: "8", minZones: 1, maxZones: 8, slotMinutes: 60 },
  { suffix: "12", minZones: 9, maxZones: 12, slotMinutes: 90 },
  { suffix: "16", minZones: 13, maxZones: 16, slotMinutes: 120 },
] as const

function seasonal(visit: typeof TURN_ON | typeof INSPECTION, slot: (band: (typeof BANDS)[number]) => number): ServiceDef[] {
  return BANDS.map((band) => ({
    key: `${visit.key}-${band.suffix}`,
    name: `${visit.name}, up to ${band.maxZones} zones`,
    description: DESCRIPTION[visit.key],
    kind: visit.key,
    bookable: true,
    minZones: band.minZones,
    maxZones: band.maxZones,
    includedZones: visit.includedZones,
    price: visit.base,
    extraZonePrice: EXTRA_ZONE_PRICE,
    slotMinutes: slot(band),
    quoteOnly: false,
  }))
}

const RAW: ServiceDef[] = [
  ...seasonal(TURN_ON, (b) => b.slotMinutes),
  // The inspection is 90 minutes at every size (audit median).
  ...seasonal(INSPECTION, () => 90),
  {
    key: "blowout",
    name: BLOWOUT.name,
    description: DESCRIPTION.blowout,
    kind: "blowout",
    bookable: true,
    minZones: 1,
    maxZones: 16,
    includedZones: BLOWOUT.includedZones,
    price: visitPrice(BLOWOUT, BLOWOUT.includedZones),
    extraZonePrice: EXTRA_ZONE_PRICE,
    slotMinutes: 30,
    quoteOnly: false,
  },
  // Charged by the hour (the owner: "Sprinkler repair is $145 an hour, plus parts"); the hours and parts are lines on the job.
  { key: "repair", name: "Sprinkler repair visit", description: DESCRIPTION.repair, kind: "repair", bookable: true, price: REPAIR_HOURLY_PRICE, priceUnit: "hour", slotMinutes: REPAIR_SLOT_MINUTES, quoteOnly: false },
  // Off for the web form (Hannah, Nov 22 2026: "get rid of the free consultation"); the office can still make one. The audit's $75 assessment was a Jobber test value.
  { key: "consult", name: "Free consultation", description: DESCRIPTION.consult, kind: "consult", bookable: false, price: 0, slotMinutes: 30, quoteOnly: false },
  // Water efficiency and drip work is usually quoted (the owner, Nov 30 2026: "often a quote"), so the default is We quote; the $145 visit price stays on the row for the office (Hannah, Nov 22 2026:
  // "Water efficiency is 145"). It still shares kind `consult` with the free consultation: its own kind needs a `visit_kind` enum value, which is a migration.
  { key: "water-efficiency", name: "Water efficiency and drip", description: WATER_EFFICIENCY_DESCRIPTION, kind: "consult", bookable: false, price: WATER_EFFICIENCY_PRICE, slotMinutes: WATER_EFFICIENCY_SLOT_MINUTES, quoteOnly: true },
  {
    key: "rachio-install-8",
    name: "Rachio smart controller install, up to 8 zones",
    description: DESCRIPTION["rachio-install"],
    kind: "rachio-install",
    bookable: true,
    minZones: 1,
    maxZones: 8,
    price: RACHIO_PRICING.controller8Zone,
    slotMinutes: 120,
    quoteOnly: false,
  },
  {
    key: "rachio-install-16",
    name: "Rachio smart controller install, 9 to 16 zones",
    description: DESCRIPTION["rachio-install"],
    kind: "rachio-install",
    bookable: true,
    minZones: 9,
    maxZones: 16,
    price: RACHIO_PRICING.controller16Zone,
    slotMinutes: 120,
    quoteOnly: false,
  },
  // Quoted, never booked online. (Hannah, Nov 20 2026, wanted the installation bookable as a design visit with no price; Settings > Services cannot yet show a bookable service with no price, so it stays
  // quoted until it can. The booking form reads this row: `bookingCatalogue({ install: "bookable" })` is what it looks like flipped.)
  { key: "install", name: "New sprinkler system installation", description: DESCRIPTION.install, kind: "install", bookable: false, slotMinutes: 120, quoteOnly: true },
  { key: "repair-large", name: "Larger sprinkler repair", description: DESCRIPTION["repair-large"], kind: "repair", bookable: false, priceUnit: "hour", slotMinutes: LARGE_REPAIR_SLOT_MINUTES, quoteOnly: true },
  // Not offered for the 2026 season (/pricing); listed so the catalogue is whole.
  { key: "aeration", name: "Core aeration", description: DESCRIPTION.aeration, kind: "aeration", bookable: false, slotMinutes: 60, quoteOnly: false },
  { key: "lights", name: "Christmas lights", description: DESCRIPTION.lights, kind: "lights", bookable: false, slotMinutes: 120, quoteOnly: true },
]

const LIST: ServiceDef[] = RAW.map((s) => ({ ...s, checklist: checklistFor(s) }))

export const SERVICES = Object.fromEntries(LIST.map((s) => [s.key, s])) as Record<string, ServiceDef> & {
  blowout: ServiceDef
}

export const SERVICE_LIST: readonly ServiceDef[] = LIST

/** What a visit costs for a zone count, in whole dollars; undefined when the service is quoted. */
export function serviceCost(service: Pick<ServiceDef, "price" | "includedZones" | "extraZonePrice">, zones: number): number | undefined {
  if (service.price === undefined) return undefined
  const extra = Math.max(0, zones - (service.includedZones ?? zones)) * (service.extraZonePrice ?? 0)
  return service.price + extra
}

/** The bookable service for a kind and zone count (the band that fits), from the list given (the loaded rows), else the defaults. */
export function serviceFor(kind: ServiceKind, zones: number, list: readonly ServiceDef[] = LIST): ServiceDef | undefined {
  return list.find(
    (s) => s.kind === kind && s.bookable && (s.minZones === undefined || zones >= s.minZones) && (s.maxZones === undefined || zones <= s.maxZones),
  )
}
