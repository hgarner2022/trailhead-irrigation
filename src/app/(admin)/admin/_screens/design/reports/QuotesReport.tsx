"use client"

import { useMemo, useState } from "react"
import { Archive, BriefcaseBusiness, CheckCheck, FileText, Inbox, Percent, Send, Timer } from "lucide-react"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { DateRangeField } from "@/components/blocks/DateRangeField"
import { ReportPage } from "@/components/blocks/ReportPage"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { choiceOf, rangePresets, type RangeChoice } from "@/components/blocks/date-range"
import { money } from "@/lib/admin/format"
import { PhoneLabel, RowName } from "./report-cells"
import { REPORTS, reportsCrumb } from "./report-list"
import { quoteTotals, quotesByMonth, requestTotals, type QuoteMonthRow } from "./report-models"
import type { QuoteFact, RequestFact } from "@/lib/reports/quote-facts"

// Quotes (requests and quotes): whether they turn into work. Two bands, each under its own heading. Requests: how many came in and what each became (a
// quote, a job, archived), with the ones still new named under Received. Quotes: sent, approved, the conversion rate (Jobber's formula: the
// quotes approved over the quotes sent) and the average days from sent to a decision. Then the months as a table: sent, approved, declined,
// waiting, the rate, and the dollars sent against the dollars approved, with a total row. A quote is counted in the month it was sent, and the
// page says so. A month is not a record, so nothing in a row is a link. No reason for a decline is stored, so none is shown. Pure props: the
// facts `reports.quotes` answers (the live page), or the sample world in the same shape (the prototype).

const CARD: GridCardSlots = { line: ["sent", "approved", "declined", "waiting"], when: ["rate", "dollarsSent"], money: "dollarsApproved" }
const sum = (rows: object[], f: (r: QuoteMonthRow) => number) => (rows as QuoteMonthRow[]).reduce((n, r) => n + f(r), 0)
const count = (id: "sent" | "approved" | "declined" | "waiting", header: string): GridColumnDef<QuoteMonthRow> => ({
  id,
  accessorFn: (r) => r[id],
  header,
  meta: { align: "right", total: (rows) => String(sum(rows, (r) => r[id])) },
  cell: ({ row }) => <span className="whitespace-nowrap">{row.original[id]}<span className="md:hidden"> {header.toLowerCase()}</span></span>,
})
const rateOf = (rows: object[]) => {
  const sent = sum(rows, (r) => r.sent)
  return sent ? `${Math.round((sum(rows, (r) => r.approved) / sent) * 100)}%` : ""
}

const COLUMNS: GridColumnDef<QuoteMonthRow>[] = [
  { id: "month", accessorFn: (r) => r.key, header: "Month sent", meta: { bare: true, csv: (r) => (r as QuoteMonthRow).label }, cell: ({ row }) => <RowName>{row.original.label}</RowName> },
  count("sent", "Sent"),
  count("approved", "Approved"),
  count("declined", "Declined"),
  count("waiting", "Waiting"),
  { id: "rate", accessorFn: (r) => r.rate, header: "Conversion rate", sortUndefined: "last", meta: { align: "right", total: rateOf, csv: (r) => ((r as QuoteMonthRow).rate === null ? "" : `${(r as QuoteMonthRow).rate}%`) }, cell: ({ row: { original: r } }) => <span className="whitespace-nowrap"><PhoneLabel>Conversion rate</PhoneLabel>{r.rate === null ? "None sent" : `${r.rate}%`}</span> },
  { id: "dollarsSent", accessorFn: (r) => r.dollarsSent, header: "Dollars sent", meta: { align: "right", total: (rows) => money(sum(rows, (r) => r.dollarsSent)) }, cell: ({ row }) => <span className="whitespace-nowrap">{money(row.original.dollarsSent)}<span className="md:hidden"> sent</span></span> },
  { id: "dollarsApproved", accessorFn: (r) => r.dollarsApproved, header: "Dollars approved", meta: { align: "right", total: (rows) => money(sum(rows, (r) => r.dollarsApproved)) }, cell: ({ row }) => <span className="whitespace-nowrap">{money(row.original.dollarsApproved)}<span className="md:hidden"> approved</span></span> },
]

export interface QuotesReportProps {
  quotes: readonly QuoteFact[]
  requests: readonly RequestFact[]
  today: string
  /** the first day the range may reach back to: the first request or sent quote; today while there is neither */
  since?: string | null
  onBack?: () => void
}

export function QuotesReport({ quotes, requests, today, since, onBack }: QuotesReportProps) {
  const presets = useMemo(() => rangePresets(today), [today])
  const [choice, setChoice] = useState<RangeChoice>(() => choiceOf(presets, "this-year"))
  const months = useMemo(() => [...quotesByMonth(quotes, choice.range)].reverse(), [quotes, choice])
  const q = quoteTotals(quotes, choice.range)
  const r = requestTotals(requests, choice.range)
  const requestBand = [
    { label: "Received", value: String(r.received), sub: r.waiting ? `${r.waiting} still new` : "All answered", icon: Inbox, subOnPhone: true },
    { label: "Became a quote", value: String(r.quote), icon: FileText },
    { label: "Became a job", value: String(r.job), icon: BriefcaseBusiness },
    { label: "Archived", value: String(r.archived), icon: Archive },
  ]
  const quoteBand = [
    { label: "Quotes sent", value: String(q.sent), sub: `${money(q.dollarsSent)} sent`, icon: Send, subOnPhone: true },
    { label: "Approved", value: String(q.approved), sub: `${money(q.dollarsApproved)} approved. ${q.declined} declined, ${q.waiting} waiting.`, icon: CheckCheck, subOnPhone: true },
    { label: "Conversion rate", value: q.rate === null ? "None sent" : `${q.rate}%`, sub: "Approved over sent", icon: Percent, subOnPhone: true },
    { label: "Days to a decision", value: q.daysToDecide === null ? "None decided" : String(q.daysToDecide), sub: "Average, sent to approved or declined", icon: Timer, subOnPhone: true },
  ]
  return (
    <ReportPage
      title={REPORTS.quotes.name}
      question={REPORTS.quotes.line}
      crumb={reportsCrumb(onBack)}
      range={<DateRangeField presets={presets} value={choice} onChange={setChoice} min={since ?? today} max={today} />}
      counted="A request is counted the day it came in, a quote in the month it was sent. Conversion rate is the quotes approved over the quotes sent."
    >
      <section aria-labelledby="report-requests" className="flex flex-col gap-2">
        <SectionHeading level={2} id="report-requests">Requests</SectionHeading>
        <SummaryBand items={requestBand} />
      </section>
      <section aria-labelledby="report-quotes" className="flex flex-col gap-2">
        <SectionHeading level={2} id="report-quotes">Quotes</SectionHeading>
        <SummaryBand items={quoteBand} />
      </section>
      <DataGrid columns={COLUMNS} card={CARD} data={months} getRowId={(row) => row.key} exportName="quotes-by-month" emptyTitle="No quotes sent in this range" emptyLine="A quote shows here in the month it is sent." />
    </ReportPage>
  )
}
