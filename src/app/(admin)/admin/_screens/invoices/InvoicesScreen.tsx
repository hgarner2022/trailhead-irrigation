"use client"

import { ViewTabs, useListViews, type ListView } from "@/components/blocks/ListViews"
import { INVOICE_VIEWS } from "../list-view-sets"
import { useMemo, useState } from "react"
import { CircleDollarSign, Clock, Receipt, Send } from "lucide-react"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { PageHeader } from "@/components/blocks/PageHeader"
import { RowMore } from "@/components/blocks/RowMore"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { TextLink } from "@/components/blocks/TextLink"
import { ToastProvider } from "@/components/blocks/Toast"
import { money, shortDate } from "@/lib/admin/format"
import { CustomerText } from "../design/RecordChips"
import { CollectInvoice, ReminderConfirm } from "./InvoiceDialogs"
import type { InvoiceActions, InvoiceContact } from "./invoice-actions-types"
import { INVOICE_PILL, INVOICE_STATUSES, isOut, listContext, plural, type InvoiceRow, type InvoiceTotals } from "./invoices-model"

// Invoices, the primary nav item (docs/plans/2026-11-19-job-object-design.md), on real data and in the shape of the prototype's list
// (`design/InvoicesPage.tsx`): a summary band (Unpaid, Past due, Sent this month, Paid this month; a tile with something in it sets the Status filter),
// then one `DataGrid` with its one toolbar row (Status and Who as chips, search by number, name or street), past due first. One link a row: the
// invoice's number, and the whole row opens the invoice; the customer and the job are plain text. A row shows ONE action, Remind, while the invoice
// is out (and the person may send one); Collect payment is under its More. Remind confirms with the exact effect, Collect payment opens "How is this
// paid?"; a result is a toast.

/** a row action: a quiet text link that never wraps (Remind) */
const ROW_ACTION = "whitespace-nowrap px-2 type-admin-body"
const CARD: GridCardSlots = { line: ["customer", "jobName"], state: "status", when: ["datesText"], money: "amount", actions: "actions" }

type Preset = { key: string; filters: { column: string; values: string[] }[] }
const href = (id: string) => `/admin/invoices/${encodeURIComponent(id)}`

export interface InvoicesScreenProps {
  rows: InvoiceRow[]
  totals: InvoiceTotals
  /** "November": the month the Sent and Paid tiles speak of */
  monthName: string
  actions: InvoiceActions
  /** how to reach each customer who owes, for the words of a confirmation; a customer with none shown reads "the customer" */
  contacts?: Record<string, InvoiceContact>
  /** a tech sends no reminder (the API holds Remind to the office) */
  canRemind?: boolean
  /** filter chips set on first render (an address like `?status=past-due`) */
  initialFilters?: { column: string; values: string[] }[]
}

export function InvoicesScreen({ rows, totals, monthName, actions, contacts = {}, canRemind = true, initialFilters = [] }: InvoicesScreenProps) {
  const [preset, setPreset] = useState<Preset>({ key: "all", filters: initialFilters })
  // the API's order (past due first) holds in every view; an address with `?status=` may ask for any of them, so it opens on All
  const shown = useListViews(rows, INVOICE_VIEWS as ListView<InvoiceRow>[], initialFilters.length ? "all" : undefined)
  const [remind, setRemind] = useState<InvoiceRow | null>(null)
  const [collect, setCollect] = useState<InvoiceRow | null>(null)
  const people = [...new Set(rows.flatMap((r) => (r.who ? [r.who] : [])))].sort().map((w) => ({ value: w, label: w }))

  const columns = useMemo<GridColumnDef<InvoiceRow>[]>(
    () => [
      {
        id: "number",
        accessorFn: (r) => `${r.number} ${r.customerName} ${r.street ?? ""}`,
        header: "Invoice",
        meta: { href: (r) => href((r as InvoiceRow).id), csv: (r) => (r as InvoiceRow).number },
        cell: ({ row: { original: r } }) => <span className="whitespace-nowrap">{r.number}</span>,
      },
      { id: "customer", accessorFn: (r) => r.customerName, header: "Customer", cell: ({ row: { original: r } }) => <CustomerText name={r.customerName} doNotService={r.doNotService} /> },
      { id: "jobName", accessorFn: (r) => r.jobName, header: "Job" },
      { id: "amount", accessorFn: (r) => r.amount, header: "Amount", meta: { align: "right", csv: (r) => String((r as InvoiceRow).amount) }, cell: ({ row: { original: r } }) => money(r.amount) },
      { id: "datesText", accessorFn: (r) => `Sent ${shortDate(r.sentOn)}, due ${shortDate(r.dueOn)}`, header: "Sent and due" },
      { id: "due", accessorFn: (r) => r.dueOn, header: "Due", cell: ({ row: { original: r } }) => shortDate(r.dueOn) },
      { id: "status", accessorFn: (r) => r.status, header: "Status", meta: { csv: (r) => INVOICE_PILL[(r as InvoiceRow).status].label }, cell: ({ row: { original: r } }) => <StatusPill status={INVOICE_PILL[r.status].pill} label={INVOICE_PILL[r.status].label} /> },
      { id: "who", accessorFn: (r) => r.who ?? "No one yet", header: "Who" },
      {
        id: "actions",
        enableSorting: false,
        enableHiding: false,
        header: () => <span className="sr-only">Buttons</span>,
        cell: ({ row: { original: r } }) =>
          isOut(r.status) ? (
            <span className="flex flex-nowrap items-center justify-end gap-0.5">
              {canRemind && (
                <TextLink weight="medium" className={ROW_ACTION} disabled={r.remindedToday} onClick={() => setRemind(r)}>
                  {r.remindedToday ? "Reminded today" : "Remind"}
                </TextLink>
              )}
              <RowMore label={`More for ${r.number}`} items={[{ label: "Collect payment", onSelect: () => setCollect(r) }]} />
            </span>
          ) : null,
      },
    ],
    [canRemind],
  )

  const tile = (label: string, value: string, sub: string, icon: typeof Receipt, key: string, values: string[] | null, any: boolean, alert = false) => ({
    label,
    value,
    sub,
    icon,
    tone: alert && any ? ("alert" as const) : ("plain" as const),
    ...(any ? { onClick: () => {
          shown.setView(key)
          setPreset({ key, filters: [] })
        } } : {}),
  })
  const band = [
    tile("Unpaid", money(totals.unpaid.total), `${plural(totals.unpaid.count)} out`, Receipt, "unpaid", ["sent", "past-due"], totals.unpaid.count > 0),
    tile("Past due", money(totals.pastDue.total), totals.pastDue.count ? plural(totals.pastDue.count) : "Nothing past due", Clock, "past-due", ["past-due"], totals.pastDue.count > 0, true),
    tile("Sent this month", money(totals.sentThisMonth.total), `${plural(totals.sentThisMonth.count)} in ${monthName}`, Send, "sent-month", null, false),
    tile("Paid this month", money(totals.paidThisMonth.total), `${plural(totals.paidThisMonth.count)} paid`, CircleDollarSign, "paid", ["paid"], totals.paidThisMonth.count > 0),
  ]

  return (
    <div data-slot="invoices-page" className="flex flex-col gap-4">
      <PageHeader title="Invoices" context={listContext(rows, totals)} />
      <SummaryBand items={band} />
      <ViewTabs tabs={shown.tabs} value={shown.view} onChange={shown.setView} />
      <DataGrid
        key={preset.key}
        columns={columns}
        card={CARD}
        data={shown.data}
        getRowId={(r) => r.id}
        search={{ column: "number", placeholder: "Search by number or name" }}
        filters={[
          { column: "status", label: "Status", options: INVOICE_STATUSES.map((s) => ({ value: s, label: INVOICE_PILL[s].label })) },
          { column: "who", label: "Who", options: people },
        ]}
        defaultFilters={preset.filters}
        hiddenColumns={["datesText", "who"]}
        rowOpens
        exportName="invoices"
        pageSize={25}
        noMatchTitle="No invoices match."
        emptyTitle={rows.length ? "No invoices match." : "No invoices yet"}
        emptyLine={rows.length ? "" : "An invoice shows here when a done job is sent to be paid."}
      />
      {remind && <ReminderConfirm contact={contacts[remind.customerId]} invoice={{ id: remind.id, number: remind.number }} actions={actions} onClose={() => setRemind(null)} />}
      {collect && <CollectInvoice contact={contacts[collect.customerId]} invoice={{ id: collect.id, jobId: collect.jobId, number: collect.number, jobName: collect.jobName, unpaid: collect.balance }} actions={actions} onClose={() => setCollect(null)} />}
    </div>
  )
}

/** The list inside its own toast provider, for a story or a page rendered outside the admin shell. */
export function InvoicesScreenStandalone(props: InvoicesScreenProps) {
  return (
    <ToastProvider>
      <InvoicesScreen {...props} />
    </ToastProvider>
  )
}
