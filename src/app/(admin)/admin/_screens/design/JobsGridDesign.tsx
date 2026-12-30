"use client"

import { useMemo } from "react"
import { Button } from "@/components/ui/button"
import { ViewTabs, inOrder, useListViews, type ListView } from "@/components/blocks/ListViews"
import { JOB_COLUMN_ORDER, JOB_VIEWS } from "../list-view-sets"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { recordHref } from "@/components/blocks/record-preview-model"
import { MoneyCell } from "@/components/blocks/MoneyCell"
import { PageHeader } from "@/components/blocks/PageHeader"
import { StatusPill } from "@/components/blocks/StatusPill"
import { money } from "@/lib/admin/format"
import { GRID_BILLING_OPTIONS, GRID_STATUS_OPTIONS, GRID_TONE, GRID_WORDS, SERVICE_OPTIONS, WHO_OPTIONS, type GridJob } from "./job-grid-words"

export * from "./job-grid-words"

// The Jobs grid with the column the design proposes: Billing in place of Money (docs/plans/2026-11-19-job-object-design.md). One row per job:
// Job, Customer (with the street under the name), Status, Visits, Total, Billing, Next. Billing is the money word of the job from `words.ts`
// ("Invoice sent, due Nov 26", "Past due since Nov 11", "$145 unpaid", "Paid, Venmo") and is empty while nothing is due. The Job filter lists
// the services. The job's name is the row's one link and the whole row opens the job page; nothing else in a row is a link. Pure props.

/** The customer in a row that is not the customer's own: plain text (the row's one link is the job), with the street as a quiet second line. */
const CustomerCell = ({ name, street }: { name: string; street: string }) => (
  <span className="block leading-tight">
    <span className="block">{name}</span>
    {street && <span className="block type-ui-fine text-muted-foreground">{street}</span>}
  </span>
)

// One link a row (Hannah, Nov 25 2026): the first cell is the job's own name and opens the job, and the whole row opens it too. The customer, the street and the person are plain text.
export const jobGridColumns: GridColumnDef<GridJob>[] = [
  { id: "name", accessorFn: (r) => r.search ?? `${r.title} ${r.name} ${r.property}`, header: "Job", cell: ({ row }) => row.original.title, meta: { href: (r) => recordHref.job((r as GridJob).id), csv: (r) => (r as GridJob).title } },
  { id: "customer", accessorKey: "name", header: "Customer", cell: ({ row }) => <CustomerCell name={row.original.name} street={row.original.property} /> },
  /** the service, for the Job filter; the first column already says it, so it is not shown */
  { id: "service", accessorKey: "service", header: "Service" },
  { id: "stage", accessorKey: "stage", header: "Status", cell: ({ row }) => <StatusPill status={GRID_TONE[row.original.stage]} label={GRID_WORDS[row.original.stage]} data-pill="work" />, meta: { csv: (r) => GRID_WORDS[(r as GridJob).stage] } },
  { id: "who", accessorKey: "who", header: "Who" },
  { id: "visits", accessorKey: "visits", header: "Visits" },
  { id: "total", accessorKey: "total", header: "Total", cell: ({ row }) => (row.original.stage === "cancelled" ? null : <MoneyCell end text={money(row.original.total)} />), meta: { align: "right", csv: (r) => String((r as GridJob).total) } },
  { id: "billing", accessorFn: (r) => r.billingState ?? "", header: "Billing", cell: ({ row }) => <MoneyCell text={row.original.billing || null} tone={row.original.billingState === "overdue" ? "past-due" : "plain"} />, meta: { csv: (r) => (r as GridJob).billing } },
  { id: "next", accessorFn: (r) => r.nextSort ?? r.next, header: "Next", cell: ({ row }) => row.original.next, meta: { csv: (r) => (r as GridJob).next } },
]

/** On a phone: the job, the customer and the street, where it stands, the next day, and the billing word at the right. */
export const jobGridCard: GridCardSlots = { title: "name", line: ["customer"], state: "stage", when: ["next"], money: "billing" }
/** columns that are there to filter by, not to read */
export const JOB_GRID_HIDDEN = ["who", "service"]


export interface JobsGridProps {
  rows: GridJob[]
  defaultFilters?: { column: string; values: string[] }[]
  /** opens a job from the link in the first column and from a click on the row; without it the first column is the link to the job's page */
  onOpen?: (row: GridJob) => void
  /** the filters' entries: the prototype's own when not given */
  statusOptions?: { value: string; label: string }[]
  whoOptions?: { value: string; label: string }[]
  billingOptions?: { value: string; label: string }[]
  serviceOptions?: { value: string; label: string }[]
}

const withoutHref = (columns: GridColumnDef<GridJob>[]): GridColumnDef<GridJob>[] => columns.map((c) => (c.meta?.href ? { ...c, meta: { ...c.meta, href: undefined } } : c))
const OPENED_COLUMNS = withoutHref(jobGridColumns)

/** The grid alone: what the prototype's Jobs list and the live one both draw. */
export function JobsGrid({ rows, defaultFilters, onOpen, statusOptions = GRID_STATUS_OPTIONS, whoOptions = WHO_OPTIONS, billingOptions = GRID_BILLING_OPTIONS, serviceOptions = SERVICE_OPTIONS }: JobsGridProps) {
  // a link with a filter (`?money=`, `?status=`, `?kind=`) may ask for finished work, so it opens on All
  const shown = useListViews(rows, JOB_VIEWS as ListView<GridJob>[], defaultFilters?.length ? "all" : undefined)
  const base = onOpen ? OPENED_COLUMNS : jobGridColumns
  const columns = useMemo(() => inOrder(base, JOB_COLUMN_ORDER), [base])
  const viewEmpty = rows.length > 0
  return (
    <div className="flex flex-col gap-3">
    <ViewTabs tabs={shown.tabs} value={shown.view} onChange={shown.setView} />
    <DataGrid
      columns={columns}
      card={jobGridCard}
      data={shown.data}
      getRowId={(r) => r.id}
      search={{ column: "name", placeholder: "Search by name or street" }}
      filters={[
        { column: "stage", label: "Status", options: statusOptions },
        { column: "who", label: "Who", options: whoOptions },
        { column: "billing", label: "Billing", options: billingOptions },
        { column: "service", label: "Job", options: serviceOptions },
      ]}
      defaultFilters={defaultFilters}
      hiddenColumns={JOB_GRID_HIDDEN}
      onOpen={onOpen}
      rowOpens
      exportName="jobs"
      pageSize={25}
      noMatchTitle="No jobs match."
      emptyTitle={viewEmpty ? "No jobs match." : "No jobs yet"}
      emptyLine={viewEmpty ? "" : "Jobs appear here as passes are sold and work is booked. Add one with New job."}
    />
    </div>
  )
}

export type JobsGridDesignProps = Pick<JobsGridProps, "rows" | "defaultFilters">

export function JobsGridDesign({ rows, defaultFilters }: JobsGridDesignProps) {
  const out = rows.filter((r) => r.billingState === "bill-sent" || r.billingState === "overdue").length
  return (
    <div data-slot="jobs-grid-design">
      <PageHeader title="Jobs" context={rows.length ? `${rows.length} jobs. ${out} invoices out.` : "No jobs yet."} actions={<Button type="button">New job</Button>} />
      <JobsGrid rows={rows} defaultFilters={defaultFilters} />
    </div>
  )
}
