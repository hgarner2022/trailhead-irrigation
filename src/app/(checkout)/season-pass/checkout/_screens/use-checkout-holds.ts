import { useEffect, useRef } from "react"
import type { CheckoutState } from "./checkout-state"
import type { HoldDays } from "./checkout-submit"
import { holdRenewMs } from "@/lib/settings/booking-limits"
import { DEFAULT_BOOKING_LIMITS } from "@/lib/settings/defaults"

/** One name for this checkout's holds, made once in the browser; a repeat call with it renews the times it names and lets go of the rest. */
const holdKey = () => `pass-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`.slice(0, 64)

/**
 * Holds the times the customer has tapped, one hold per visit time, while the days (and contact) step is open: a tap holds the times at once and keeps
 * renewing them inside the minutes a hold lasts (`holdMinutes`, the saved setting the page hands in; `holdRenewMs`), so nobody else is offered a time that is on this screen. Best effort: a refusal is not shown (the pass refuses a time that is gone when they
 * continue, and the screen sends them back to pick again). Once the pending pass exists its own visits hold the times, so the card step needs no renewal. Without `onHold` (stories) nothing is held.
 */
export function useCheckoutHolds(state: CheckoutState, active: boolean, season: number, onHold?: HoldDays, holdMinutes: number = DEFAULT_BOOKING_LIMITS.holdMinutes) {
  const key = useRef<string | null>(null)
  const { town, zones, days } = state
  const picks = days.filter((d) => d.picked).map(({ kind, day, personId, start }) => ({ kind, day, personId, start }))
  const signature = JSON.stringify(picks)
  useEffect(() => {
    if (!active || !onHold || !town || picks.length === 0) return
    key.current ??= holdKey()
    const query = { key: key.current, town, zones, season, days: picks }
    const hold = () => void Promise.resolve(onHold(query)).catch(() => {})
    hold()
    const timer = setInterval(hold, holdRenewMs(holdMinutes))
    return () => clearInterval(timer)
    // `signature` stands for `picks`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, onHold, town, zones, season, signature, holdMinutes])
}
