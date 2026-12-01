import { andrea } from "@/app/(account)/account/_screens/account-fixtures"
import type { BookingFormProps } from "@/app/(booking)/booking/_screens/booking-form-types"
import { signedInFrom } from "@/lib/booking/signed-in"

// The booking form for the signed-in customer (Hannah, Dec 1 2026): Andrea, with her address, zones, access, contact and card on file, picks a service and a time and confirms. "Signed in, no card" is the same
// customer with no card on file, so the Card step stays. A tap on a service card on Home opens the form with that service already chosen. The first-time customer's full path is the other situation, "First time".
export const SIGNED_SITS: ReadonlySet<string> = new Set(["signed", "nocard"])

export function signedProps(sit: string, service: string | null): Partial<BookingFormProps> {
  const signedIn = signedInFrom(sit === "nocard" ? { ...andrea, card: null } : andrea)
  return { signedIn, initial: service ? { service } : {} }
}
