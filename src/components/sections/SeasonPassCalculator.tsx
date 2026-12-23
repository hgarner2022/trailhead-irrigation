"use client"

import { PASS_BENEFITS } from "@/lib/season-pass-benefits"
import { useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { CheckList } from "@/components/sections/CheckList"
import { cn } from "@/lib/utils"
import { withZones } from "@/lib/booking-links"
import {
  type SeasonPassVisit,
  MAX_ZONES,
  MIN_ZONES,
  SEASON_PASS_VISITS,
  addOnOf,
  passVisits,
  seasonPassPrice,
  visitPrice,
} from "@/lib/season-pass"

// The Season Pass card with a zone selector and the July add-on box. Price is
// the per-zone price of the chosen visits added up, at the rates the page loaded
// from the service rows (`loadPassVisits`; the defaults in src/lib/season-pass.ts
// when it passes none).

const ZONE_OPTIONS = Array.from({ length: MAX_ZONES - MIN_ZONES + 1 }, (_, i) => MIN_ZONES + i)

export function SeasonPassCalculator({
  className,
  ctaHref = "/contact",
  ctaLabel = "Reserve my season",
  carryZones = false,
  visits = SEASON_PASS_VISITS,
}: {
  className?: string
  ctaHref?: string
  ctaLabel?: string
  /** add the chosen zone count to the link (`?zones=8`, `&zones=8` after a service), for the checkout or the booking form, which open on it */
  carryZones?: boolean
  /** the pass's visits priced from the service rows; the defaults when left out */
  visits?: readonly SeasonPassVisit[]
}) {
  const [zones, setZones] = useState(MIN_ZONES)
  const [inspection, setInspection] = useState(false)
  const total = seasonPassPrice(zones, inspection, visits)
  const addOn = addOnOf(visits)

  return (
    <Card className={cn("relative border-2 border-primary rounded-lg flex flex-col shadow-lg", className)}>
      <CardHeader className="pb-3">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">Two visits, one schedule</p>
        <CardTitle className="font-display text-3xl font-semibold text-navy">Season Pass</CardTitle>
        <p className="mt-3 flex items-baseline gap-2">
          <span className="font-display text-5xl font-bold text-navy tabular-nums">${total}</span>
          <span className="text-sm text-muted-foreground">per season</span>
        </p>
        <label className="mt-4 flex items-center gap-3 text-sm font-medium text-foreground">
          How many zones?
          <select
            id="season-pass-zones"
            value={zones}
            onChange={(e) => setZones(Number(e.target.value))}
            className="h-10 rounded-lg border border-border bg-background px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {ZONE_OPTIONS.map((z) => (
              <option key={z} value={z}>
                {z === MIN_ZONES ? `Up to ${z}` : z}
              </option>
            ))}
          </select>
        </label>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 flex-1">
        <div className="flex flex-col gap-2">
          <CheckList
            size="sm"
            items={[
              ...passVisits(inspection, visits).map((v) => (
                <span key={v.key}>
                  <span className="font-medium text-foreground">{v.name}</span>
                  <span className="text-muted-foreground tabular-nums"> &middot; ${visitPrice(v, zones)}</span>
                </span>
              )),
              <span key="blowout" className="text-foreground">Your blowout is scheduled before the freeze rush</span>,
            ]}
          />
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={inspection}
              onChange={(e) => setInspection(e.target.checked)}
              className="h-4 w-4 shrink-0 mt-0.5 rounded-lg border border-border accent-primary"
            />
            <span>
              <span className="font-medium text-foreground">Add the {addOn.name.toLowerCase()}</span>
              <span className="text-muted-foreground tabular-nums"> &middot; ${visitPrice(addOn, zones)}{` in ${addOn.when}`}</span>
            </span>
          </label>
          <CheckList
            size="sm"
            items={PASS_BENEFITS.map((line) => (
              <span key={line} className="text-foreground">{line}</span>
            ))}
          />
        </div>
        <Link href={carryZones ? withZones(ctaHref, zones) : ctaHref} className={cn(buttonVariants({ size: "lg" }), "mt-auto w-full")}>
          {ctaLabel}
        </Link>
      </CardContent>
    </Card>
  )
}
