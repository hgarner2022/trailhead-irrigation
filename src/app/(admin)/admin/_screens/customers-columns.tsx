import { Button } from "@/components/ui/button"
import { MoneyCell } from "@/components/blocks/MoneyCell"
import { StatusPill } from "@/components/blocks/StatusPill"
import { DoNotServiceTag } from "@/components/blocks/DoNotServiceTag"
import type { GridColumnDef } from "@/components/blocks/data-grid-table"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { money } from "@/lib/admin/format"
import { CUSTOMER_STATUS_WORDS } from "@/lib/customers/status"
import { customerUrl } from "@/lib/admin/links"
import { STATUS_PILL } from "./design/customer-status-fixtures"
import type { CustomerRow } from "./customers-model"

// The Customers list's columns, in the order of the reviewed prototype (the walkthrough's Customers step): the customer (the row's one link), Status, Property,
// Next visit, Unpaid, Season Pass and the row's New job. A tech's list has no Unpaid (a tech sees no money of a customer).

export interface CustomerColumnOptions {
  /** the row's New job; left out (no column) for a caller who may not make one */
  onNewJob?: (row: CustomerRow) => void
  /** false for a tech: the Unpaid column is left out */
  showUnpaid?: boolean
}

export function customerColumns({ onNewJob, showUnpaid = true }: CustomerColumnOptions = {}): GridColumnDef<CustomerRow>[] {
  const unpaid: GridColumnDef<CustomerRow> = {
    id: "unpaid",
    accessorKey: "unpaid",
    header: "Unpaid",
    cell: ({ row }) => <MoneyCell end text={row.original.unpaid ? money(row.original.unpaid) : null} />,
    meta: { align: "right", csv: (r) => String((r as CustomerRow).unpaid) },
  }
  const newJob: GridColumnDef<CustomerRow> = {
    id: "newjob",
    header: () => <span className="sr-only">Actions</span>,
    enableSorting: false,
    cell: ({ row }) => (
      <Button type="button" variant="outline" size="sm" aria-label={`New job for ${row.original.name}`} onClick={() => onNewJob?.(row.original)}>
        New job
      </Button>
    ),
  }
  return [
    { id: "name", accessorFn: (r) => `${r.name} ${r.places}`, header: "Customer", cell: ({ row }) => (row.original.dns ? <span className="inline-flex items-center gap-2">{row.original.name}<DoNotServiceTag size="sm" reason={row.original.dns.reason} /></span> : row.original.name), meta: { href: (r) => customerUrl((r as CustomerRow).id), csv: (r) => (r as CustomerRow).name } },
    {
      id: "status",
      accessorFn: (r) => r.status,
      header: "Status",
      cell: ({ row }) => <StatusPill status={STATUS_PILL[row.original.status].status} label={STATUS_PILL[row.original.status].label} />,
      meta: { csv: (r) => CUSTOMER_STATUS_WORDS[(r as CustomerRow).status] },
    },
    // while the list is searched by street, the property the search named (a customer may have several)
    { id: "property", accessorKey: "property", header: "Property", cell: ({ row, table }) => row.original.propertyFor(String(table.getColumn("name")?.getFilterValue() ?? "")) },
    { id: "next", accessorFn: (r) => r.nextKey, header: "Next visit", sortUndefined: "last", cell: ({ row }) => row.original.next, meta: { csv: (r) => (r as CustomerRow).next } },
    ...(showUnpaid ? [unpaid] : []),
    {
      id: "pass",
      accessorFn: (r) => (r.passSeason ? `Season Pass ${r.passSeason}` : undefined),
      header: "Season Pass",
      cell: ({ row }) => (row.original.passSeason ? <StatusPill status="active" label={`Season Pass ${row.original.passSeason}`} /> : null),
      meta: { csv: (r) => ((r as CustomerRow).passSeason ? `Season Pass ${(r as CustomerRow).passSeason}` : "") },
    },
    ...(onNewJob ? [newJob] : []),
  ]
}

/** Customers on a phone, as the prototype's: the name, the property, the status, the next visit, and what is unpaid at the right. */
export const customerCard: GridCardSlots = { title: "name", line: ["property"], state: "status", when: ["next"], money: "unpaid" }
