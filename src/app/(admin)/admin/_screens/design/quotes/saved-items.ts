import { CATALOGUE } from "@/lib/booking/services"
import { SERVICE_LIST, priceRuleWords } from "@/lib/services"
import { SERVICE_CHOICES } from "../requests/request-catalogue"
import type { SavedItem } from "../../saved-items"

// SAMPLE saved items for the prototype's quote page: the services are the catalogue's; the small repairs and the products are a few rows of Trailhead's own Jobber list, with the names and prices they have
// there. The live pages read theirs from Settings (`savedItemsOf`, ../../saved-items.ts) and never import this file.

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
