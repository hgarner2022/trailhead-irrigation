"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js"
import { loadStripe } from "@stripe/stripe-js/pure"
import { CardLoading } from "@/app/(booking)/booking/_screens/card-loading"

// Stripe's embedded card form, in setup mode: it saves a card and charges nothing. Mounted only on the card step, and only
// once the terms are accepted, so the script loads when the customer is about to use it. `/pure` loads Stripe.js on the
// first `loadStripe` call, not on import, and stories never reach that call (no key is passed), so Storybook stays offline.
// `onComplete` is read through a ref: the provider warns when its options change.
//
// Stripe's frame is on the page, tall and blank, for a couple of seconds before its form is drawn (measured on the live
// form, Dec 27 2026: the frame arrives 620 high and empty, and Stripe sets its real height when the form is in). Stripe gives
// no "ready" event for this form, so that first change of height is the sign: until it, the grey loading shapes lie over the
// frame. `DRAWN_BY_MS` takes them away regardless, so a frame that never changes height can never stay covered.

/** The longest the loading shapes may cover Stripe's frame. */
export const DRAWN_BY_MS = 4000

/** True once Stripe's frame under `box` has drawn its form: its height changed from the one it arrived with, or the time is up. */
export function useFrameDrawn(box: React.RefObject<HTMLElement | null>, waitMs = DRAWN_BY_MS): boolean {
  // a browser that cannot watch sizes never covers the frame
  const [drawn, setDrawn] = useState(() => typeof ResizeObserver === "undefined")
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === "undefined") return
    let first: number | null = null
    const done = () => setDrawn(true)
    const sizes = new ResizeObserver((entries) => {
      const height = Math.round(entries[0]?.contentRect.height ?? 0)
      if (height === 0) return
      if (first === null) first = height
      else if (height !== first) done()
    })
    let watched: Element | null = null
    const watch = () => {
      const frame = el.querySelector("iframe")
      if (!frame || frame === watched) return
      watched = frame
      sizes.observe(frame)
    }
    const frames = new MutationObserver(watch)
    frames.observe(el, { childList: true, subtree: true })
    watch()
    const timer = setTimeout(done, waitMs)
    return () => {
      sizes.disconnect()
      frames.disconnect()
      clearTimeout(timer)
    }
  }, [box, waitMs])
  return drawn
}

export function StripeCard({ publishableKey, clientSecret, onComplete }: { publishableKey: string; clientSecret: string; onComplete: () => void }) {
  const stripe = useMemo(() => loadStripe(publishableKey), [publishableKey])
  const latest = useRef(onComplete)
  useEffect(() => {
    latest.current = onComplete
  })
  const options = useMemo(() => ({ clientSecret, onComplete: () => latest.current() }), [clientSecret])
  const box = useRef<HTMLDivElement>(null)
  const drawn = useFrameDrawn(box)
  return (
    <div ref={box} data-slot="stripe-card" data-drawn={drawn || undefined} className="relative overflow-hidden rounded-lg bg-background p-2 shadow-sm">
      <EmbeddedCheckoutProvider stripe={stripe} options={options}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
      {drawn ? null : <CardLoading className="pointer-events-none absolute inset-0 rounded-none shadow-none" />}
    </div>
  )
}
