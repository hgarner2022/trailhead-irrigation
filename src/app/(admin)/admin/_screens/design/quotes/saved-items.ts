import { CATALOGUE } from "@/lib/booking/services"
import { SERVICE_LIST, priceRuleWords } from "@/lib/services"
import { SERVICE_CHOICES } from "../requests/request-catalogue"

// The saved items Add a line searches (docs/plans/2026-12-29-quote-line-items-research.md): what Trailhead sells, picked instead of typed. Two groups, as in Jobber's own list: services and products.
// PROTOTYPE: the services are the catalogue's; the small repairs and the products are a few rows of Trailhead's own Jobber list, with the names and prices they have there, as SAMPLE data. On the live page
// they would all be rows in Settings. Pure data and one search.

export interface SavedItem {
  key: string
  name: string
  group: "Services" | "Products"
  description?: string
  /** whole dollars for one; left out when the item has no set price */
  price?: number
  /** the price in words, when it is more than one number ("$145 an hour", "$145 up to 8 zones, then $10 a zone") */
  priceWords?: string
}

const services: SavedItem[] = SERVICE_CHOICES.flatMap((c) => {
  const key = CATALOGUE.find((e) => e.key === c.key)?.serviceKeys[0]
  const row = SERVICE_LIST.find((s) => s.key === key)
  return row ? [{ key: row.key, name: c.name, group: "Services" as const, description: row.description, ...(row.price !== undefined ? { price: row.price, priceWords: priceRuleWords(row) } : {}) }] : []
})

const sample = (group: SavedItem["group"], rows: readonly [string, number][]): SavedItem[] => rows.map(([name, price]) => ({ key: `sample-${name.toLowerCase().replace(/\W+/g, "-")}`, name, group, price }))

export const SAMPLE_SAVED_ITEMS: readonly SavedItem[] = [
  ...services,
  ...sample("Services", [["Manifold rebuild", 500], ["Backflow poppet bonnet replacement", 60], ["Replace solenoid", 30], ["Raise and straighten head", 10], ["Nozzle replacement", 5]]),
  ...sample("Products", [["Valve replacement", 50], ["Pop up sprinkler head", 20], ["Rotor head replacement", 20], ["Hunter MP Rotator nozzle", 10], ["Poly pipe fittings", 3]]),
]

/** The items whose name holds every word typed, in the list's own order; all of them while nothing is typed. */
export function findSaved(items: readonly SavedItem[], query: string): SavedItem[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter((i) => words.every((w) => i.name.toLowerCase().includes(w)))
}

/** The price as the list shows it, or empty when the item has none. */
export const savedPriceWords = (i: SavedItem): string => i.priceWords ?? (i.price !== undefined ? `$${i.price.toLocaleString("en-US")}` : "")
