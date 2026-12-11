"use client"

import { useMemo, useState } from "react"
import { DataGrid } from "@/components/blocks/DataGrid"
import { PageHeader } from "@/components/blocks/PageHeader"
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
// page reads (`customerFactsOf`), so a row and its page agree. Archive and Do not service have no backend yet, so there is no Archived option, no
// "Show archived" and no mark. Client because the New job sheet is state; the route's page.tsx supplies `data` and `today`.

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
}

const STATUS_OPTIONS = (["active", "new", "past"] as const).map((value) => ({ value, label: CUSTOMER_STATUS_WORDS[value] }))
const FILTERS = [{ column: "status", label: "Status", options: STATUS_OPTIONS }]
const DEFAULT_FILTERS = [{ column: "status", values: ["active", "new", "past"] }]

interface GridProps {
  rows: CustomerRow[]
  data: AdminData
  today: string
  readOnly: boolean
  tech: boolean
  visitActions?: VisitActions
}

function Grid({ rows, data, today, readOnly, tech, visitActions }: GridProps) {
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
        columns={columns}
        card={customerCard}
        data={rows}
        getRowId={(r) => r.id}
        search={{ column: "name", placeholder: "Search by name or street" }}
        filters={FILTERS}
        defaultFilters={DEFAULT_FILTERS}
        onOpen={(row) => host?.open("customer", row.id)}
        rowOpens
        pageSize={50}
        noMatchTitle="No customers match."
        emptyTitle="No customers yet"
        emptyLine="Customers appear as they book or as you add them."
      />
      {sheet && <NewJob key={sheet.key} data={data} today={today} open={open} onOpenChange={setOpen} customerId={sheet.customerId} actions={visitActions} />}
    </>
  )
}

export function CustomersScreen({ data, today, defaultSelectedId, defaultJobId, defaultVisitId, readOnly = false, tech = false, visitActions, jobActions }: CustomersScreenProps) {
  const rows = useMemo(() => customerRows(data, today, { tech }), [data, today, tech])
  return (
    <div data-slot="customers-screen">
      <RecordHost data={data} today={today} readOnly={readOnly} visitActions={visitActions} jobActions={jobActions} initial={initialRecord({ customerId: defaultSelectedId, jobId: defaultJobId, visitId: defaultVisitId })}>
        <PageHeader title="Customers" context={customersContext(rows)} actions={!readOnly && <NewJobButton data={data} today={today} actions={visitActions} />} />
        <Grid rows={rows} data={data} today={today} readOnly={readOnly} tech={tech} visitActions={visitActions} />
      </RecordHost>
    </div>
  )
}
