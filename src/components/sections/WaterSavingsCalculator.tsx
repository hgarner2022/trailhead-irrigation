"use client"

import { Grid } from "@/components/ui/grid"
import { useState, useMemo } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"
import Link from "next/link"
import { SectionHeader } from "@/components/sections/SectionHeader"
import {
  ChevronDown,
  Droplets,
  Cpu,
  TrendingDown,
  Calculator,
} from "lucide-react"

/* ─── Water rate tiers (per 1,000 gallons) ─── */
const WATER_RATES: Record<string, { upTo: number; rate: number }[]> = {
  erie: [
    { upTo: 5000, rate: 6.48 },
    { upTo: 15000, rate: 8.1 },
    { upTo: 25000, rate: 12.12 },
    { upTo: Infinity, rate: 18.14 },
  ],
  longmont: [{ upTo: Infinity, rate: 7.82 }],
  lafayette: [
    { upTo: 7000, rate: 6.55 },
    { upTo: 15000, rate: 9.83 },
    { upTo: 25000, rate: 14.74 },
    { upTo: 33000, rate: 18.36 },
    { upTo: Infinity, rate: 22.99 },
  ],
  louisville: [{ upTo: Infinity, rate: 12.0 }],
}

const CITY_OPTIONS = [
  { value: "erie", label: "Erie" },
  { value: "longmont", label: "Longmont" },
  { value: "louisville", label: "Louisville" },
  { value: "lafayette", label: "Lafayette" },
]

const ZONE_OPTIONS = Array.from({ length: 14 }, (_, i) => i + 3)

const BASE_GALLONS_PER_ZONE_PER_MONTH = 2000
const IRRIGATION_MONTHS = 5
const SMART_CONTROLLER_SAVINGS = 0.27
const MPR_NOZZLE_SAVINGS = 0.35
const MPR_COST_PER_ZONE = 100

/**
 * Calculate the cost of water based on tiered rates.
 * Irrigation water pushes into higher tiers, so we calculate from the top down.
 */
function calculateWaterCost(
  gallons: number,
  city: string
): number {
  const tiers = WATER_RATES[city]
  if (!tiers) return 0

  let remaining = gallons
  let cost = 0

  for (const tier of tiers) {
    if (remaining <= 0) break
    const prevUpTo = tiers.indexOf(tier) > 0 ? tiers[tiers.indexOf(tier) - 1].upTo : 0
    const tierCapacity = tier.upTo === Infinity ? remaining : tier.upTo - prevUpTo
    const gallonsInTier = Math.min(remaining, tierCapacity)
    cost += (gallonsInTier / 1000) * tier.rate
    remaining -= gallonsInTier
  }

  return cost
}

/** `rachio` is the installed price of each Rachio service row (Settings, Services; `Prices.rachio`), handed in by the page from `loadSiteFacts`. */
/** `bookHref` is the one booking helper's link (src/lib/booking-links.ts), handed in by the page; /book while APP_BOOKING_LINKS is off. */
export function WaterSavingsCalculator({ rachio, bookHref = bookLink(BOOK_LINKS_OFF) }: { rachio: { controller8Zone: number; controller16Zone: number }; bookHref?: string }) {
  const [city, setCity] = useState("erie")
  const [zones, setZones] = useState(8)
  const [hasSmartController, setHasSmartController] = useState(false)
  const [hasMprNozzles, setHasMprNozzles] = useState(false)

  const results = useMemo(() => {
    const totalBaseline =
      BASE_GALLONS_PER_ZONE_PER_MONTH * zones * IRRIGATION_MONTHS

    let controllerSavingsGal = 0
    let controllerCost = 0
    let mprSavingsGal = 0
    let mprCost = 0

    // Smart controller savings: percentage of total
    if (!hasSmartController) {
      controllerSavingsGal = Math.round(totalBaseline * SMART_CONTROLLER_SAVINGS)
      controllerCost = zones <= 8 ? rachio.controller8Zone : rachio.controller16Zone
    }

    // MPR nozzle savings: percentage of remaining water per zone
    if (!hasMprNozzles) {
      const remainingAfterController = totalBaseline - controllerSavingsGal
      mprSavingsGal = Math.round(remainingAfterController * MPR_NOZZLE_SAVINGS)
      mprCost = zones * MPR_COST_PER_ZONE
    }

    const totalSavingsGal = controllerSavingsGal + mprSavingsGal
    const totalUpgradeCost = controllerCost + mprCost

    // Calculate cost savings using tiered rates
    // The savings come from the top tiers since irrigation pushes into high usage
    const costAtBaseline = calculateWaterCost(totalBaseline, city)
    const costAfterUpgrades = calculateWaterCost(
      totalBaseline - totalSavingsGal,
      city
    )
    const totalCostSavings = costAtBaseline - costAfterUpgrades

    // Controller cost savings
    const costWithoutController = calculateWaterCost(totalBaseline, city)
    const costWithController = calculateWaterCost(
      totalBaseline - controllerSavingsGal,
      city
    )
    const controllerCostSavings = costWithoutController - costWithController

    // MPR cost savings
    const mprCostSavings = totalCostSavings - controllerCostSavings

    const paybackMonths =
      totalCostSavings > 0
        ? Math.round((totalUpgradeCost / totalCostSavings) * 12)
        : 0

    return {
      totalSavingsGal,
      totalCostSavings,
      totalUpgradeCost,
      paybackMonths,
      controllerSavingsGal,
      controllerCostSavings,
      controllerCost,
      mprSavingsGal,
      mprCostSavings,
      mprCost,
      needsUpgrades: !hasSmartController || !hasMprNozzles,
    }
  }, [city, zones, hasSmartController, hasMprNozzles, rachio])

  return (
    <section className="relative bg-navy section-padding-y overflow-hidden">
      {/* Dot pattern */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative container-padding-x mx-auto max-w-7xl">
        <SectionHeader
          tagline="Savings calculator"
          taglineAsEyebrow
          title="Estimate your water savings"
          description="See how much water and money you could save, based on your city's tiered water rates and your system size."
          tone="dark"
          className="mb-10"
        />

        <Grid cols={{ base: 1, lg: 2 }} gap="xl" align="stretch" className="max-w-5xl mx-auto">
          {/* ─── Inputs ─── */}
          <div className="flex flex-col gap-5">
            <SelectField
              label="City"
              value={city}
              onChange={setCity}
              options={CITY_OPTIONS.map((c) => ({
                value: c.value,
                label: c.label,
              }))}
            />
            <SelectField
              label="Number of zones"
              value={String(zones)}
              onChange={(v) => setZones(Number(v))}
              options={ZONE_OPTIONS.map((z) => ({
                value: String(z),
                label: `${z} zones`,
              }))}
            />
            <SelectField
              label="Current controller"
              value={hasSmartController ? "smart" : "traditional"}
              onChange={(v) => setHasSmartController(v === "smart")}
              options={[
                { value: "traditional", label: "Traditional timer" },
                { value: "smart", label: "I already have a smart controller" },
              ]}
            />
            <SelectField
              label="Current nozzle type"
              value={hasMprNozzles ? "mpr" : "standard"}
              onChange={(v) => setHasMprNozzles(v === "mpr")}
              options={[
                { value: "standard", label: "Standard spray nozzles" },
                { value: "mpr", label: "I already have MPR nozzles" },
              ]}
            />
          </div>

          {/* ─── Results ─── */}
          <Card className="rounded-lg border-0 shadow-lg">
            <CardContent className="p-6 md:p-8 flex flex-col gap-5">
              {results.needsUpgrades ? (
                <>
                  <h3 className="type-site-large font-semibold text-foreground">
                    Your estimated savings*
                  </h3>

                  <Grid cols={{ base: 2 }} gap="md" align="stretch">
                    <ResultStat
                      label="Annual water savings"
                      value={`${results.totalSavingsGal.toLocaleString()} gal`}
                      icon={<Droplets className="w-4 h-4 text-primary" />}
                    />
                    <ResultStat
                      label="Annual cost savings"
                      value={`$${Math.round(results.totalCostSavings).toLocaleString()}`}
                      icon={<TrendingDown className="w-4 h-4 text-success" />}
                    />
                    <ResultStat
                      label="Upgrade cost"
                      value={`$${results.totalUpgradeCost.toLocaleString()}`}
                      icon={<Cpu className="w-4 h-4 text-primary" />}
                    />
                    <ResultStat
                      label="Payback period"
                      value={
                        results.paybackMonths > 0
                          ? `~${results.paybackMonths} months`
                          : "n/a"
                      }
                      icon={<Calculator className="w-4 h-4 text-muted-ink" />}
                    />
                  </Grid>

                  {/* Per-upgrade breakdown */}
                  <div className="border-t border-border pt-4 flex flex-col gap-3">
                    <p className="type-site-small font-semibold text-foreground">
                      Upgrade breakdown
                    </p>
                    {!hasSmartController && (
                      <BreakdownRow
                        label="Rachio 3 smart controller"
                        gallons={results.controllerSavingsGal}
                        dollars={results.controllerCostSavings}
                        cost={results.controllerCost}
                      />
                    )}
                    {!hasMprNozzles && (
                      <BreakdownRow
                        label="MPR nozzle retrofit"
                        gallons={results.mprSavingsGal}
                        dollars={results.mprCostSavings}
                        cost={results.mprCost}
                      />
                    )}
                  </div>

                  <Link
                    href={bookHref}
                    className={cn(buttonVariants({ size: "lg" }), "mt-2 w-full")}
                  >
                    Book Online
                  </Link>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-8 gap-3">
                  <div className="flex items-center justify-center w-12 h-12 rounded-full bg-success/10">
                    <Droplets className="w-6 h-6 text-success" />
                  </div>
                  <h3 className="type-site-large font-semibold text-foreground">
                    Your system is already efficient
                  </h3>
                  <p className="type-site-small text-muted-foreground max-w-xs">
                    You already have a smart controller and MPR nozzles. A drip
                    zone conversion or a yard layout evaluation is the next place
                    to look for savings.
                  </p>
                  <Link
                    href={bookHref}
                    className={cn(buttonVariants(), "mt-2 max-md:h-11")}
                  >
                    Book Online
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Disclaimer */}
        <p className="text-center text-white/40 type-site-fine mt-6 max-w-2xl mx-auto">
          * These numbers are estimates based on typical usage and your city&apos;s
          published water rates. Actual savings depend on your property, soil
          type, sun exposure, and watering habits.{" "}
          <Link href="/contact" className="text-white/60 underline underline-offset-2 hover:text-white/80 transition-colors">
            Contact us
          </Link>{" "}
          for a personalized evaluation.
        </p>
      </div>
    </section>
  )
}

/* ─── Helper Components ─── */

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="type-site-small font-semibold text-white/80">{label}</label>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full appearance-none bg-white text-foreground font-semibold type-site-body md:type-site-small rounded-lg pl-4 pr-10 py-3 cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
      </div>
    </div>
  )
}

function ResultStat({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg bg-stone p-3">
      <div className="flex items-center gap-1.5">
        {icon}
        <span className="type-site-fine text-muted-foreground">{label}</span>
      </div>
      <span className="type-site-large font-bold text-foreground">{value}</span>
    </div>
  )
}

function BreakdownRow({
  label,
  gallons,
  dollars,
  cost,
}: {
  label: string
  gallons: number
  dollars: number
  cost: number
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-cream p-3">
      <span className="type-site-small font-semibold text-foreground">{label}</span>
      <div className="flex flex-wrap gap-x-4 gap-y-1 type-site-fine text-muted-foreground">
        <span>Saves {gallons.toLocaleString()} gal/yr</span>
        <span>Saves ${Math.round(dollars)}/yr</span>
        <span>Cost: ${cost.toLocaleString()}</span>
      </div>
    </div>
  )
}
