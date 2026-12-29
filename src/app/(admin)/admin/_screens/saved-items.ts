import type { ServiceItem } from "@/lib/admin/types"
import { LINE_NAMES } from "@/lib/jobs/lines"
import { priceRuleWords, serviceCost, type ServiceKind } from "@/lib/services"
import { groupServices, type ServiceGroup } from "./settings-services"

// The saved items Add a line searches (docs/plans/2026-12-29-quote-line-items-research.md): what Trailhead sells, picked instead of typed. On the live pages they are the services in Settings that are still
// offered, read by `savedItemsOf`, so a service added or repriced there is in the list. The one list for a quote's lines and a job's. Pure data and one search.

export interface SavedItem {
  /** the catalogue row the line is sold from (`service.key`): for a service sold by zone band, the band this yard falls in */
  key: string
  name: string
  group: "Services" | "Products"
  description?: string
  /** whole dollars for one, for this yard's zones; left out when the item has no set price */
  price?: number
  /** the price in words, when it is more than one number ("$145 an hour", "$145 up to 8 zones, then $10 a zone") */
  priceWords?: string
  taxable?: boolean
}

/** The band this yard falls in; the smallest while the zones are unknown, the largest for a yard bigger than every band (the per-zone price covers the rest). */
const bandFor = (rows: readonly ServiceItem[], zones: number | null | undefined): ServiceItem =>
  zones == null ? rows[0]! : (rows.find((r) => zones <= (r.maxZones ?? Infinity)) ?? rows.at(-1)!)

const SEASONAL: readonly string[] = ["turn-on", "inspection", "blowout"]
/** A season's visit goes by its line name ("Spring turn-on", "Fall blowout"), as it does on every job, while Settings has one of it; anything else by its name in Settings. */
const lineName = (g: ServiceGroup, all: readonly ServiceGroup[]) => {
  const kind = g.rows[0]!.kind
  return SEASONAL.includes(kind) && all.filter((x) => x.rows[0]!.kind === kind).length === 1 ? (LINE_NAMES[kind as ServiceKind] ?? g.name) : g.name
}

/** What Trailhead does most comes first, then everything else by name: Settings hands its rows over in the order of a key nobody sees. */
const FIRST = ["turn-on", "blowout", "inspection", "repair"]
// a quoted one (Larger sprinkler repair) follows the priced one of its kind
const rank = (s: ServiceItem) => (FIRST.includes(s.kind) ? FIRST.indexOf(s.kind) + (s.quoteOnly ? 0.5 : 0) : FIRST.length)

/** The services in Settings that are offered, as saved items, each priced for this yard's zones. */
export function savedItemsOf(services: readonly ServiceItem[], zones?: number | null): SavedItem[] {
  const groups = groupServices(services.filter((s) => s.active !== false)).map((g, _i, all) => ({ g, name: lineName(g, all), rank: rank(g.rows[0]!) }))
  return groups.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name)).map(({ g, name }) => {
    const row = bandFor(g.rows, zones)
    const price = row.price === undefined ? undefined : serviceCost(row, zones ?? row.includedZones ?? 0)
    const words = priceRuleWords(row)
    return {
      key: row.key,
      name,
      group: "Services",
      ...(row.description ? { description: row.description } : {}),
      ...(price !== undefined ? { price } : {}),
      ...(price !== undefined && words ? { priceWords: words } : {}),
      taxable: row.taxable ?? false,
    }
  })
}

/** The items whose name holds every word typed, in the list's own order; all of them while nothing is typed. */
export function findSaved(items: readonly SavedItem[], query: string): SavedItem[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter((i) => words.every((w) => i.name.toLowerCase().includes(w)))
}

/** The price as the list shows it, or empty when the item has none. */
export const savedPriceWords = (i: SavedItem): string => i.priceWords ?? (i.price !== undefined ? `$${i.price.toLocaleString("en-US")}` : "")
