"use client"

import { cn } from "@/lib/utils"
import { useMemo, useState } from "react"
import { useBulkRemove } from "@/components/blocks/BulkRemove"
import { DataGrid } from "@/components/blocks/DataGrid"
import { PageHeader } from "@/components/blocks/PageHeader"
import { Button } from "@/components/ui/button"
import type { AdminData } from "@/lib/admin/types"
import { CUSTOMER_STATUS_WORDS } from "@/lib/customers/status"
import { NewJob, NewJobButton } from "./NewJob"
import { RecordHost, useOpenRecord } from "./RecordHost"
import { initialRecord } from "@/lib/admin/record-url"
import type { JobActions } from "./job-actions-types"
import type { VisitActions } from "./visit-actions-types"
import { customerColumns, customerCard } from "./customers-columns"
import { customerRows, customersContext, type CustomerRow } from "./customers-model"

// The Customers list is the reviewed prototype's (the walkthrough's Customers step) on the real data: Customer (the row's one link), Status, Property,
// Next visit, Unpaid, Season Pass and the row's New job; one filter, Status, opening on Active, New and Past customer. The status is the rule the customer's
// page reads (`customerFactsOf`), so a row and its page agree. An archived customer is hidden until "Show archived" is pressed (Cmd+K still finds them), and a
// customer marked Do not service carries the red tag beside the name (Dec 16 2026). Client because the New job sheet and Show archived are state; the route's
// page.tsx supplies `data` and `today`.

export interface CustomersScreenProps {
  data: AdminData
  /** ISO datetime; a visit on or after this day is ahead */
  today: string
  /** the customer open on first render; for the catalog, since the prototype has no URL state */
  defaultSelectedId?: string
  /** the job open on first render (`?job=`), when the address holds one */
  defaultJobId?: string
  /** the visit open on first render (`?visit=`), when the address holds one */
  defaultVisitId?: string
  /** a tech reads the customers and changes nothing */
  readOnly?: boolean
  /** a tech sees no money of a customer: no Unpaid column */
  tech?: boolean
  /** the visit panel and New job; server actions in the app */
  visitActions?: VisitActions
  /** the job panel, for a job opened from a customer */
  jobActions?: JobActions
  /** bulk archive and delete, the office's: without it the list has no checkboxes */
  bulk?: CustomerBulk
}

export interface CustomerBulk {
  /** customers with open work, by id: they are not archived */
  openWork: string[]
  /** customers with nothing yet, by id: the only ones deleted (`deletableCustomerIds`) */
  deletable: string[]
  archive: (ids: string[]) => Promise<{ ok: true } | { ok: false; message: string }>
  delete: (ids: string[]) => Promise<{ ok: true } | { ok: false; message: string }>
}

const STATUS_OPTIONS = (["active", "new", "past", "archived"] as const).map((value) => ({ value, label: CUSTOMER_STATUS_WORDS[value] }))
const FILTERS = [{ column: "status", label: "Status", options: STATUS_OPTIONS }]
const SHOWN_BY_DEFAULT = ["active", "new", "past"]

interface GridProps {
  rows: CustomerRow[]
  data: AdminData
  today: string
  readOnly: boolean
  tech: boolean
  /** "Show archived" is pressed: the Status filter opens on every status */
  showArchived: boolean
  visitActions?: VisitActions
  bulk?: CustomersScreenProps["bulk"]
}

function Grid({ rows, data, today, readOnly, tech, showArchived, visitActions, bulk }: GridProps) {
  // a client copied from Jobber is not one of our customers, so there is nothing of ours to archive or delete
  const ours = useMemo(() => new Set(data.clients.filter((c) => c.app).map((c) => c.id)), [data.clients])
  const remove = useBulkRemove<CustomerRow>({
    noun: ["customer", "customers"],
    ...(bulk
      ? {
          onArchive: (picked: CustomerRow[]) => bulk.archive(picked.map((r) => r.id)),
          onDelete: (picked: CustomerRow[]) => bulk.delete(picked.map((r) => r.id)),
          archiveStays: (r: CustomerRow) => (!ours.has(r.id) ? "Only in Jobber" : r.status === "archived" ? "Already archived" : bulk.openWork.includes(r.id) ? "Has open work" : undefined),
          deleteStays: (r: CustomerRow) => (!ours.has(r.id) ? "Only in Jobber" : bulk.deletable.includes(r.id) ? undefined : "Has records"),
        }
      : {}),
  })
  const host = useOpenRecord()
  // one New job sheet for the whole list, opened for the row's customer (a new key each time so it starts empty)
  const [sheet, setSheet] = useState<{ customerId: string; key: number } | null>(null)
  const [open, setOpen] = useState(false)
  const columns = useMemo(
    () =>
      customerColumns({
        showUnpaid: !tech,
        ...(readOnly
          ? {}
          : {
              onNewJob: (row: CustomerRow) => {
                setSheet((s) => ({ customerId: row.id, key: (s?.key ?? 0) + 1 }))
                setOpen(true)
              },
            }),
      }),
    [readOnly, tech],
  )
  return (
    <>
      <DataGrid
        key={String(showArchived)}
        columns={columns}
        card={customerCard}
        bulkActions={remove.actions}
        data={rows}
        getRowId={(r) => r.id}
        search={{ column: "name", placeholder: "Search by name or street" }}
        filters={FILTERS}
        defaultFilters={showArchived ? [] : [{ column: "status", values: SHOWN_BY_DEFAULT }]}
        onOpen={(row) => host?.open("customer", row.id)}
        rowOpens
        pageSize={50}
        noMatchTitle="No customers match."
        emptyTitle="No customers yet"
        emptyLine="Customers appear as they book or as you add them."
      />
      {remove.dialog}
      {sheet && <NewJob key={sheet.key} data={data} today={today} open={open} onOpenChange={setOpen} customerId={sheet.customerId} actions={visitActions} />}
    </>
  )
}

export function CustomersScreen({ data, today, defaultSelectedId, defaultJobId, defaultVisitId, readOnly = false, tech = false, visitActions, jobActions, bulk }: CustomersScreenProps) {
  const rows = useMemo(() => customerRows(data, today, { tech }), [data, today, tech])
  const [showArchived, setShowArchived] = useState(false)
  const counted = useMemo(() => rows.filter((r) => showArchived || r.status !== "archived"), [rows, showArchived])
  return (
    <div data-slot="customers-screen">
      <RecordHost data={data} today={today} readOnly={readOnly} visitActions={visitActions} jobActions={jobActions} initial={initialRecord({ customerId: defaultSelectedId, jobId: defaultJobId, visitId: defaultVisitId })}>
        <PageHeader
          title="Customers"
          context={customersContext(counted)}
          actions={
            <>
              {/* pressed is the outline with the stone fill, never a second filled button beside New job */}
              <Button type="button" variant="outline" className={cn(showArchived && "bg-stone")} aria-pressed={showArchived} onClick={() => setShowArchived((v) => !v)}>
                Show archived
              </Button>
              {!readOnly && <NewJobButton data={data} today={today} actions={visitActions} />}
            </>
          }
        />
        <Grid rows={rows} data={data} today={today} readOnly={readOnly} tech={tech} showArchived={showArchived} visitActions={visitActions} bulk={bulk} />
      </RecordHost>
    </div>
  )
}
