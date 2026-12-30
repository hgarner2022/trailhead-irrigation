import type { RecordFact } from "@/components/blocks/RecordPanel"
import { needsAddress } from "@/lib/admin/address-needed"
import { placeOf } from "@/lib/admin/properties"
import type { Client, Property, SoldJob, Visit, Yard } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import type { CustomerJobRow } from "./design/customer-types"

// The customer page's properties (docs/plans/2026-12-30-second-property-plan.md): a customer may have two homes, or have moved and kept the old one in the list. Pure.

/** a property with the number of visits already complete at it, which a corrected address would rewrite */
export type PropertyAt = Property & { complete: number }

export const propertiesAtOf = (properties: readonly Property[], visits: readonly Visit[]): PropertyAt[] =>
  properties.map((p) => ({ ...p, complete: visits.filter((v) => v.propertyId === p.id && v.status === "completed").length }))

/** What follows "Customer since" under the name: the one address, or how many there are. */
export function whereLine(properties: readonly Property[], street: string, town: string): string {
  if (properties.length > 1) return ` · ${properties.length} properties`
  return needsAddress(street) ? "" : ` · ${street}, ${town}`
}

/** Each job with the street it is at (the town for a caller who may not read the street), said only when the customer has more than one property. */
export function withStreets(rows: CustomerJobRow[], jobs: readonly Pick<SoldJob, "id" | "propertyId">[], client: Client): CustomerJobRow[] {
  if ((client.properties?.length ?? 0) < 2) return rows
  const propertyOf = new Map(jobs.map((j) => [j.id, j.propertyId]))
  return rows.map((r) => {
    const { address, town } = placeOf(client, propertyOf.get(r.id))
    return { ...r, at: address ?? town ?? "" }
  })
}

/** The yard's facts, one per set field, in the order the crew reads them. The gate code, the access note and the on-site phone are already absent for anyone who may not see them. */
export function propertyFacts(yard: Yard | undefined): RecordFact[] {
  if (!yard) return []
  return [
    ...(yard.zones ? ([["Zones", String(yard.zones)]] as RecordFact[]) : []),
    ...(yard.controller ? ([["Controller", yard.controller]] as RecordFact[]) : []),
    ...(yard.backflowLocation ? ([["Backflow", yard.backflowLocation]] as RecordFact[]) : []),
    ...(yard.gateCode ? ([["Gate code", yard.gateCode]] as RecordFact[]) : []),
    ["Must be home", yard.mustBeHome ? "Yes" : "No"],
    ...(yard.accessNote ? ([["Access note", yard.accessNote]] as RecordFact[]) : []),
    ...(yard.contactName ? ([["Contact", yard.contactName]] as RecordFact[]) : []),
    ...(yard.contactPhone ? ([["Contact phone", formatPhone(yard.contactPhone)]] as RecordFact[]) : []),
    ...(yard.notes ? ([["Property notes", yard.notes]] as RecordFact[]) : []),
  ]
}
