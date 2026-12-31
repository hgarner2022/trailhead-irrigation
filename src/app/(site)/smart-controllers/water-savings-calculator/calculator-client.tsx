"use client"

import { Grid } from "@/components/ui/grid"
import { useState, useMemo } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"
import { SectionHeader } from "@/components/sections/SectionHeader"
import { Sparkles, Droplets, DollarSign, AlertTriangle, Layers } from "lucide-react"

// Calculator constants: all are general industry averages, not values
// pulled from Rachio's own published data.
//   * 0.62 gal/sq ft/week is the cool-season turf irrigation average used
//     by EPA WaterSense and most state Cooperative Extension programs for
//     semi-arid climates like the Front Range.
//   * 26 weeks is a typical Northern Colorado watering season (mid-April
//     through mid-October).
//   * 0.20 (20%) is the lower end of EPA WaterSense's published efficiency
//     range for smart/weather-based controllers. Used as a conservative
//     midpoint so the savings estimate stays defensible.
//   * 0.008 / gal is a rough mid-tier residential rate observed across
//     Front Range municipalities in 2026; actual rates vary widely.
const GALLONS_PER_SQFT_PER_WEEK = 0.62
const WATERING_WEEKS_PER_YEAR = 26
const SMART_CONTROLLER_REDUCTION = 0.2
const WATER_RATE_PER_GALLON = 0.008

const LAWN_PRESETS = [
  { label: "Small (≈1,500 sq ft)", value: 1500 },
  { label: "Medium (≈3,500 sq ft)", value: 3500 },
  { label: "Large (≈7,000 sq ft)", value: 7000 },
  { label: "X-Large (≈12,000 sq ft)", value: 12000 },
]

/** `rachio` is the installed price of each Rachio service row (Settings, Services), handed in by the page from `loadSiteFacts`. */
/** `bookHref` is the one booking helper's link (src/lib/booking-links.ts), handed in by the page; /book while APP_BOOKING_LINKS is off. */
export function CalculatorClient({ rachio, bookHref = bookLink(BOOK_LINKS_OFF) }: { rachio: { controller8Zone: number; controller16Zone: number }; bookHref?: string }) {
  const [sqft, setSqft] = useState<number>(3500)
  // what is in the box while it is being typed; held to the range only when the box is left, so "2000" can be typed
  const [typed, setTyped] = useState<string | null>(null)

  const result = useMemo(() => {
    const annualGallons = sqft * GALLONS_PER_SQFT_PER_WEEK * WATERING_WEEKS_PER_YEAR
    const gallonsSaved = Math.round(annualGallons * SMART_CONTROLLER_REDUCTION)
    const dollarsSaved = Math.round(gallonsSaved * WATER_RATE_PER_GALLON)
    const installCost = sqft <= 5000 ? rachio.controller8Zone : rachio.controller16Zone
    return {
      annualGallons: Math.round(annualGallons),
      gallonsSaved,
      dollarsSaved,
      installCost,
    }
  }, [sqft, rachio])

  return (
    <section className="bg-background section-padding-y">
      <div className="container-padding-x mx-auto max-w-4xl">
        <Card className="border-2 border-primary/20 overflow-hidden">
          <div className="bg-primary/5 border-b border-border px-6 md:px-10 py-4">
            <SectionHeader
              taglineAsEyebrow
              tagline="Water savings calculator"
              title="See how much your Rachio could save"
              align="left"
            />
          </div>

          <CardContent className="p-6 md:p-10">
            {/* Input */}
            <div className="mb-8">
              <label
                htmlFor="sqft-input"
                className="font-semibold text-foreground flex items-center gap-2 mb-2"
              >
                <Layers className="h-4 w-4 text-primary-dark" />
                Approximate lawn size (sq ft)
              </label>

              <div className="flex flex-wrap gap-2 mb-3">
                {LAWN_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => {
                      setSqft(p.value)
                      setTyped(null)
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-full type-site-small border transition-colors",
                      sqft === p.value
                        ? "border-primary-dark bg-primary-dark text-white"
                        : "border-border bg-background text-foreground hover:border-primary/50"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <input
                id="sqft-input"
                type="number"
                min={500}
                max={50000}
                step={250}
                value={typed ?? sqft}
                onChange={(e) => {
                  setTyped(e.target.value)
                  const n = Number(e.target.value)
                  if (n >= 500 && n <= 50000) setSqft(n)
                }}
                onBlur={() => {
                  if (typed !== null) setSqft(Math.max(500, Math.min(50000, Number(typed) || 500)))
                  setTyped(null)
                }}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 type-site-body text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <p className="type-site-fine text-muted-foreground mt-2">
                Not sure? A typical Erie or Longmont single-family lot has about 3,000 to 6,000 sq ft of irrigated turf, and most Boulder County HOA homes have 2,500 to 5,000 sq ft.
              </p>
            </div>

            {/* Result */}
            <div className="rounded-lg bg-gradient-to-br from-cream to-stone p-6 md:p-8 border border-border">
              <div className="flex items-center gap-3 mb-6">
                <div className="rounded-full bg-primary/10 p-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                </div>
                <p className="type-site-fine font-semibold uppercase tracking-widest text-primary-dark">
                  Your estimated savings with a Rachio 3
                </p>
              </div>

              <Grid cols={{ base: 1, md: 2 }} gap="lg" align="stretch">
                <div className="rounded-lg bg-background p-5 border border-border">
                  <div className="flex items-center gap-2 text-muted-foreground type-site-small mb-2">
                    <Droplets className="h-4 w-4 text-primary-dark" />
                    Gallons saved per year
                  </div>
                  <p className="type-site-figure text-foreground">
                    {result.gallonsSaved.toLocaleString()}
                  </p>
                  <p className="type-site-fine text-muted-foreground mt-1">
                    Out of about {result.annualGallons.toLocaleString()} gal of outdoor use a year
                  </p>
                </div>

                <div className="rounded-lg bg-background p-5 border border-border">
                  <div className="flex items-center gap-2 text-muted-foreground type-site-small mb-2">
                    <DollarSign className="h-4 w-4 text-primary-dark" />
                    Dollars saved per year
                  </div>
                  <p className="type-site-figure text-foreground">
                    ${result.dollarsSaved}
                  </p>
                  <p className="type-site-fine text-muted-foreground mt-1">
                    At a mid-tier Front Range rate of about $0.008/gal
                  </p>
                </div>
              </Grid>

              <div className="mt-6 rounded-lg bg-primary/5 border border-primary/20 p-5">
                <p className="type-site-small font-semibold uppercase tracking-wider text-primary-dark mb-1">
                  Installed price
                </p>
                <p className="text-foreground leading-relaxed">
                  A Rachio 3 with professional installation is{" "}
                  <strong>${result.installCost}</strong> installed.
                  In cities with a utility rebate, the rebate brings that down.
                </p>
              </div>
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-3 mt-6">
              <Link
                href={bookHref}
                className={cn(buttonVariants({ size: "lg" }), "flex-1")}
              >
                Book Online
              </Link>
              <Link
                href="/smart-controllers"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "flex-1"
                )}
              >
                See pricing and rebate info
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* DISCLAIMER */}
        <div className="mt-6 rounded-lg border border-border bg-cream p-5 flex gap-3 type-site-small text-foreground leading-relaxed">
          <AlertTriangle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div>
            <strong>Estimate only, not a guarantee.</strong> The calculation uses general industry averages: EPA WaterSense outdoor water-use figures for cool-season turf, a 20 percent reduction near the low end of WaterSense&apos;s published smart-controller range, and a mid-tier Front Range water rate. None of these numbers come from Rachio&apos;s own published data. Actual savings depend on your lawn size, soil, slope, sun, current watering schedule and your utility&apos;s pricing tiers.
          </div>
        </div>
      </div>
    </section>
  )
}
