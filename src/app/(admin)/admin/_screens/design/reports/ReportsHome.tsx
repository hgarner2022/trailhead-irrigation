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
import type { RevenueFacts } from "@/lib/reports/revenue-facts"
import { owedRows, owedTotals, type UnpaidItem } from "./aging"
import { ALL_REPORTS, REPORTS, plural, reportGroups, type ReportId } from "./report-list"
import { moneyByMonth, type PeriodRow } from "./revenue-report-model"

// The Reports home (Jobber's model: a home that lists the reports in groups; the owner, Dec 16 2026: "I like seeing money month over month").
// It LEADS with revenue by month: the net collected in each of the last 12 months beside the same month a year earlier, the month that is not
// over marked "so far", the dollars printed above this year's bars; the chart's heading is the link to the Revenue report. Under it, the few
// figures worth a glance as of now, each opening its report: collected this month (with the same month last year named, never compared as a
// percent while the month is not over), unpaid, past due, and Season Passes this season where that report is listed. Then the reports, in
// groups, one row a report: only the ones in `reports` (the live admin lists the ones that are real). Every figure is read by the same model
// its report reads, so the home and a report can never disagree. No goal or target (decision 3), no costs (decision 4). Pure props: the
// prototype hands in its sample world, the live page the app's own data.

export interface ReportsHomeProps {
  revenue: RevenueFacts
  unpaid: readonly UnpaidItem[]
  today: string
  /** the Season Passes figure: this season and its count, and last season's. Left out, the figure is not drawn */
  passes?: { season: number; now: number; then: number }
  /** the reports the home lists and links to; every report when left out */
  reports?: readonly ReportId[]
  /** a row and a figure open their report in place (the click-through story); without it they are links */
  onOpen?: (id: ReportId) => void
}

/** the line under the home chart that names Jobber's months, or nothing when every bar is the app's own */
export function jobberLine(months: readonly PeriodRow[]): string | null {
  const words = (m: PeriodRow) => `${m.short} ${m.key.slice(0, 4)}`
  const jobber = months.filter((m) => m.source === "jobber")
  const both = months.filter((m) => m.source === "both")
  const yearBefore = months.length > 0 && months.every((m) => m.lastYearSource === "jobber")
  const parts: string[] = []
  if (jobber.length > 0) parts.push(`${jobber.length === 1 ? words(jobber[0]!) : `${words(jobber[0]!)} to ${words(jobber.at(-1)!)}`}${yearBefore ? " and every month of the year before are" : jobber.length === 1 ? " is" : " are"} from Jobber, counted by invoice date.`)
  else if (yearBefore) parts.push("Every month of the year before is from Jobber, counted by invoice date.")
  if (both.length > 0) parts.push(`${plural(both.length, "month")} of the app's own ${both.length === 1 ? "adds" : "add"} Jobber's paid invoices, counted by invoice date.`)
  return parts.length ? parts.join(" ") : null
}

export function ReportsHome({ revenue, unpaid, today, passes, reports = ALL_REPORTS, onOpen }: ReportsHomeProps) {
  const months = useMemo(() => moneyByMonth(revenue, choiceOf(rangePresets(today), "last-12-months").range, today), [revenue, today])
  const owed = owedTotals(owedRows(unpaid, today))
  const month = months.at(-1)
  const thisMonth = monthName(Number(today.slice(5, 7)))
  const lastYear = Number(today.slice(0, 4)) - 1
  const note = jobberLine(months)
  const span = (back: number) => (months.length ? `${months[0]!.short} ${Number(months[0]!.key.slice(0, 4)) - back} to ${months.at(-1)!.short} ${Number(months.at(-1)!.key.slice(0, 4)) - back}` : "")
  const open = (id: ReportId) => (!reports.includes(id) ? {} : onOpen ? { onClick: () => onOpen(id) } : { href: REPORTS[id].href })

  const glance: SummaryItem[] = [
    { label: `Collected in ${thisMonth}`, value: money(month?.net ?? 0), sub: month?.lastYear === null || !month ? "So far" : `So far. ${money(month.lastYear)} in all of ${thisMonth} ${lastYear}${month.lastYearSource === "jobber" ? ", from Jobber" : ""}.`, icon: ArrowDownToLine, subOnPhone: true, ...open("revenue") },
    { label: "Unpaid", value: money(owed.unpaid.total), sub: owed.unpaid.count ? `${plural(owed.unpaid.count, "invoice or job", "invoices and jobs")}` : "Nothing unpaid", icon: Receipt, subOnPhone: true, ...(owed.unpaid.count ? open("aged-receivables") : {}) },
    { label: "Past due", value: money(owed.pastDue.total), sub: owed.pastDue.count ? plural(owed.pastDue.count, "invoice") : "Nothing past due", icon: Clock, tone: owed.pastDue.count ? "alert" : "plain", subOnPhone: true, ...(owed.pastDue.count ? open("aged-receivables") : {}) },
    ...(passes ? [{ label: "Season Passes", value: String(passes.now), sub: `Season ${passes.season}. ${passes.then} last season.`, icon: Ticket, subOnPhone: true, ...open("season-pass") } satisfies SummaryItem] : []),
  ]
  const heading = (
    <>
      Revenue by month
      <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
    </>
  )

  return (
    <div data-slot="reports-home" className="flex flex-col gap-4">
      <PageHeader title="Reports" context={`As of ${shortDate(today)}, ${today.slice(0, 4)}.`} className="mb-0" />
      <SectionCard>
        <div className="flex flex-col gap-1">
          <SectionHeading level={2} id="reports-revenue">
            {onOpen ? (
              <TextLink touch="inline" underline="hover" weight="semibold" className="inline-flex items-center gap-1 text-navy" onClick={() => onOpen("revenue")}>
                {heading}
              </TextLink>
            ) : (
              <TextLink href={REPORTS.revenue.href} touch="inline" underline="hover" weight="semibold" className="inline-flex items-center gap-1 text-navy">
                {heading}
              </TextLink>
            )}
          </SectionHeading>
          <p className="type-admin-meta text-muted-foreground">Net collected in each of the last 12 months, beside the same month a year earlier. Counted the day it is paid.</p>
        </div>
        <PairedBars className="mt-3" valueLabels bars={months.map((m) => ({ label: m.short, name: m.label, current: m.net, previous: m.lastYear, ...(m.partial ? { mark: "so far" } : {}) }))} names={months.some((m) => m.lastYear !== null) ? [span(0), span(1)] : [span(0)]} label={`Net revenue by month, ${span(0)}, each beside the same month a year earlier`} height={260} />
        {note && (
          <p data-slot="jobber-note" className="mt-3 type-admin-meta text-muted-foreground">
            {note}
          </p>
        )}
      </SectionCard>
      <SummaryBand items={glance} />
      <ReportList groups={reportGroups(onOpen, reports)} />
    </div>
  )
}
