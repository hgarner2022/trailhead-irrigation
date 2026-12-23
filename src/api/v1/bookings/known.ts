import "server-only"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { knownLookupAllowed } from "../../core/public-rate"
import { loadBrakeLimits } from "@/lib/settings/server/booking-limits"
import { assertBookingOpen } from "@/lib/booking/server/flag"
import { addressKey, sameEmail } from "@/lib/booking/known-address"
import { customerHasCard } from "@/lib/customer/card"
import { cleanText } from "@/lib/format/contact"
import { serviceability } from "@/lib/places"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import { BookingProperty } from "./schemas"
import { propertyOnFile } from "./booker"

// The booking form's repeat customer, recognised by the ADDRESS alone (Hannah, Nov 23 2026; src/lib/booking/known-address.ts) without telling a stranger who lives there
// (docs/plans/2026-11-26-known-customer-research.md). Two answers, each the least the form needs:
//   bookings.knownAddress: an address alone answers whether it is on file and the yard's non-sensitive facts the form prefills (zones, controller, someone must be home). Never a
//     name, email, phone, card, gate code, access note or id. "On file" itself is said (the research's option A, the chip "We have worked at this address before.").
//   bookings.knownEmail: the address AND the typed email answer the first and last name and whether a card is on file, only when the email is the one on file for that address's
//     customer. Any other email, and an unknown address, answer `{ match: false }` and nothing else, after the same reads. The card's brand and last four are NOT given before a sign-in
//     or a code (the research reserves the saved card for its option C, a one-time code).
// Both are the anonymous `checkout` principal's (refused while APP_BOOKING_FORM is off), not public tools, and capped by the hour per client address (and the email check per address).

/** The words a capped lookup answers with: the anonymous brake's own sentence. */
const SLOW_DOWN = "Too many requests. Wait a minute and try again."

const knownAddressInput = z.object({ property: BookingProperty.pick({ address: true, zip: true }) })
const knownEmailInput = knownAddressInput.extend({ email: z.string().trim().min(3).max(200) })

export const knownAddressOutput = z.object({
  onFile: z.boolean(),
  zones: z.number().int().optional().describe("The yard's zone count, when the address is on file and the count is known."),
  controller: z.string().optional().describe("The controller, when the address is on file and it is known."),
  mustBeHome: z.boolean().optional().describe("Someone must be home for a visit, when the address is on file."),
})
export const knownEmailOutput = z.object({
  match: z.boolean(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  hasCard: z.boolean().optional().describe("A card is on file for this customer. Its brand and last four are never answered here."),
})

/** The property held for this street and ZIP, or none; the ZIP names the town as the booking does (booker.ts), so the answer and the booking always agree. */
async function findProperty(ctx: Ctx, input: z.infer<typeof knownAddressInput>) {
  const line1 = cleanText(input.property.address)
  const where = serviceability({ town: "", state: "CO", zip: input.property.zip }, await loadServiceArea(ctx.db, ctx.organizationId))
  if (!where.ok || !addressKey({ line1, zip: input.property.zip })) return undefined
  return propertyOnFile(ctx, line1, where.town)
}

/** Refuses a lookup over the hour's cap (the anonymous caller only; staff and keys are never held to it). */
async function assertRoom(ctx: Ctx, kind: "address" | "email", input: z.infer<typeof knownAddressInput>): Promise<void> {
  if (ctx.principal.kind !== "public") return
  const key = addressKey({ line1: cleanText(input.property.address), zip: input.property.zip }) ?? input.property.zip
  if (!knownLookupAllowed(kind, ctx.clientIp, key, ctx.now, await loadBrakeLimits(() => ctx.db, ctx.organizationId))) throw new ApiError("rate_limited", SLOW_DOWN, [{ path: "reason", message: "slow-down" }])
}

export const bookingsKnownAddress = defineHandler({
  name: "bookings.knownAddress",
  tech: "deny",
  method: "POST",
  path: "/bookings/known-address",
  scope: "read",
  checkout: true,
  summary: "The booking form's address step: whether Trailhead has worked at this street and ZIP before, and the yard's zone count, controller and whether someone must be home, so the form can prefill them. It never answers who lives there: no name, email, phone, card, gate code, access note or id. Sent in the body so the address is never in a URL.",
  input: knownAddressInput,
  output: knownAddressOutput,
  async run(ctx, input) {
    assertBookingOpen(ctx)
    await assertRoom(ctx, "address", input)
    const p = await findProperty(ctx, input)
    if (!p) return { onFile: false }
    return { onFile: true, ...(p.zones ? { zones: p.zones } : {}), ...(p.controller ? { controller: p.controller } : {}), mustBeHome: p.mustBeHome }
  },
})

export const bookingsKnownEmail = defineHandler({
  name: "bookings.knownEmail",
  tech: "deny",
  method: "POST",
  path: "/bookings/known-email",
  scope: "read",
  checkout: true,
  summary: "The booking form's contact step: when the email typed is the one on file for the customer of this street and ZIP, the first and last name (to fill in) and whether a card is on file. Any other email, and an address not on file, answer `{ match: false }` and nothing else.",
  input: knownEmailInput,
  output: knownEmailOutput,
  async run(ctx, input) {
    assertBookingOpen(ctx)
    await assertRoom(ctx, "email", input)
    const p = await findProperty(ctx, input)
    // the customer is read whether or not the address is on file, so an unknown address and a wrong email take the same reads
    const [c] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.organizationId, ctx.organizationId), eq(s.customer.id, p?.customerId ?? "")))
    if (!p || !c || !sameEmail(input.email, c.email ?? "")) return { match: false }
    return { match: true, firstName: c.firstName, ...(c.lastName ? { lastName: c.lastName } : {}), hasCard: customerHasCard(c) }
  },
})
