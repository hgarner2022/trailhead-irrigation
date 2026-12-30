"use client"

import { Button } from "@/components/ui/button"
import { Tick } from "@/components/blocks/Tick"

// The Season Pass offer on the Details step of a single spring turn-on or fall blowout: one quiet row under the price (Hannah, Dec 30 2026: the card with its own button was confusing as to what it adds;
// she chose the row over side-by-side boxes, docs/plans/2026-12-30-booking-pass-offer-design.md). It names what is added and what it costs, says it is optional, and says the visit being booked keeps its
// price. When the pass holds no other visit today (a blowout in the fall), it names no price. No urgency, no numbers that are not the catalogue's. Controlled, pure props.

export const PASS_ROW_TITLE = "Make it a Season Pass"
export const PASS_ROW_ADDED = "Season Pass added"
export const PASS_ROW_ADDED_LINE = "We schedule both every year. You pay after each visit."

export interface PassOfferRowProps {
  on: boolean
  onChange: (on: boolean) => void
  /** the visit the customer came to book; no price when the pass does not hold it today */
  single: { name: string; price?: string }
  /** every visit the pass holds today */
  visits: readonly { name: string; price: string }[]
}

export function PassOfferRow({ on, onChange, single, visits }: PassOfferRowProps) {
  const added = single.price ? visits.filter((v) => !v.name.startsWith(single.name)) : []
  const title = added.length ? `Add your ${added.map((v) => v.name.toLowerCase()).join(" and ")}, ${added.map((v) => v.price).join(" and ")}` : PASS_ROW_TITLE
  const line = added.length
    ? `Optional. Your ${single.name.toLowerCase()} stays ${single.price}. A Season Pass books both every year, and you pay after each visit.`
    : "Optional. A Season Pass books your turn-on and blowout every year, and you pay after each visit."
  return (
    <div data-slot="pass-offer-row" data-on={on || undefined} className="flex flex-col gap-3 rounded-lg border border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="flex items-center gap-2 type-item font-semibold text-navy">
          {on && <Tick draw className="size-5 text-current" />}
          {on ? PASS_ROW_ADDED : title}
        </p>
        <p className="mt-1 type-meta text-muted-foreground">{on ? PASS_ROW_ADDED_LINE : line}</p>
      </div>
      <Button type="button" variant="outline" size="lg" onClick={() => onChange(!on)} className="w-full shrink-0 type-ui-body sm:w-auto">
        {on ? "Remove" : "Add"}
      </Button>
    </div>
  )
}
