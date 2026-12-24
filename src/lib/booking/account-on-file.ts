// A signed-in customer on the booking form's Address step (the owner, Dec 23 2026: "shouldn't we already know their address if it's on file"). The account's own properties become the step's choices, the
// first one chosen, and their own name, email and phone fill the contact step. Read on the server as that customer (src/lib/booking/server/account.ts); an anonymous visitor has none of it. Only what the
// form uses crosses to the browser: never the gate code, an access note, the on-site contact or the card. The booking itself is decided by the address, as for anyone (`resolveBooker`). Pure, no React.
import type { PortalCustomerType } from "@/api/v1/portal/schemas"
import type { Town } from "@/lib/admin/types"
import { addressKey, type KnownProperty } from "@/lib/booking/known-address"
import { formatPhone } from "@/lib/format/contact"
import { serviceability, type PlaceSuggestion } from "@/lib/places"
import { firstZipOf, type ServiceArea } from "@/lib/settings/service-area"

export interface PropertyOnFile {
  place: PlaceSuggestion
  town: Town
  zones: number | null
  controller: string | null
  mustBeHome: boolean
}

export interface AccountOnFile {
  firstName: string
  lastName: string
  email: string
  phone: string
  /** the properties in the service area, oldest first; empty when the account holds none, and the step is then the plain address box */
  properties: PropertyOnFile[]
}

/** The id prefix of a place that is a property on file. A property holds its town and no ZIP, so its place carries a ZIP of that town for the server's checks: `isOnFilePlace` is how a screen knows not to print it. */
const ON_FILE_PREFIX = "on-file:"
export const isOnFilePlace = (place: Pick<PlaceSuggestion, "id"> | null): boolean => Boolean(place?.id.startsWith(ON_FILE_PREFIX))

export function accountOnFile(customer: Pick<PortalCustomerType, "firstName" | "lastName" | "email" | "phone" | "properties">, area: ServiceArea): AccountOnFile {
  const seen = new Set<string>()
  const properties = customer.properties.flatMap((p): PropertyOnFile[] => {
    if (!p.address?.trim() || !p.town) return []
    const place: PlaceSuggestion = { id: `${ON_FILE_PREFIX}${p.id}`, label: `${p.address}, ${p.town}, CO`, line1: p.address, town: p.town, state: "CO", zip: firstZipOf(area, p.town) }
    const key = addressKey(place)
    const served = serviceability(place, area)
    if (!key || !served.ok || seen.has(key)) return []
    seen.add(key)
    return [{ place, town: served.town, zones: p.zones, controller: p.controller, mustBeHome: p.mustBeHome }]
  })
  return { firstName: customer.firstName ?? "", lastName: customer.lastName ?? "", email: customer.email ?? "", phone: formatPhone(customer.phone), properties }
}

/** The answers the form starts with: who they are, and the first property when there is one. */
export function accountFields(a: AccountOnFile) {
  const first = a.properties[0]
  return { firstName: a.firstName, lastName: a.lastName, email: a.email, phone: a.phone, ...(first ? { address: first.place.label, place: first.place, town: first.town } : {}) }
}

/** A chosen property as the form's known address, with the signed-in customer as its customer; null for any other place. The card is never offered: a booking has no way to use the card on file. */
export function knownFromAccount(a: AccountOnFile, place: PlaceSuggestion): KnownProperty | null {
  const p = a.properties.find((x) => x.place.id === place.id)
  if (!p) return null
  return { key: addressKey(p.place)!, zones: p.zones, controller: p.controller, mustBeHome: p.mustBeHome, contact: { firstName: a.firstName, lastName: a.lastName }, email: a.email, card: null }
}
