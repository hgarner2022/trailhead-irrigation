import { addressKey, fixtureKnown, normalizeStreet, type KnownProperty } from "@/lib/booking/known-address"
import type { PlaceSuggestion } from "@/lib/places"
import type { Booked } from "@/app/(booking)/booking/_screens/BookingForm"

// The address just booked is a property we hold when the customer books again (Hannah, Dec 1 2026): the form finds it by its street, as it finds any known address.
export const knownAfter = (b: Booked | null) => (p: Pick<PlaceSuggestion, "line1" | "zip">): KnownProperty | null => {
  if (b && normalizeStreet(p.line1) === normalizeStreet(b.street)) return { key: addressKey(p) ?? "", zones: 8, controller: null, mustBeHome: false, contact: { firstName: b.firstName, lastName: "" }, email: b.email, card: b.card === "No card" ? null : b.card }
  return fixtureKnown(p)
}

