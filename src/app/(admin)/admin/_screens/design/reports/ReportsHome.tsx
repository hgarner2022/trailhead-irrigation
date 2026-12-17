"use client"

import { useMemo } from "react"
import { ArrowDownToLine, ChevronRight, Clock, Receipt, Ticket } from "lucide-react"
import { PairedBars } from "@/components/blocks/Chart"
import { PageHeader } from "@/components/blocks/PageHeader"
import { ReportList } from "@/components/blocks/ReportList"
import { SectionCard } from "@/components/blocks/SectionCard"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { SummaryBand, type SummaryItem } from "@/components/blocks/SummaryBand"
import { TextLink } from "@/components/blocks/TextLink"
import { choiceOf, rangePresets } from "@/components/blocks/date-range"
import { money, monthName, shortDate } from "@/lib/admin/format"
import { owedRows, owedTotals } from "./aging"
import { moneyByMonth } from "./money-in-model"
import { REPORTS, plural, reportGroups, type ReportId } from "./report-list"
import { passTotals } from "./report-models"
import type { World } from "./report-world"

// The Reports home (Jobber's model: a home that lists the reports in groups; the owner, Dec 16 2026: "I like seeing money month over month").
// It LEADS with money by month: the net collected in each of the last 12 months beside the same month a year earlier, the month that is not
// over marked "so far"; the chart's heading is the link to the Money in report. Under it, the few figures worth a glance as of now, each
// opening its report: collected this month (with the same month last year named, never compared as a percent while the month is not over),
// unpaid, past due, and Season Passes this season. Then the reports, in groups, one row a report. Every figure is read by the same model its
// report reads, so the home and a report can never disagree. No goal or target (decision 3), no costs (decision 4). Pure props.

export interface ReportsHomeProps {
  world: World
  jobber: Readonly<Record<string, number>>
  today: string
  /** this season: 2027 */
  season: number
  /** a row and a figure open their report in place (the click-through story); without it they are links */
  onOpen?: (id: ReportId) => void
}

export function ReportsHome({ world, jobber, today, season, onOpen }: ReportsHomeProps) {
  const months = useMemo(() => moneyByMonth(world.payments, jobber, choiceOf(rangePresets(today), "last-12-months").range, today), [world, jobber, today])
  const owed = owedTotals(owedRows(world.unpaid, today))
  const now = passTotals(world.passes, season)
  const then = passTotals(world.passes, season - 1)
  const month = months.at(-1)
  const thisMonth = monthName(Number(today.slice(5, 7)))
  const lastYear = Number(today.slice(0, 4)) - 1
  const jobberMonths = months.filter((m) => m.source === "jobber")
  const span = (back: number) => (months.length ? `${months[0]!.short} ${Number(months[0]!.key.slice(0, 4)) - back} to ${months.at(-1)!.short} ${Number(months.at(-1)!.key.slice(0, 4)) - back}` : "")
  const open = (id: ReportId) => (onOpen ? { onClick: () => onOpen(id) } : { href: REPORTS[id].href })

  const glance: SummaryItem[] = [
    { label: `Collected in ${thisMonth}`, value: money(month?.net ?? 0), sub: month?.lastYear === null || !month ? "So far" : `So far. ${money(month.lastYear)} in all of ${thisMonth} ${lastYear}${month.lastYearSource === "jobber" ? ", from Jobber" : ""}.`, icon: ArrowDownToLine, subOnPhone: true, ...open("money-in") },
    { label: "Unpaid", value: money(owed.unpaid.total), sub: owed.unpaid.count ? `${plural(owed.unpaid.count, "invoice or job", "invoices and jobs")}` : "Nothing unpaid", icon: Receipt, subOnPhone: true, ...(owed.unpaid.count ? open("who-owes-us") : {}) },
    { label: "Past due", value: money(owed.pastDue.total), sub: owed.pastDue.count ? plural(owed.pastDue.count, "invoice") : "Nothing past due", icon: Clock, tone: owed.pastDue.count ? "alert" : "plain", subOnPhone: true, ...(owed.pastDue.count ? open("who-owes-us") : {}) },
    { label: "Season Passes", value: String(now.passes), sub: `Season ${season}. ${then.passes} last season.`, icon: Ticket, subOnPhone: true, ...open("season-pass") },
  ]

  return (
    <div data-slot="reports-home" className="flex flex-col gap-4">
      <PageHeader title="Reports" context={`As of ${shortDate(today)}, ${today.slice(0, 4)}.`} className="mb-0" />
      <SectionCard>
        <div className="flex flex-col gap-1">
          <SectionHeading level={2} id="reports-money">
            {onOpen ? (
              <TextLink touch="inline" underline="hover" weight="semibold" className="inline-flex items-center gap-1 text-navy" onClick={() => onOpen("money-in")}>
                Money in by month
                <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
              </TextLink>
            ) : (
              <TextLink href={REPORTS["money-in"].href} touch="inline" underline="hover" weight="semibold" className="inline-flex items-center gap-1 text-navy">
                Money in by month
                <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
              </TextLink>
            )}
          </SectionHeading>
          <p className="type-admin-meta text-muted-foreground">Net collected in each of the last 12 months, beside the same month a year earlier. Counted the day it is paid.</p>
        </div>
        <PairedBars className="mt-3" bars={months.map((m) => ({ label: m.short, name: m.label, current: m.net, previous: m.lastYear, ...(m.partial ? { mark: "so far" } : {}) }))} names={[span(0), span(1)]} label={`Net money in by month, ${span(0)}, each beside the same month a year earlier`} height={260} />
        {jobberMonths.length > 0 && (
          <p data-slot="jobber-note" className="mt-3 type-admin-meta text-muted-foreground">
            {`${jobberMonths[0]!.short} ${jobberMonths[0]!.key.slice(0, 4)} to ${jobberMonths.at(-1)!.short} ${jobberMonths.at(-1)!.key.slice(0, 4)} and every month of the year before are from Jobber, counted by invoice date.`}
          </p>
        )}
      </SectionCard>
      <SummaryBand items={glance} />
      <ReportList groups={reportGroups(onOpen)} />
    </div>
  )
}
