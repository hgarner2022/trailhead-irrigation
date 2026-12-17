"use client"

import { useState } from "react"
import { MoneyInReport } from "./MoneyInReport"
import { QuotesReport } from "./QuotesReport"
import { ReportsHome } from "./ReportsHome"
import { SeasonPassReport } from "./SeasonPassReport"
import { WhoOwesUsReport } from "./WhoOwesUsReport"
import { WorkReport } from "./WorkReport"
import type { ReportId } from "./report-list"
import { QUOTE_SPECS, REQUEST_SPECS } from "./report-quotes-world"
import { JOBBER_MONTHS, TODAY, WORLD } from "./report-world"

// The Reports prototype over its one sample world: the home, and each report as its own page. `start` is the page a story opens on. With
// `walk` the home's rows and figures open their report in place and "‹ Reports" comes back, so the owner can click through all of it in one
// story; without it they are plain links to the addresses the real pages would have. Nothing is fetched or sent.

/** the sample season: the season rolls on November 1, so on Nov 12, 2026 it is 2027 */
export const SEASON = 2027

export function ReportsPrototype({ start = null, walk = false }: { start?: ReportId | null; walk?: boolean }) {
  const [page, setPage] = useState<ReportId | null>(start)
  const back = walk ? () => setPage(null) : undefined
  if (page === "money-in") return <MoneyInReport payments={WORLD.payments} jobber={JOBBER_MONTHS} today={TODAY} onBack={back} />
  if (page === "who-owes-us") return <WhoOwesUsReport unpaid={WORLD.unpaid} today={TODAY} onBack={back} />
  if (page === "work") return <WorkReport visits={WORLD.visits} today={TODAY} onBack={back} />
  if (page === "quotes") return <QuotesReport quotes={QUOTE_SPECS} requests={REQUEST_SPECS} today={TODAY} onBack={back} />
  if (page === "season-pass") return <SeasonPassReport passes={WORLD.passes} season={SEASON} today={TODAY} onBack={back} />
  return <ReportsHome world={WORLD} jobber={JOBBER_MONTHS} today={TODAY} season={SEASON} onOpen={walk ? setPage : undefined} />
}
