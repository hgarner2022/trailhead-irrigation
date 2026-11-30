// The published prices, in ONE place: every number the marketing pages, the JSON-LD, public/pricing.md and public/llms.txt say about a
// service, read from the catalogue (`loadCatalogue`'s rows, the defaults when none are passed). A page renders its strings from `pricesOf`
// and never types a price. Pure, no secrets: marketing imports it.
import { lengthWords } from "@/lib/booking/services"
import { RACHIO_PRICING } from "@/lib/rachio-data"
import { inspectionFrom, passVisitsFrom, seasonPassFrom, type SeasonPassVisit } from "@/lib/season-pass"
import { SERVICE_LIST, type ServiceDef, type ServiceKind } from "@/lib/services"

/**
 * The hourly labour rate for a repair bigger than the visit covers, in whole dollars. The `service` table has no hourly field (adding one is a
 * migration), so this constant is the one place it is written: the repair page, /pricing, pricing.md and llms.txt all read it.
 */
export const REPAIR_HOURLY_RATE = 145

/** A per-zone price: `price` for up to `includedZones`, then `extraZonePrice` for each zone past them. */
export interface ZoneRule {
  price: number
  includedZones: number
  extraZonePrice: number
}

export interface Prices {
  turnOn: ZoneRule
  inspection: ZoneRule
  blowout: ZoneRule
  /** the pass's visits at these rates, for the calculator and the Season Pass table */
  passVisits: readonly SeasonPassVisit[]
  /** the Season Pass for the fewest zones, and the same with the July add-on's price on its own */
  seasonPassFrom: number
  inspectionFrom: number
  repair: { visit: number; hourly: number }
  /** the water efficiency visit: its price when it is booked online, and whether it is quoted (Settings > Services: We quote) */
  waterEfficiency: { price?: number; quoted: boolean }
  rachio: { controller8Zone: number; controller16Zone: number }
  /** the stored visit length (`slot_minutes`) of the smallest band, in minutes */
  minutes: { turnOn: number; blowout: number; repair: number; inspection: number }
  /** the most zones the smallest turn-on band covers, the yard size `minutes.turnOn` is for */
  turnOnBandZones: number
}

const ruleOf = (v: SeasonPassVisit): ZoneRule => ({ price: v.base, includedZones: v.includedZones, extraZonePrice: v.extraZonePrice })
const smallest = (list: readonly ServiceDef[], kind: ServiceKind) => list.filter((s) => s.kind === kind && !s.quoteOnly).sort((a, b) => (a.minZones ?? 0) - (b.minZones ?? 0))[0]
const byKey = (list: readonly ServiceDef[], key: string) => list.find((s) => s.key === key)

/** Every published price, read from the catalogue given (the loaded rows), else from the defaults. A service missing from the rows keeps its default. */
export function pricesOf(catalogue: readonly ServiceDef[] = SERVICE_LIST): Prices {
  const visits = passVisitsFrom(catalogue)
  const [turnOn, inspection, blowout] = (["turn-on", "inspection", "blowout"] as const).map((k) => visits.find((v) => v.key === k)!)
  const fallback = (key: string) => byKey(catalogue, key) ?? byKey(SERVICE_LIST, key)
  const repair = fallback("repair")
  const water = byKey(catalogue, "water-efficiency")
  const minutesOf = (kind: ServiceKind) => (smallest(catalogue, kind) ?? smallest(SERVICE_LIST, kind))?.slotMinutes ?? 60
  return {
    turnOn: ruleOf(turnOn!),
    inspection: ruleOf(inspection!),
    blowout: ruleOf(blowout!),
    passVisits: visits,
    seasonPassFrom: seasonPassFrom(visits),
    inspectionFrom: inspectionFrom(visits),
    repair: { visit: repair?.price ?? 0, hourly: REPAIR_HOURLY_RATE },
    waterEfficiency: water ? { ...(water.price !== undefined && !water.quoteOnly ? { price: water.price } : {}), quoted: water.quoteOnly || !water.bookable } : { quoted: true },
    rachio: { controller8Zone: fallback("rachio-install-8")?.price ?? RACHIO_PRICING.controller8Zone, controller16Zone: fallback("rachio-install-16")?.price ?? RACHIO_PRICING.controller16Zone },
    minutes: { turnOn: minutesOf("turn-on"), blowout: minutesOf("blowout"), repair: repair?.slotMinutes ?? 60, inspection: minutesOf("inspection") },
    turnOnBandZones: (smallest(catalogue, "turn-on") ?? smallest(SERVICE_LIST, "turn-on"))?.maxZones ?? turnOn!.includedZones,
  }
}

/** The prices at the defaults: what stories, tests and the generated files read. */
export const DEFAULT_PRICES: Prices = pricesOf()

/** "$145", "$3,000". */
export const dollars = (n: number): string => `$${n.toLocaleString("en-US")}`

/** "$145 for up to 8 zones, +$10 per additional zone": the rule as the JSON-LD and pricing.md word it. */
export const zoneRuleWords = (r: ZoneRule): string => `${dollars(r.price)} for up to ${r.includedZones} zones, +${dollars(r.extraZonePrice)} per additional zone`

/** "about 1 hour", "about 30 minutes": a stored visit length in a sentence. */
export const aboutLength = (minutes: number): string => lengthWords(minutes).replace(/^About/, "about")
export { lengthWords }
