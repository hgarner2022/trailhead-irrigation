"use client"

import { useState } from "react"
import { RevenueReport } from "./RevenueReport"
import { QuotesReport } from "./QuotesReport"
import { ReportsHome } from "./ReportsHome"
import { SeasonPassReport } from "./SeasonPassReport"
import { AgedReceivablesReport } from "./AgedReceivablesReport"
import { ProductsServicesReport } from "./ProductsServicesReport"
import { EfficiencyReport } from "./EfficiencyReport"
import { EFFICIENCY_TODAY, SAMPLE_BOOKINGS, SAMPLE_DAYS } from "./efficiency-fixtures"
import type { ReportId } from "./report-list"
import { QUOTE_SPECS, REQUEST_SPECS } from "./report-quotes-world"
import { passTotals } from "./report-models"
import { APP_START, TODAY, WORLD, WORLD_REVENUE, WORLD_WORK } from "./report-world"

// The Reports prototype over its one sample world: the home, and each report as its own page. `start` is the page a story opens on. With
// `walk` the home's rows and figures open their report in place and "‹ Reports" comes back, so the owner can click through all of it in one
// story; without it they are plain links to the addresses the real pages would have. Nothing is fetched or sent.

/** the sample season: the season rolls on November 1, so on Nov 12, 2026 it is 2027 */
export const SEASON = 2027

export function ReportsPrototype({ start = null, walk = false }: { start?: ReportId | null; walk?: boolean }) {
  const [page, setPage] = useState<ReportId | null>(start)
  const back = walk ? () => setPage(null) : undefined
  if (page === "revenue") return <RevenueReport revenue={WORLD_REVENUE} today={TODAY} onBack={back} />
  if (page === "aged-receivables") return <AgedReceivablesReport unpaid={WORLD.unpaid} today={TODAY} onBack={back} />
  if (page === "products-services") return <ProductsServicesReport visits={WORLD_WORK} today={TODAY} since={APP_START} onBack={back} />
  // its own sample season (fall 2027), so its own today
  if (page === "efficiency") return <EfficiencyReport days={SAMPLE_DAYS} bookings={SAMPLE_BOOKINGS} today={EFFICIENCY_TODAY} onBack={back} />
  if (page === "quotes") return <QuotesReport quotes={QUOTE_SPECS} requests={REQUEST_SPECS} today={TODAY} since={APP_START} onBack={back} />
  if (page === "season-pass") return <SeasonPassReport passes={WORLD.passes} season={SEASON} today={TODAY} onBack={back} />
  return <ReportsHome revenue={WORLD_REVENUE} unpaid={WORLD.unpaid} today={TODAY} passes={{ season: SEASON, now: passTotals(WORLD.passes, SEASON).passes, then: passTotals(WORLD.passes, SEASON - 1).passes }} onOpen={walk ? setPage : undefined} />
}
