"use client"

import { useMemo, useState } from "react"
import { CircleDollarSign, ClipboardCheck, Divide } from "lucide-react"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { DateRangeField } from "@/components/blocks/DateRangeField"
import { FilterChip } from "@/components/blocks/FilterChip"
import { ReportPage } from "@/components/blocks/ReportPage"
import { SegmentedControl } from "@/components/blocks/SegmentedControl"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { choiceOf, rangePresets, type RangeChoice } from "@/components/blocks/date-range"
import { money } from "@/lib/admin/format"
import { PhoneLabel, RowName } from "./report-cells"
import { REPORTS, plural, reportsCrumb } from "./report-list"
import type { WorkVisit } from "@/lib/reports/work-facts"
import { workRows, workTotals, type WorkBy, type WorkRow, type WorkType } from "./report-models"

// Products and services, with a By town switch (the question a seasonal shop acts on: which work, and which towns, earn the money). Counted on COMPLETE visits, on
// the day each was complete, at the price of its lines, paid or not (decision 1: work done is never mixed with money in), and the page says so.
// One switch, By service or By town, over the same visits; a date range; one chip, Job type (Season Pass, One-off). Revenue, visits and the
// average per visit, with each row's share of the revenue, the largest first, and a total row. A row is a service or a town, not a record,
// so nothing in it is a link. No costs, so this is revenue and never profit (decision 4). Pure props: the visits are the facts
// `reports.productsAndServices` answers (the live page), or the sample world in the same shape (the prototype).

const VIEWS = [{ value: "service", label: "By service" }, { value: "town", label: "By town" }] as const
const TYPES = [{ value: "pass", label: "Season Pass" }, { value: "one-off", label: "One-off" }] as const
const CARD: GridCardSlots = { line: ["visits", "average"], when: ["share"], money: "revenue" }
const sum = (f: (r: WorkRow) => number) => (rows: object[]) => (rows as WorkRow[]).reduce((n, r) => n + f(r), 0)
const averageOf = (rows: object[]) => money(workTotals(rows as WorkRow[]).average)

const columnsFor = (by: WorkBy): GridColumnDef<WorkRow>[] => [
  { id: "name", accessorFn: (r) => r.name, header: by === "service" ? "Service" : "Town", meta: { bare: true }, cell: ({ row }) => <RowName>{row.original.name}</RowName> },
  { id: "visits", accessorFn: (r) => r.visits, header: "Visits", meta: { align: "right", total: (rows) => String(sum((r) => r.visits)(rows)) }, cell: ({ row: { original: r } }) => <span className="whitespace-nowrap">{r.visits}<span className="md:hidden"> {r.visits === 1 ? "visit" : "visits"}</span></span> },
  { id: "revenue", accessorFn: (r) => r.revenue, header: "Revenue", meta: { align: "right", total: (rows) => money(sum((r) => r.revenue)(rows)) }, cell: ({ row }) => money(row.original.revenue) },
  { id: "average", accessorFn: (r) => r.average, header: "Average per visit", meta: { align: "right", total: averageOf }, cell: ({ row }) => <span className="whitespace-nowrap">{money(row.original.average)}<span className="md:hidden"> a visit</span></span> },
  { id: "share", accessorFn: (r) => r.share, header: "Share of revenue", meta: { align: "right" }, cell: ({ row }) => <span className="whitespace-nowrap"><PhoneLabel>Share</PhoneLabel>{row.original.share}%</span> },
]

export interface ProductsServicesReportProps {
  visits: readonly WorkVisit[]
  today: string
  /** the first day the range may reach back to: the first complete visit; today while there is none */
  since?: string | null
  initialBy?: WorkBy
  onBack?: () => void
}

export function ProductsServicesReport({ visits, today, since, initialBy = "service", onBack }: ProductsServicesReportProps) {
  const presets = useMemo(() => rangePresets(today), [today])
  const [by, setBy] = useState<WorkBy>(initialBy)
  const [types, setTypes] = useState<WorkType[]>([])
  const [choice, setChoice] = useState<RangeChoice>(() => choiceOf(presets, "this-year"))
  const rows = useMemo(() => workRows(visits, choice.range, by, types), [visits, choice, by, types])
  const columns = useMemo(() => columnsFor(by), [by])
  const totals = workTotals(rows)
  const band = [
    { label: "Revenue", value: money(totals.revenue), sub: "Complete visits, paid or not", icon: CircleDollarSign, subOnPhone: true },
    { label: "Visits complete", value: totals.visits.toLocaleString("en-US"), sub: by === "service" ? plural(rows.length, "service") : plural(rows.length, "town"), icon: ClipboardCheck, subOnPhone: true },
    { label: "Average per visit", value: money(totals.average), sub: "Revenue over visits", icon: Divide, subOnPhone: true },
  ]
  return (
    <ReportPage
      title={REPORTS["products-services"].name}
      question={REPORTS["products-services"].line}
      crumb={reportsCrumb(onBack)}
      range={<DateRangeField presets={presets} value={choice} onChange={setChoice} min={since ?? today} max={today} />}
      controls={
        <>
          <SegmentedControl label="Group by" compact options={VIEWS} value={by} onChange={(v) => setBy(v as WorkBy)} />
          <FilterChip label="Job type" options={TYPES} chosen={types} onChange={(next) => setTypes(next as WorkType[])} touch />
        </>
      }
      counted="Counted on complete visits, on the day each was complete, at the price of its lines. Paid or not."
    >
      <SummaryBand items={band} />
      <DataGrid
        key={by}
        columns={columns}
        card={CARD}
        data={rows}
        getRowId={(r) => r.key}
        exportName={`work-by-${by}`}
        emptyTitle="No complete visits in this range"
        emptyLine="A visit shows here the day it is marked complete."
      />
    </ReportPage>
  )
}
