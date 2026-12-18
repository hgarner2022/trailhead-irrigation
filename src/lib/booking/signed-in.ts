// A signed-in customer in the booking form (Hannah, Dec 1 2026: a customer who is signed in already has an address, zones, access, contact and a card on file, so the form must not ask for them again).
// The form starts at Service and goes service, day and time, review, booked; a Season Pass keeps its Details step for the July add-on. What the form still asks is only what is missing: no property means the
// address step, no card means the card step. Pure, no React. The customer's own facts are filled in and are never shown back beyond the "On file" marks the form already draws.
import type { PortalCustomerType } from "@/api/v1/portal/schemas"
import { accessOf, addressKey, type KnownProperty } from "@/lib/booking/known-address"
import { serviceability, type PlaceSuggestion } from "@/lib/places"
import { DEFAULT_SERVICE_AREA_DETAILS, firstZipOf, type ServiceArea } from "@/lib/settings/service-area"
import type { Town } from "@/lib/admin/types"
import type { ServiceEntry } from "@/lib/booking/services"

export interface SignedIn {
  place: PlaceSuggestion
  town: Town
  firstName: string
  lastName: string
  email: string
  phone: string
  /** the yard and the card as the account holds them; the same shape a known address gives the form */
  property: KnownProperty
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The customer's first property as the form's address, or null when they have none we can serve (the form then asks for the address). Their card is "Visa ending 4242" when one is on file. */
export function signedInFrom(customer: Pick<PortalCustomerType, "firstName" | "lastName" | "email" | "phone" | "card" | "properties">, area: ServiceArea = DEFAULT_SERVICE_AREA_DETAILS): SignedIn | null {
  const p = customer.properties[0]
  if (!p?.address || !p.town) return null
  const zip = firstZipOf(area, p.town)
  const place: PlaceSuggestion = { id: `property-${p.id}`, label: `${p.address}, ${p.town}, CO ${zip}`.trim(), line1: p.address, town: p.town, state: "CO", zip }
  const served = serviceability(place, area)
  if (!served.ok || !addressKey(place)) return null
  const card = customer.card?.last4 ? `${cap(customer.card.brand ?? "Card")} ending ${customer.card.last4}` : null
  const property: KnownProperty = { key: addressKey(place)!, zones: p.zones ?? 8, controller: p.controller ?? null, mustBeHome: p.mustBeHome, contact: { firstName: customer.firstName ?? "", lastName: customer.lastName ?? "" }, email: customer.email ?? "", card }
  return { place, town: served.town, firstName: customer.firstName ?? "", lastName: customer.lastName ?? "", email: customer.email ?? "", phone: customer.phone ?? "", property }
}

/** The answers a signed-in customer starts with: the address, who they are and the yard (zones and the access answer). */
export const signedInFields = (s: SignedIn) => ({ address: s.place.label, place: s.place, town: s.town, firstName: s.firstName, lastName: s.lastName, email: s.email, phone: s.phone, zones: s.property.zones ?? 8, access: accessOf(s.property) })

/** The steps a signed-in customer is never asked: the address and the contact always, the card when one is on file, and Details for a one-off visit (the yard is on file, and a Season Pass keeps it for the July add-on). */
export function skippedSteps(signedIn: boolean, service: ServiceEntry | null, quote: boolean, cardOnFile: boolean): readonly ("address" | "contact" | "card" | "details")[] {
  if (!signedIn) return []
  return ["address", "contact", ...(cardOnFile ? (["card"] as const) : []), ...(quote || service?.kind === "pass" || service?.kind === "quote" ? [] : (["details"] as const))]
}
