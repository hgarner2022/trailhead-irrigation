import "server-only"
import type { Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { bookingFormEnabled } from "@/lib/flags"

/** The words a refused booking call answers with; the screen turns any refusal it has no sentence for into its generic line. */
export const BOOKING_CLOSED = "Online booking is not open."

/** True when the anonymous caller may use the booking calls: only while `APP_BOOKING_FORM=on`. Staff and keys are never held to the flag. */
export const bookingOpenTo = (ctx: Pick<Ctx, "principal">): boolean => ctx.principal.kind !== "public" || bookingFormEnabled()

/** Refuses the anonymous caller while the booking form is off, before anything is read or written. */
export function assertBookingOpen(ctx: Pick<Ctx, "principal">): void {
  if (!bookingOpenTo(ctx)) throw new ApiError("not_found", BOOKING_CLOSED)
}
