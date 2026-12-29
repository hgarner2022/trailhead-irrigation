import "server-only"
import type { Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { bookingFormEnabled, checkoutEnabled } from "@/lib/flags"

/** The words a refused booking call answers with; the screen turns any refusal it has no sentence for into its generic line. */
export const BOOKING_CLOSED = "Online booking is not open."

/** True when the anonymous caller may use the booking calls: only while `APP_BOOKING_FORM=on`. Staff and keys are never held to the flag. */
export const bookingOpenTo = (ctx: Pick<Ctx, "principal">): boolean => ctx.principal.kind !== "public" || bookingFormEnabled()

/** Refuses the anonymous caller while the booking form is off, before anything is read or written. */
export function assertBookingOpen(ctx: Pick<Ctx, "principal">): void {
  if (!bookingOpenTo(ctx)) throw new ApiError("not_found", BOOKING_CLOSED)
}

/** What a held time is for: the booking form's, or the Season Pass checkout's. Each is opened by its own flag, so one never opens the other. */
export type HoldPurpose = "booking" | "season-pass"

/** The words a refused Season Pass hold answers with. Never shown: the checkout holds on a best-effort basis and says nothing when a hold is refused. */
export const CHECKOUT_CLOSED = "The Season Pass checkout is not open."

/**
 * Refuses the anonymous caller's hold unless the flag of its own purpose is on: `APP_BOOKING_FORM` for a booking hold, `SEASON_PASS_CHECKOUT` for a Season Pass hold.
 * Staff and keys are never held to a flag. The purpose is sent by the caller, so a Season Pass hold is also limited to the pass's three visit kinds by the handler.
 */
export function assertHoldOpen(ctx: Pick<Ctx, "principal">, purpose: HoldPurpose): void {
  if (purpose === "booking") return assertBookingOpen(ctx)
  assertCheckoutOpen(ctx)
}

/**
 * Refuses the anonymous caller while the Season Pass checkout is off (`SEASON_PASS_CHECKOUT`), before anything is read or written: its page is not-found then, so its calls
 * (`passes.create`, `passes.activate`) are closed too. Staff, keys, signed-in customers and the Stripe webhook (which activates as the organization) are never held to the flag,
 * and the booking form's Season Pass (`bookings.createPass`) does not come this way.
 */
export function assertCheckoutOpen(ctx: Pick<Ctx, "principal">): void {
  if (ctx.principal.kind === "public" && !checkoutEnabled()) throw new ApiError("not_found", CHECKOUT_CLOSED)
}
