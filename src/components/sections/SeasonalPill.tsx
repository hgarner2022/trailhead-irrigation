"use client"

import Link from "next/link"
import { useCallback, useSyncExternalStore } from "react"
import { cn } from "@/lib/utils"
import { getSeasonalPromo } from "@/lib/nav"
import type { SeasonTiming } from "@/lib/settings/season-windows"

const noopSubscribe = () => () => {}

// Resolved on the client so a page built in one month never shows a stale
// promo. The server snapshot is empty, which is the sanctioned way to let
// server and client render differently without a hydration mismatch.
// The spring chip books a turn-on: `turnOnHref` is the one booking helper's link (src/lib/booking-links.ts), handed in by a server parent; the
// Jobber page when none is given. `season` is the saved season dates, handed in only when they are not the seed's (`seasonProp`).
export function SeasonalPill({ className, onDark, turnOnHref, season }: { className?: string; onDark?: boolean; turnOnHref?: string; season?: SeasonTiming }) {
  const promoKey = useCallback(() => {
    const p = getSeasonalPromo(new Date(), turnOnHref, season)
    return `${p.href}|${p.label}`
  }, [turnOnHref, season])
  const key = useSyncExternalStore(noopSubscribe, promoKey, () => "")
  if (!key) return null
  const [href, label] = key.split("|")
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap",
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
}
