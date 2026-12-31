"use client"

import Link from "next/link"
import { useCallback, useSyncExternalStore } from "react"
import { cn } from "@/lib/utils"
import { getSeasonalPromo, NOT_BOOKING_BLOWOUTS, GET_SEASON_PASS } from "@/lib/nav"
import { buttonVariants } from "@/components/ui/button"

const noopSubscribe = () => () => {}

// Resolved on the client so a page built in one month never shows a stale
// promo. The server snapshot is empty, which is the sanctioned way to let
// server and client render differently without a hydration mismatch.
// The spring chip books a turn-on: `turnOnHref` is the one booking helper's link (src/lib/booking-links.ts), handed in by a server parent; the
// Jobber page when none is given. `passHref` (only while the blowout is not bookable): the blowout chip says so, with the Season Pass button under it.
export function SeasonalPill({ className, onDark, turnOnHref, passHref }: { className?: string; onDark?: boolean; turnOnHref?: string; passHref?: string }) {
  const promoKey = useCallback(() => {
    const p = getSeasonalPromo(new Date(), turnOnHref, Boolean(passHref))
    return `${p.href}|${p.label}`
  }, [turnOnHref, passHref])
  const key = useSyncExternalStore(noopSubscribe, promoKey, () => "")
  if (!key) return null
  const [href, label] = key.split("|")
  const chip = (
    <Link
      href={href}
      className={cn(
        // the chip is 28 high; below md an invisible ::after gives it a 44 tap height without changing the chip
        "relative inline-flex items-center gap-2 rounded-full px-3 py-1.5 type-site-fine font-semibold transition-colors whitespace-nowrap max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-2",
        onDark
          ? "bg-white/15 text-white backdrop-blur-sm hover:bg-white/25"
          : "bg-stone text-foreground hover:bg-border/70",
        className
      )}
    >
      <span className="h-2 w-2 rounded-full bg-primary-light" aria-hidden="true" />
      {label}
    </Link>
  )
  if (!passHref || label !== NOT_BOOKING_BLOWOUTS) return chip
  return (
    <div className={cn("flex w-fit flex-col items-start gap-2", className)}>
      {chip}
      <Link href={passHref} className={buttonVariants({ size: "sm" })}>
        {GET_SEASON_PASS}
      </Link>
    </div>
  )
}
