import { googlePlaceDetails, googlePlaces } from "@/lib/places/google"
import type { Town } from "@/lib/admin/types"
import type { AddressEdit } from "./AddressFields"
import type { VisitActions } from "./visit-actions-types"

// What a live page (the customer, the job, the quote) hands `AddressFields` and `AddressNeeded` for one property: the site's own address box, who else is there (`properties.atAddress`) and the
// save (`properties.update`). Undefined, and the address is only read, when there is no property to write to or the page has no such actions (a story, a technician). Pure wiring, no React.

export type AddressActions = Pick<VisitActions, "updateProperty" | "whoIsAt">

export function addressEditOf(p: { propertyId?: string; street?: string; town?: string }, actions: Partial<AddressActions> | undefined): AddressEdit | undefined {
  const { propertyId, street, town } = p
  const { updateProperty, whoIsAt } = actions ?? {}
  if (!propertyId || !town || !updateProperty || !whoIsAt) return undefined
  return {
    street: street ?? "",
    town: town as Town,
    provider: googlePlaces,
    details: googlePlaceDetails,
    onFile: async (address, at) => {
      const out = await whoIsAt(propertyId, address, at)
      return out.ok ? (out.data ?? undefined) : undefined
    },
    save: (change) => updateProperty(propertyId, change),
  }
}
