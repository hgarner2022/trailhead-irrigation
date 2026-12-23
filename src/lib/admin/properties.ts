import type { Client, Property, Town } from "./types"

// A customer may have several properties. These are the one place an admin screen asks which of them a search named and which street a visit, a job or a sheet is at,
// so no screen reads `client.address` (the first property's street) for work that is at another one. Pure.

/** The street and town of one of the customer's properties: the one asked for, else the first. The street is left out for a caller who may not see it. */
export function placeOf(client: Client | undefined, propertyId?: string): { address?: string; town?: Town } {
  const found = propertyId ? client?.properties?.find((p) => p.id === propertyId) : undefined
  if (!client || !found) return { address: client?.address, town: client?.town }
  // the first property's street is also the customer's own `address`
  return { address: found.address ?? (found === client.properties![0] ? client.address : undefined), town: found.town }
}

/** "675 Moffat St, Erie": `placeOf` in one line. */
export function placeLine(client: Client | undefined, propertyId?: string): string {
  const at = placeOf(client, propertyId)
  return [at.address, at.town].filter(Boolean).join(", ")
}

/** Every street the customer has, the first property's first, each once. */
export function streetsOf(client: Client | undefined): string[] {
  return [...new Set([client?.address, ...(client?.properties ?? []).map((p) => p.address)].filter((a): a is string => Boolean(a)))]
}

/**
 * The property a search names: the one whose street and town hold the most of the query's words. Undefined when the first property does as well as any
 * (a search by name, by phone or by the first street), so a customer reads at their first property unless the search says another.
 */
export function matchedProperty(client: Client | undefined, query: string): Property | undefined {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const [first, ...rest] = client?.properties ?? []
  if (!first || rest.length === 0 || words.length === 0) return undefined
  const score = (address: string | undefined, town: string) => words.filter((w) => `${address ?? ""} ${town}`.toLowerCase().includes(w)).length
  let best: Property | undefined
  let most = score(first.address ?? client?.address, first.town)
  for (const p of rest) {
    const n = score(p.address, p.town)
    if (n > most) [best, most] = [p, n]
  }
  return best
}
