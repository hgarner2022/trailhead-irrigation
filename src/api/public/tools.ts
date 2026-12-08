import "server-only"
import type { AnyHandler } from "../core/handler"
import { bookingsCreate } from "../v1/bookings/handlers"
import { publicBookingStatus, publicCheckAddress, publicServices } from "../v1/public/handlers"
import { scheduleHold, scheduleSlots } from "../v1/schedule/handlers"

/**
 * The public endpoint's tools: what the booking form does, and nothing more. The first three are the form's own calls (`src/lib/booking/server/actions.ts` makes
 * exactly these `callApi` calls); the last three are read-only lookups of what the form shows on screen. The list is closed: a handler reaches the public endpoint only by being named here, and
 * `tools.test.ts` holds it to the form's calls and the three lookups.
 *
 * Left out on purpose: bookings.cardSession (Stripe's card form needs a browser, so an agent books with no card or hands the customer the form), passes.* (the Season Pass checkout is a
 * Stripe page), requests.create (a quoted service and a day that is not open already land as a request through bookings.create), and cancel or reschedule (the only handlers for them need the
 * customer's own sign-in or the signed link in their text, which a caller without either must never be given).
 */
export const PUBLIC_TOOLS: AnyHandler[] = [publicServices, publicCheckAddress, scheduleSlots, scheduleHold, bookingsCreate, publicBookingStatus] as AnyHandler[]

/** The lookups that are not the form's own calls; every other tool must be a call the booking form makes. */
export const PUBLIC_LOOKUPS: readonly string[] = [publicServices.name, publicCheckAddress.name, publicBookingStatus.name]

export const toolByName = (name: string): AnyHandler | undefined => PUBLIC_TOOLS.find((t) => t.name === name)
