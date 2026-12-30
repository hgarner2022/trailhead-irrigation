import { googlePlaceDetails, googlePlaces } from "@/lib/places/google"
import type { Town } from "@/lib/admin/types"
import type { AddressEdit } from "./AddressFields"
import type { VisitActions } from "./visit-actions-types"

// What a live page (the customer, the job, the quote) hands `AddressFields` and `AddressNeeded` for one property: the site's own address box, who else is there (`properties.atAddress`) and the
// save (`properties.update`). Undefined, and the address is only read, when there is no property to write to or the page has no such actions (a story, a technician). Pure wiring, no React.

export type AddressActions = Pick<VisitActions, "updateProperty" | "whoIsAt">

const siteAddress = (at: { street?: string; town: string }, of: { propertyId: string } | { customerId: string }, whoIsAt: NonNullable<VisitActions["whoIsAt"]>): Omit<AddressEdit, "save"> => ({
  street: at.street ?? "",
  town: at.town as Town,
  provider: googlePlaces,
  details: googlePlaceDetails,
  onFile: async (address, town) => {
    const out = await whoIsAt(of, address, town)
    return out.ok ? (out.data ?? undefined) : undefined
  },
})

export function addressEditOf(p: { propertyId?: string; street?: string; town?: string }, actions: Partial<AddressActions> | undefined): AddressEdit | undefined {
  const { propertyId, street, town } = p
  const { updateProperty, whoIsAt } = actions ?? {}
  if (!propertyId || !town || !updateProperty || !whoIsAt) return undefined
  return { ...siteAddress({ street, town }, { propertyId }, whoIsAt), save: (change) => updateProperty(propertyId, change) }
}

/** The same box, empty, for a property being added to a customer (`properties.create`). `town` is where the list starts. */
export function newAddressOf(customerId: string, town: Town, actions: Partial<Pick<VisitActions, "addProperty" | "whoIsAt">>): AddressEdit | undefined {
  const { addProperty, whoIsAt } = actions
  if (!addProperty || !whoIsAt) return undefined
  return { ...siteAddress({ town }, { customerId }, whoIsAt), save: (at) => addProperty(customerId, at, {}) }
}
