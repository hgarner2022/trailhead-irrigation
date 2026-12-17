"use client"

import { useMemo } from "react"
import { Ban, CalendarClock, CircleDollarSign, CreditCard, HandCoins, Repeat, Ticket } from "lucide-react"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { ReportPage } from "@/components/blocks/ReportPage"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { recordHref } from "@/components/blocks/record-preview-model"
import { money, shortDate } from "@/lib/admin/format"
import type { PassReportRow } from "@/lib/reports/season-pass-facts"
import { REPORTS, TOWNS, plural, reportsCrumb } from "./report-list"
import { PASS_FROM_WORDS, PASS_NEXT_WORDS, carryOn, passTotals } from "./report-models"

// Season Pass: this season against last, and what became of last season's passes. A pass carries on by itself once its visits are all finished
// (Dec 16 2026): there is no renewal offer and nobody is asked, so a pass of last season carried on, still has a visit ahead (it carries on
// when that visit is finished), or was canceled. The first band is this season with last season under each figure; the second is last
// season's passes. The table is every pass, this season's first shown, one link a row: the customer's name opens the pass's job. Committed is
// the price of the pass's visits; collected is counted the day each visit was paid. Pure props: the passes are the facts `reports.seasonPass`
// answers (the live page), or the sample world in the same shape (the prototype).

const CARD: GridCardSlots = { line: ["pass", "town"], state: "status", when: ["visits", "carried"], money: "committed" }
const sum = (f: (p: PassReportRow) => number) => (rows: object[]) => money((rows as PassReportRow[]).reduce((n, p) => n + f(p), 0))
const carriedWords = (p: PassReportRow) => (p.next ? PASS_NEXT_WORDS[p.next] : PASS_FROM_WORDS[p.from])
/** the Status filter's value; the pill reads Canceled, Card failed, Expired (the season's year is over: `passStatus` lapsed) or Active */
const statusWords = (p: PassReportRow) => (p.canceledOn ? "Canceled" : p.cardFailed ? "Failed" : p.expired ? "Expired" : "Active")

const COLUMNS: GridColumnDef<PassReportRow>[] = [
  { id: "customer", accessorFn: (p) => `${p.customer.name} ${p.customer.street} ${p.number}`, header: "Customer", meta: { href: (p) => recordHref.job((p as PassReportRow).id), csv: (p) => (p as PassReportRow).customer.name }, cell: ({ row }) => <span className="whitespace-nowrap">{row.original.customer.name}</span> },
  { id: "pass", accessorFn: (p) => p.number, header: "Pass", cell: ({ row }) => <span className="whitespace-nowrap">{row.original.number}</span> },
  { id: "town", accessorFn: (p) => p.customer.town, header: "Town" },
  { id: "season", accessorFn: (p) => String(p.season), header: "Season" },
  { id: "status", accessorFn: statusWords, header: "Status", cell: ({ row: { original: p } }) => (p.canceledOn ? <StatusPill status="cancelled" label="Canceled" /> : p.cardFailed ? <StatusPill status="failed" label="Card failed" /> : p.expired ? <StatusPill status="lapsed" /> : <StatusPill status="active" />) },
  { id: "visits", accessorFn: (p) => p.visitsDone, header: "Visits", meta: { csv: (p) => `${(p as PassReportRow).visitsDone} of ${(p as PassReportRow).visitsTotal} complete` }, cell: ({ row: { original: p } }) => <span className="whitespace-nowrap">{`${p.visitsDone} of ${p.visitsTotal} complete`}</span> },
  { id: "committed", accessorFn: (p) => p.committed, header: "Committed", meta: { align: "right", total: sum((p) => p.committed) }, cell: ({ row }) => money(row.original.committed) },
  { id: "collected", accessorFn: (p) => p.collected, header: "Collected", meta: { align: "right", total: sum((p) => p.collected) }, cell: ({ row }) => money(row.original.collected) },
  { id: "carried", accessorFn: carriedWords, header: "Carried on", cell: ({ row }) => <span className="whitespace-nowrap">{carriedWords(row.original)}</span> },
]

export interface SeasonPassReportProps {
  passes: readonly PassReportRow[]
  /** this season: 2027 */
  season: number
  today: string
  onBack?: () => void
}

export function SeasonPassReport({ passes, season, today, onBack }: SeasonPassReportProps) {
  const last = season - 1
  const now = passTotals(passes, season)
  const then = passTotals(passes, last)
  const carried = carryOn(passes, last)
  const rows = useMemo(() => [...passes].sort((a, b) => b.season - a.season || a.number.localeCompare(b.number)), [passes])
  const lastWords = (value: string) => `${value} last season`
  const thisBand = [
    { label: "Passes", value: String(now.passes), sub: lastWords(String(then.passes)), icon: Ticket, subOnPhone: true },
    { label: "Committed", value: money(now.committed), sub: lastWords(money(then.committed)), icon: CircleDollarSign, subOnPhone: true },
    { label: "Collected so far", value: money(now.collected), sub: lastWords(money(then.collected)), icon: HandCoins, subOnPhone: true },
    { label: "Canceled", value: String(now.canceled), sub: lastWords(String(then.canceled)), icon: Ban, subOnPhone: true },
  ]
  const lastBand = [
    { label: "Carried on", value: String(carried.carriedOn), sub: `Of ${plural(carried.of, "pass", "passes")}`, icon: Repeat, subOnPhone: true },
    { label: "A visit still ahead", value: String(carried.waiting), sub: "Carries on when its visits are finished", icon: CalendarClock, subOnPhone: true },
    { label: "Canceled", value: String(carried.canceled), sub: "Did not carry on", icon: Ban, subOnPhone: true },
    { label: "Card failed", value: String(then.cardFailed), sub: then.cardFailed ? "A complete visit, not yet paid" : "None", icon: CreditCard, tone: then.cardFailed ? ("alert" as const) : ("plain" as const), subOnPhone: true },
  ]
  return (
    <ReportPage
      title={REPORTS["season-pass"].name}
      question={REPORTS["season-pass"].line}
      crumb={reportsCrumb(onBack)}
      counted={`Season ${season} against season ${last}, as of today, ${shortDate(today)}. Committed is the price of a pass's visits. Collected is counted the day each visit is paid. A pass carries on by itself once its visits are all finished.`}
    >
      <section aria-labelledby="pass-this" className="flex flex-col gap-2">
        <SectionHeading level={2} id="pass-this">{`Season ${season}`}</SectionHeading>
        <SummaryBand items={thisBand} />
      </section>
      <section aria-labelledby="pass-last" className="flex flex-col gap-2">
        <SectionHeading level={2} id="pass-last">{`Season ${last}'s passes`}</SectionHeading>
        <SummaryBand items={lastBand} />
      </section>
      <DataGrid
        columns={COLUMNS}
        card={CARD}
        data={rows}
        getRowId={(p) => p.id}
        search={{ column: "customer", placeholder: "Search by name or pass" }}
        filters={[
          { column: "season", label: "Season", options: [season, last].map((s) => ({ value: String(s), label: String(s) })) },
          { column: "status", label: "Status", options: ["Active", "Canceled", "Failed", ...(rows.some((p) => statusWords(p) === "Expired") ? ["Expired"] : [])].map((s) => ({ value: s, label: s === "Failed" ? "Card failed" : s })) },
          { column: "carried", label: "Carried on", options: ["Carried on", "New", "A visit still ahead", "Canceled"].map((s) => ({ value: s, label: s })) },
          { column: "town", label: "Town", options: TOWNS.map((t) => ({ value: t, label: t })) },
        ]}
        defaultFilters={[{ column: "season", values: [String(season)] }]}
        hiddenColumns={["season"]}
        rowOpens
        exportName="season-pass"
        pageSize={30}
        noMatchTitle="No passes match."
        emptyTitle="No passes yet"
        emptyLine="A Season Pass shows here when it is sold."
      />
    </ReportPage>
  )
}
