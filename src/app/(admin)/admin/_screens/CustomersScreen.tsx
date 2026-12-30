"use client"

import { useMemo, useState } from "react"
import { DataGrid } from "@/components/blocks/DataGrid"
import { ViewTabs, useListViews, type ListView } from "@/components/blocks/ListViews"
import { CUSTOMER_VIEWS } from "./list-view-sets"
import { PageHeader } from "@/components/blocks/PageHeader"
import type { AdminData } from "@/lib/admin/types"
import { NewJob, NewJobButton } from "./NewJob"
import { RecordHost, useOpenRecord } from "./RecordHost"
import { initialRecord } from "@/lib/admin/record-url"
import type { JobActions } from "./job-actions-types"
import type { VisitActions } from "./visit-actions-types"
import { customerColumns, customerCard } from "./customers-columns"
import { customerRows, customersContext, type CustomerRow } from "./customers-model"

// The Customers list is the reviewed prototype's (the walkthrough's Customers step) on the real data: Customer (the row's one link), Status, Property,
// Next visit, Unpaid, Season Pass and the row's New job. Views over the list (`list-view-sets.ts`): Current opens (Active, New and Past customer),
// Archived is its own view, and each reads A to Z. The status is the rule the customer's page reads (`customerFactsOf`), so a row and its page agree.
// A customer marked Do not service carries the red tag beside the name. The route's page.tsx supplies `data` and `today`.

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

interface GridProps {
  rows: CustomerRow[]
  data: AdminData
  today: string
  readOnly: boolean
  tech: boolean
  visitActions?: VisitActions
}

function Grid({ rows, data, today, readOnly, tech, visitActions }: GridProps) {
  const shown = useListViews(rows, CUSTOMER_VIEWS as ListView<CustomerRow>[])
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
      <div className="mb-3">
        <ViewTabs tabs={shown.tabs} value={shown.view} onChange={shown.setView} />
      </div>
      <DataGrid
        columns={columns}
        card={customerCard}
        data={shown.data}
        getRowId={(r) => r.id}
        search={{ column: "name", placeholder: "Search by name or street" }}
        onOpen={(row) => host?.open("customer", row.id)}
        rowOpens
        pageSize={50}
        noMatchTitle="No customers match."
        emptyTitle={rows.length ? "No customers match." : "No customers yet"}
        emptyLine={rows.length ? "" : "Customers appear as they book or as you add them."}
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
        <PageHeader
          title="Customers"
          context={customersContext(rows.filter((r) => r.status !== "archived"))}
          actions={
            <>
              {!readOnly && <NewJobButton data={data} today={today} actions={visitActions} />}
            </>
          }
        />
        <Grid rows={rows} data={data} today={today} readOnly={readOnly} tech={tech} visitActions={visitActions} />
      </RecordHost>
    </div>
  )
}
