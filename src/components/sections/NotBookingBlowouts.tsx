import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { NOT_BOOKING_BLOWOUTS, GET_SEASON_PASS } from "@/lib/nav"
import { cn } from "@/lib/utils"

/**
 * What stands where a blowout booking button was while the blowout is not bookable online: the line, and the Season Pass button under it.
 * `passHref` is `closedPassHref` (src/lib/site/book-links.ts). Colour and place come from the caller.
 */
export function NotBookingBlowouts({ passHref, size = "lg", className, lineClassName, buttonClassName }: { passHref: string; size?: "sm" | "lg"; className?: string; lineClassName?: string; buttonClassName?: string }) {
  return (
    <div data-slot="not-booking-blowouts" className={cn("flex flex-col items-center gap-2", className)}>
      <p className={cn("type-site-small font-semibold text-center", lineClassName)}>{NOT_BOOKING_BLOWOUTS}</p>
      <Link href={passHref} className={buttonVariants({ size, className: buttonClassName })}>
        {GET_SEASON_PASS}
      </Link>
    </div>
  )
}
