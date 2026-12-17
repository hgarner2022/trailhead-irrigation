"use client"

import { useMemo, useState } from "react"
import { CalendarClock, Clock, Hourglass, TriangleAlert } from "lucide-react"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { ReportPage } from "@/components/blocks/ReportPage"
import { RowMore } from "@/components/blocks/RowMore"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { TextLink } from "@/components/blocks/TextLink"
import { useToast } from "@/components/blocks/Toast"
import { recordHref } from "@/components/blocks/record-preview-model"
import { money, shortDate } from "@/lib/admin/format"
import { CollectDialog } from "../CustomerDialogs"
import { ReminderDialog } from "../ReminderDialog"
import type { Reach } from "../confirm-copy"
import { AGE_BANDS, bandLabel, bandTotals, owedRows, owedTotals, type AgeBand, type OwedRow } from "./aging"
import { REPORTS, plural, reportsCrumb } from "./report-list"
import { SERVICE_NAME, TOWNS, type UnpaidItem } from "./report-world"

// Who owes us (Jobber's Aged receivables; decision 7, the first report to build for real): everything unpaid as of today, by how late it is.
// The four bands are the summary band, each with its total, and each sets the Age filter. The table is every unpaid invoice AND every complete
// job nobody has invoiced, the latest first and the largest first inside one age. One link a row: the customer's name opens the invoice, or
// the job when there is no invoice; everything else is text. One action in words: Remind for an invoice (once a day: "Reminded today"), Collect
// payment for a job with no invoice; the rest is under More. The total row follows the filters. Pure props; nothing is sent.

const ROW_ACTION = "whitespace-nowrap px-2 type-admin-body"
const CARD: GridCardSlots = { line: ["service", "town"], state: "status", when: ["invoice"], money: "amount", actions: "actions" }
const ICONS = { "not-due": CalendarClock, "1-30": Clock, "31-60": Hourglass, "over-60": TriangleAlert } as const

const reachOf = (r: OwedRow): Reach => ({ first: r.customer.split(" ")[0]!, channel: "text", phone: "(970) 555-0123", email: `${r.customer.split(" ")[0]!.toLowerCase()}@example.com` })
const daysWords = (r: OwedRow) => (r.days > 0 ? plural(r.days, "day") : r.invoice ? "Not due" : "No due day")
const noInvoiceWords = (r: OwedRow) => (r.cardFailed ? "Card failed" : "No invoice")
const sumOf = (rows: object[]) => money((rows as OwedRow[]).reduce((n, r) => n + r.amount, 0))

const statusWords = (r: OwedRow) => (r.days > 0 ? `Past due, ${plural(r.days, "day")}` : r.invoice ? `Invoice sent, due ${shortDate(r.invoice.dueOn)}` : r.cardFailed ? "Failed" : "Unpaid, no invoice")

function Status({ row }: { row: OwedRow }) {
  if (row.days > 0) return <StatusPill status="overdue" label={`Past due, ${plural(row.days, "day")}`} />
  if (row.invoice) return <StatusPill status="bill-sent" label={`Invoice sent, due ${shortDate(row.invoice.dueOn)}`} />
  return row.cardFailed ? <StatusPill status="failed" /> : <StatusPill status="owed" label="Unpaid, no invoice" />
}

function Actions({ row, onRemind, onCollect }: { row: OwedRow; onRemind: (r: OwedRow) => void; onCollect: (r: OwedRow) => void }) {
  if (!row.invoice) {
    return (
      <TextLink weight="medium" className={ROW_ACTION} onClick={() => onCollect(row)}>
        Collect payment
      </TextLink>
    )
  }
  return (
    <span className="flex flex-nowrap items-center justify-end gap-0.5">
      <TextLink weight="medium" className={ROW_ACTION} disabled={row.invoice.remindedToday} onClick={() => onRemind(row)}>
        {row.invoice.remindedToday ? "Reminded today" : "Remind"}
      </TextLink>
      <RowMore label={`More for ${row.invoice.number}`} items={[{ label: "Collect payment", onSelect: () => onCollect(row) }]} />
    </span>
  )
}

export interface WhoOwesUsReportProps {
  unpaid: readonly UnpaidItem[]
  today: string
  /** the Age chips set on first render (a story, or a link from the Reports home's Past due figure) */
  initialBands?: readonly AgeBand[]
  onBack?: () => void
}

export function WhoOwesUsReport({ unpaid, today, initialBands = [], onBack }: WhoOwesUsReportProps) {
  const toast = useToast()
  const [preset, setPreset] = useState<{ key: string; bands: readonly AgeBand[] }>({ key: "all", bands: initialBands })
  const [remind, setRemind] = useState<OwedRow | null>(null)
  const [collect, setCollect] = useState<OwedRow | null>(null)
  const rows = useMemo(() => owedRows(unpaid, today), [unpaid, today])
  const bands = bandTotals(rows)
  const totals = owedTotals(rows)

  const columns = useMemo<GridColumnDef<OwedRow>[]>(
    () => [
      { id: "customer", accessorFn: (r) => `${r.customer} ${r.street} ${r.invoice?.number ?? ""}`, header: "Customer", meta: { href: (r) => ((r as OwedRow).invoice ? recordHref.invoice((r as OwedRow).invoice!.id) : recordHref.job((r as OwedRow).jobId)), csv: (r) => (r as OwedRow).customer }, cell: ({ row: { original: r } }) => <span className="whitespace-nowrap">{r.customer}</span> },
      { id: "invoice", accessorFn: (r) => r.invoice?.number ?? "", header: "Invoice", meta: { csv: (r) => (r as OwedRow).invoice?.number ?? noInvoiceWords(r as OwedRow) }, cell: ({ row: { original: r } }) => (r.invoice ? <span className="whitespace-nowrap">{r.invoice.number}</span> : <span className={r.cardFailed ? "whitespace-nowrap text-destructive" : "whitespace-nowrap text-muted-foreground"}>{noInvoiceWords(r)}</span>) },
      { id: "service", accessorFn: (r) => SERVICE_NAME[r.service], header: "Service" },
      { id: "town", accessorFn: (r) => r.town, header: "Town" },
      { id: "due", accessorFn: (r) => r.invoice?.dueOn ?? "", header: "Due", sortUndefined: "last", meta: { csv: (r) => (r as OwedRow).invoice?.dueOn ?? "" }, cell: ({ row: { original: r } }) => (r.invoice ? <span className="whitespace-nowrap">{shortDate(r.invoice.dueOn)}</span> : <span className="sr-only">No due day</span>) },
      { id: "days", accessorFn: (r) => r.days, header: "Days past due", meta: { align: "right", csv: (r) => String((r as OwedRow).days) }, cell: ({ row: { original: r } }) => <span className={r.days > 0 ? "whitespace-nowrap font-medium text-destructive" : "whitespace-nowrap text-muted-foreground"}>{daysWords(r)}</span> },
      { id: "amount", accessorFn: (r) => r.amount, header: "Amount", meta: { align: "right", csv: (r) => String((r as OwedRow).amount), total: sumOf }, cell: ({ row: { original: r } }) => money(r.amount) },
      { id: "band", accessorFn: (r) => r.band, header: "Age", meta: { csv: (r) => bandLabel((r as OwedRow).band) }, cell: ({ row: { original: r } }) => bandLabel(r.band) },
      { id: "status", accessorFn: statusWords, header: "Status", enableSorting: false, cell: ({ row: { original: r } }) => <Status row={r} /> },
      { id: "actions", enableSorting: false, enableHiding: false, header: () => <span className="sr-only">Buttons</span>, cell: ({ row: { original: r } }) => <Actions row={r} onRemind={setRemind} onCollect={setCollect} /> },
    ],
    [],
  )

  const band = AGE_BANDS.map(({ key, label }) => {
    const b = bands[key]
    const jobs = b.count - b.invoices
    const sub = b.count === 0 ? "None" : [b.invoices ? plural(b.invoices, "invoice") : null, jobs ? `${plural(jobs, "job")} with no invoice` : null].filter(Boolean).join(", ")
    return { label, value: money(b.total), sub, icon: ICONS[key], tone: key !== "not-due" && b.count > 0 ? ("alert" as const) : ("plain" as const), subOnPhone: true, ...(b.count > 0 ? { onClick: () => setPreset({ key, bands: [key] }) } : {}) }
  })

  return (
    <ReportPage
      title={REPORTS["who-owes-us"].name}
      question={rows.length ? `${money(totals.unpaid.total)} unpaid. ${money(totals.pastDue.total)} of it is past due.` : "Nothing is unpaid."}
      crumb={reportsCrumb(onBack)}
      counted={`As of today, ${shortDate(today)}. An invoice is past due from the day after its due day. A complete job with no invoice has no due day.`}
    >
      <SummaryBand items={band} />
      <DataGrid
        key={preset.key}
        columns={columns}
        card={CARD}
        data={rows}
        getRowId={(r) => r.id}
        search={{ column: "customer", placeholder: "Search by name or number" }}
        filters={[
          { column: "band", label: "Age", options: AGE_BANDS.map((b) => ({ value: b.key, label: b.label })) },
          { column: "town", label: "Town", options: TOWNS.map((t) => ({ value: t, label: t })) },
        ]}
        defaultFilters={preset.bands.length ? [{ column: "band", values: [...preset.bands] }] : []}
        hiddenColumns={["band", "status"]}
        rowOpens
        exportName="who-owes-us"
        noMatchTitle="Nothing unpaid matches."
        emptyTitle="Nothing is unpaid"
        emptyLine="An invoice that is out, or a complete job that is not paid, shows here."
      />
      {remind?.invoice && <ReminderDialog who={reachOf(remind)} invoice={{ number: remind.invoice.number, amount: money(remind.amount), service: SERVICE_NAME[remind.service].toLowerCase(), dueOn: shortDate(remind.invoice.dueOn), pastDue: remind.days > 0 }} onClose={() => setRemind(null)} onSend={() => toast(`Reminder texted to ${remind.customer.split(" ")[0]}`)} />}
      {collect && <CollectDialog who={reachOf(collect)} amount={collect.amount} card={collect.cardFailed ? { brand: "Visa", last4: "4242" } : undefined} invoice={collect.invoice ? { number: collect.invoice.number, jobName: SERVICE_NAME[collect.service], amount: money(collect.amount) } : undefined} onClose={() => setCollect(null)} />}
    </ReportPage>
  )
}
