"use client"

import { useMemo, useState } from "react"
import { ArrowDownToLine, CalendarRange, Equal, Undo2 } from "lucide-react"
import { PairedBars } from "@/components/blocks/Chart"
import { DataGrid } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { DateRangeField } from "@/components/blocks/DateRangeField"
import { Notice } from "@/components/blocks/Notice"
import { ReportPage } from "@/components/blocks/ReportPage"
import { SectionCard } from "@/components/blocks/SectionCard"
import { SegmentedControl } from "@/components/blocks/SegmentedControl"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { choiceOf, rangePresets, type RangeChoice } from "@/components/blocks/date-range"
import { money, writtenDate } from "@/lib/admin/format"
import type { RevenueFacts } from "@/lib/reports/revenue-facts"
import { METHOD_COLUMNS, MONTH_COLUMNS, WEEK_COLUMNS } from "./revenue-columns"
import { byMethod, earliestDay, moneyByMonth, moneyByWeek, periodTotals, type PeriodRow } from "./revenue-report-model"
import { REPORTS, plural, reportsCrumb } from "./report-list"

// Revenue (decision 1: a dollar counts the day it is paid; the owner, Dec 16 2026: "I like seeing money month over month"). The page opens By
// month on the last 12 months: three totals (Collected, Refunds, Net) and the same months a year earlier, the bars of each month beside the
// same month last year with the month that is not over marked "so far" and the dollars printed above this year's bars, then the months as a
// table with each month's change against the month before AND against the same month last year, and how it was paid. A month before the app's
// own records is Jobber's history, counted by invoice date: the notice says which months, and the table's Counted by column says it per row
// (decision 5: never silently compared). By week is the app's own payments only: Jobber's history has no weeks. Pure props: the prototype
// hands in its sample world and the live page what `reports.revenue` answers; nothing is fetched here.

export type RevenueView = "month" | "week"
const VIEWS = [{ value: "month", label: "By month" }, { value: "week", label: "By week" }] as const
// one change a line on a phone: the month before, then the same month last year (the notice above names Jobber's months)
const MONTH_CARD: GridCardSlots = { line: ["before"], when: ["lastYear"], money: "net" }
const WEEK_CARD: GridCardSlots = { line: ["before"], money: "net" }
const METHOD_CARD: GridCardSlots = { line: ["payments"], when: ["share"], money: "net" }

const spanWords = (rows: readonly PeriodRow[], back = 0) => {
  const words = (r: PeriodRow) => `${r.short} ${Number(r.key.slice(0, 4)) - back}`
  return rows.length === 0 ? "" : rows.length === 1 ? words(rows[0]!) : `${words(rows[0]!)} to ${words(rows.at(-1)!)}`
}

export interface RevenueReportProps {
  /** the app's own payments, Jobber's month totals by invoice date and the app's first day */
  revenue: RevenueFacts
  today: string
  initialView?: RevenueView
  /** a preset's key; Last 12 months when left out */
  initialRange?: string
  onBack?: () => void
}

export function RevenueReport({ revenue, today, initialView = "month", initialRange = "last-12-months", onBack }: RevenueReportProps) {
  const presets = useMemo(() => rangePresets(today), [today])
  const [view, setView] = useState<RevenueView>(initialView)
  const [choice, setChoice] = useState<RangeChoice>(() => choiceOf(presets, initialRange))
  const appStart = revenue.appStart
  const rows = useMemo(() => (view === "month" ? moneyByMonth(revenue, choice.range, today) : moneyByWeek(revenue, choice.range, today)), [view, revenue, choice, today])
  const newestFirst = useMemo(() => [...rows].reverse(), [rows])
  const methods = useMemo(() => byMethod(revenue.payments, choice.range), [revenue, choice])
  const totals = periodTotals(rows)
  const jobberRows = rows.filter((r) => r.source === "jobber")
  const bothRows = rows.filter((r) => r.source === "both")
  const lastYearJobber = rows.some((r) => r.lastYearSource === "jobber")
  const paired = view === "month" && rows.some((r) => r.lastYear !== null)
  const bars = rows.map((r) => ({ label: r.short, name: r.label, current: r.net, previous: r.lastYear, ...(r.partial ? { mark: "so far" } : {}) }))
  const appWords = appStart ? ` The app counts the day it is paid, from ${writtenDate(appStart)}, ${appStart.slice(0, 4)}.` : ""

  const band = [
    { label: "Collected", value: money(totals.collected), sub: `${plural(rows.length, view)} in the range`, icon: ArrowDownToLine },
    { label: "Refunds", value: money(totals.refunds), sub: totals.refunds ? "Counted the day each went back" : "None in the range", icon: Undo2 },
    { label: "Net", value: money(totals.net), sub: "Collected less refunds", icon: Equal },
    ...(view === "month" ? [{ label: "Same months last year", value: totals.lastYear === null ? "No figure" : money(totals.lastYear), sub: totals.lastYear === null ? "Nothing that far back" : lastYearJobber ? "From Jobber, by invoice date" : "Counted the day it was paid", icon: CalendarRange }] : []),
  ]

  return (
    <ReportPage
      title={REPORTS.revenue.name}
      question={REPORTS.revenue.line}
      crumb={reportsCrumb(onBack)}
      range={<DateRangeField presets={presets} value={choice} onChange={setChoice} min={view === "month" ? earliestDay(revenue, today) : (appStart ?? today)} max={today} />}
      controls={<SegmentedControl label="Group by" compact options={VIEWS} value={view} onChange={(v) => setView(v as RevenueView)} />}
      counted="Counted the day it is paid. A refund counts against the day it went back."
    >
      <SummaryBand items={band} />
      {view === "month" && (jobberRows.length > 0 || bothRows.length > 0 || lastYearJobber) && (
        <Notice tone="neutral" data-slot="jobber-notice">
          {jobberRows.length > 0 ? `${spanWords(jobberRows)} ${jobberRows.length === 1 ? "is" : "are"} from Jobber, counted by invoice date${lastYearJobber ? ", and so is every month of the year before" : ""}.` : lastYearJobber ? "Every month of the year before is from Jobber, counted by invoice date." : ""}
          {bothRows.length > 0 ? ` ${plural(bothRows.length, "month")} of the app's own ${bothRows.length === 1 ? "adds" : "add"} Jobber's paid invoices, counted by invoice date; Counted by says which.` : ""}
          {appWords}
        </Notice>
      )}
      {view === "week" && (
        <Notice tone="neutral" data-slot="jobber-notice">
          {appStart ? `Weeks start ${writtenDate(appStart)}, ${appStart.slice(0, 4)}, the app's first day. ` : "The app has no payments of its own yet. "}
          Jobber&apos;s history is by month only, so a week has no last year beside it.
        </Notice>
      )}
      <SectionCard title={view === "month" ? "Net by month" : "Net by week"} id="revenue-chart">
        {rows.length === 0 ? (
          <p className="type-admin-body text-muted-foreground">No payments in this range.</p>
        ) : (
          <PairedBars valueLabels bars={bars} names={paired ? [spanWords(rows), spanWords(rows, 1)] : [spanWords(rows)]} label={`Net revenue by ${view}, ${spanWords(rows)}${paired ? `, each beside the same month a year earlier` : ""}`} height={260} />
        )}
      </SectionCard>
      <DataGrid
        key={view}
        columns={view === "month" ? MONTH_COLUMNS : WEEK_COLUMNS}
        card={view === "month" ? MONTH_CARD : WEEK_CARD}
        data={newestFirst}
        getRowId={(r) => r.key}
        hiddenColumns={["lastYearNet"]}
        exportName={`revenue-by-${view}`}
        pageSize={view === "month" ? 24 : 53}
        emptyTitle="No payments yet"
        emptyLine="A payment shows here the day it is paid."
      />
      <SectionCard title="How it was paid" id="revenue-methods">
        <DataGrid columns={METHOD_COLUMNS} card={METHOD_CARD} data={methods} getRowId={(r) => r.method} toolbar={false} inCard />
        {(jobberRows.length > 0 || bothRows.length > 0) && <p className="mt-3 type-admin-meta text-muted-foreground">Jobber&apos;s invoices are not in this table. Its history does not say how an invoice was paid.</p>}
      </SectionCard>
    </ReportPage>
  )
}
