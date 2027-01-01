"use client"

import { useMemo, useState } from "react"
import { CircleCheck, Clock, ListChecks, Truck } from "lucide-react"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { DateRangeField } from "@/components/blocks/DateRangeField"
import { ReportPage } from "@/components/blocks/ReportPage"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { choiceOf, rangePresets, type RangeChoice } from "@/components/blocks/date-range"
import { monthShort } from "@/lib/admin/format"
import { counted, figuresOf, weekRows, type BookingFact, type DayFact, type Figures, type WeekFigures } from "./efficiency-model"
import { PhoneLabel, RowName } from "./report-cells"
import { REPORTS, plural, reportsCrumb } from "./report-list"

// The Efficiency report (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 4; built as the owner reviewed it). Four figures, then one row a week.
// No target, score or advice. Pure props: the days and bookings `reports.efficiency` answers (the live page), or sample ones in the same shape (the story).

const NOT_YET = "Not enough yet"
const CARD: GridCardSlots = { line: ["visits", "perDay", "drive"], when: ["onSite", "taken", "oneTown"] }

const perDayWords = (f: Figures) => (f.visitsPerDay === null ? NOT_YET : f.visitsPerDay.toFixed(1))
const driveWords = (f: Figures) => (f.drivePerVisit === null ? NOT_YET : `${f.drivePerVisit} min`)
const onSiteWords = (f: Figures) => (f.onSite === null ? NOT_YET : `${f.onSite}%`)
const takenWords = (f: Figures) => (f.takenShare === null ? NOT_YET : `${f.takenShare}%`)
/** in a week the count says more than a percent: a week can hold one booking */
const takenCount = (f: Figures) => (f.booked ? `${f.took} of ${f.booked}` : NOT_YET)
const oneTownWords = (f: Figures) => `${f.oneTownDays} of ${f.days}`
const weekWords = (w: WeekFigures) => `${monthShort(Number(w.week.slice(5, 7)))} ${Number(w.week.slice(8, 10))}${w.soFar ? ", so far" : ""}`

export interface EfficiencyReportProps {
  days: readonly DayFact[]
  bookings: readonly BookingFact[]
  today: string
  /** the first day the range may reach back to: the first counted day */
  since?: string | null
  onBack?: () => void
}

export function EfficiencyReport({ days, bookings, today, since, onBack }: EfficiencyReportProps) {
  const presets = useMemo(() => rangePresets(today), [today])
  const [choice, setChoice] = useState<RangeChoice>(() => choiceOf(presets, "this-year"))
  const rows = useMemo(() => weekRows(days, bookings, choice.range, today), [days, bookings, choice, today])
  const total = useMemo(() => figuresOf(counted(days, choice.range, today), counted(bookings, choice.range, today)), [days, bookings, choice, today])
  const columns = useMemo<GridColumnDef<WeekFigures>[]>(() => {
    const figure = (id: string, header: string, value: (w: WeekFigures) => number | null, words: (f: Figures) => string, phone: string): GridColumnDef<WeekFigures> => ({
      id,
      accessorFn: (w) => value(w) ?? -1,
      header,
      meta: { align: "right", total: () => words(total), csv: (w) => words(w as WeekFigures) },
      cell: ({ row: { original: w } }) => (
        <span className="whitespace-nowrap">
          <PhoneLabel>{phone}</PhoneLabel>
          {words(w)}
        </span>
      ),
    })
    return [
      {
        id: "week",
        accessorFn: (w) => w.week,
        header: "Week of",
        meta: { bare: true, csv: (w) => weekWords(w as WeekFigures) },
        cell: ({ row: { original: w } }) => (
          <span className="whitespace-nowrap">
            <PhoneLabel>Week of</PhoneLabel>
            <RowName>{weekWords(w)}</RowName>
          </span>
        ),
      },
      figure("visits", "Visits", (w) => w.visits, (f) => String(f.visits), "Visits"),
      figure("perDay", "Visits a day", (w) => w.visitsPerDay, perDayWords, "A day per person"),
      figure("drive", "Driving per visit", (w) => w.drivePerVisit, driveWords, "Driving per visit"),
      figure("onSite", "Time at visits", (w) => w.onSite, onSiteWords, "Time at visits"),
      figure("taken", "Recommended taken", (w) => w.takenShare, takenCount, "Recommended taken"),
      figure("oneTown", "Days in one city", (w) => w.oneTownDays, oneTownWords, "Days in one city"),
    ]
  }, [total])
  const band = [
    { label: "Visits a day per person", value: perDayWords(total), sub: `${plural(total.visits, "visit")} over ${plural(total.days, "day")}`, icon: ListChecks, subOnPhone: true },
    { label: "Driving per visit", value: driveWords(total), sub: "Planned from addresses, not tracked", icon: Truck, subOnPhone: true },
    { label: "Time at visits", value: onSiteWords(total), sub: "Share of working hours, as planned", icon: Clock, subOnPhone: true },
    { label: "Recommended time taken", value: takenWords(total), sub: total.booked ? `${total.took} of ${plural(total.booked, "customer booking")}` : "No customer bookings recorded yet", icon: CircleCheck, subOnPhone: true },
  ]
  return (
    <ReportPage
      title={REPORTS.efficiency.name}
      question={REPORTS.efficiency.line}
      crumb={reportsCrumb(onBack)}
      range={<DateRangeField presets={presets} value={choice} onChange={setChoice} min={since ?? days[0]?.day ?? today} max={today} />}
      counted="Counts days before today that had a visit. A day is one person's day."
    >
      {rows.length > 0 && <SummaryBand items={band} />}
      <DataGrid
        columns={columns}
        card={CARD}
        data={rows}
        getRowId={(w) => w.week}
        exportName="efficiency"
        emptyTitle="No visits yet."
        emptyLine="A week shows here after a day with visits has passed."
      />
    </ReportPage>
  )
}
