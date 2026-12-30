import { normalizeStreet } from "@/lib/booking/known-address"
import type { Town, Yard } from "@/lib/admin/types"
import { isServedZip, isZip, outOfAreaMessage, serviceability, typedPlace, zipCityMismatch, type PlaceSuggestion } from "@/lib/places"
import type { ServiceArea } from "@/lib/settings/service-area"

// A property's address as the office types it (docs/plans/2026-12-30-property-addresses-plan.md): the rules of the three fields, pure. The ZIP decides the town, as it does everywhere
// (`serviceability`); a street this customer already has is refused; a place outside the service area is refused in the words the booking form uses.

export interface PropertyAddress {
  street: string
  /** empty until a town is chosen or a ZIP names it */
  town: Town | ""
  /** empty for a property saved before ZIP codes were kept */
  zip: string
}

export const NO_ADDRESS: PropertyAddress = { street: "", town: "", zip: "" }
/** What the office reads where a street would be. Staff only: no message, page or receipt of a customer's may hold it. */
export const ADDRESS_NEEDED = "Address needed"
const MIN_STREET = 3

export const hasStreet = (a: PropertyAddress | null | undefined): a is PropertyAddress => Boolean(a && a.street.trim())
export const streetLine = (a: PropertyAddress | null | undefined): string => (hasStreet(a) ? a.street : ADDRESS_NEEDED)
/** "Erie, CO 80516"; nothing while the address is missing, because the town is not known either. */
export const townLine = (a: PropertyAddress | null | undefined): string => (hasStreet(a) && a.town ? `${a.town}, CO${a.zip ? ` ${a.zip}` : ""}` : "")
export const sameAddress = (a: PropertyAddress, b: PropertyAddress) => a.street.trim() === b.street.trim() && a.town === b.town && a.zip.trim() === b.zip.trim()

/** The address a pick from the list gives, and why it cannot be used when it is outside the service area. */
export function addressOfPlace(place: PlaceSuggestion, area?: ServiceArea): { address: PropertyAddress; outside: string | null } {
  const s = serviceability(place, area)
  return s.ok ? { address: { street: place.line1, town: s.town, zip: place.zip }, outside: null } : { address: { street: place.line1, town: "", zip: place.zip }, outside: outOfAreaMessage(s, area) }
}

/** A typed ZIP names the town at once when it is one we serve. */
export const withZip = (a: PropertyAddress, zip: string, area: ServiceArea): PropertyAddress => ({ ...a, zip, town: area.zips[zip] ?? a.town })

export interface AddressProblems {
  street?: string
  town?: string
  zip?: string
}

/** What stops Save, each under its own field. `others` are the customer's other properties. */
export function addressProblems(a: PropertyAddress, area: ServiceArea, others: readonly PropertyAddress[] = []): AddressProblems {
  const zip = a.zip.trim()
  const twin = others.find((o) => hasStreet(o) && normalizeStreet(o.street) === normalizeStreet(a.street) && o.town === a.town)
  const street = a.street.trim().length < MIN_STREET ? "Add the street." : twin ? `This customer already has ${twin.street}.` : undefined
  const zipWords = zip === "" ? undefined : !isZip(zip) ? "A zip code is five digits." : !isServedZip(zip, area) ? outOfAreaMessage({ ok: false, place: zip }, area) : undefined
  const town = zipWords ? undefined : a.town === "" ? "Choose the town." : (zipCityMismatch(typedPlace(a.street, a.town, zip), area) ?? undefined)
  return { ...(street ? { street } : {}), ...(town ? { town } : {}), ...(zipWords ? { zip: zipWords } : {}) }
}

export const noProblems = (p: AddressProblems) => !p.street && !p.town && !p.zip

const visits = (n: number) => `${n} ${n === 1 ? "visit" : "visits"}`

/** What saving a changed address does, said before Save: the visits ahead go to the new address and the earlier ones read it too. */
export function changeLines({ ahead, past }: { ahead: number; past: number }): string {
  const next = ahead > 0 ? `${visits(ahead)} ahead ${ahead === 1 ? "moves" : "move"} to this address. Nobody is notified.` : "Nobody is notified."
  return past > 0 ? `${next} The ${visits(past)} already complete will show it too.` : next
}

/** "8 zones" for the row; nothing until the zones are known. */
export const zonesWords = (y: Pick<Yard, "zones">): string => (y.zones ? `${y.zones} zones` : "")
