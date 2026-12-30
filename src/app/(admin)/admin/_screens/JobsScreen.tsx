"use client"

import { useMemo } from "react"
import { PageHeader } from "@/components/blocks/PageHeader"
import type { AdminData } from "@/lib/admin/types"
import type { JobActions } from "./job-actions-types"
import { JobsGrid } from "./design/JobsGridDesign"
import { BILLING_OPTIONS, gridJobOf, statusOptionsOf, whoOptionsOf } from "./jobs-grid-model"
import { jobRows, jobsContext, serviceOptions, type JobRow } from "./jobs-model"
import { NewJobButton } from "./NewJob"
import type { VisitActions } from "./visit-actions-types"
import { RecordHost, useOpenRecord } from "./RecordHost"
import { initialRecord } from "@/lib/admin/record-url"

// Every job of the season: a Season Pass or a one-off, one row each. The grid is the prototype's (`design/JobsGridDesign.tsx`, Dec 10 2026):
// Job (the row's one link), Customer (the street under the name), Status, Visits, Total, Billing and Next; filters Status, Who, Billing and Job;
// search by name, street, phone or pass number; Export; New job in the header. `jobs-grid-model.ts` is the one translator from the app's rows.
// Views over the list (`list-view-sets.ts`): Open, Unpaid (invoices out and unpaid work), Complete, Canceled, All. A row opens the job's page. Client because the open record is state; the route's page.tsx supplies `data`, `today` and the actions.

export interface JobsScreenProps {
  data: AdminData
  /** ISO datetime the states and "today" are read from */
  today: string
  /** the job open on first render: `?job=` on the page, or the catalog */
  defaultJobId?: string
  /** the visit open on first render (`?visit=`), when the address holds one */
  defaultVisitId?: string
  /** a tech reads the jobs and changes nothing: no New job, no buttons in the panel */
  readOnly?: boolean
  /** the job panel's lines, payments, new visit and the pass's buttons; server actions in the app */
  actions?: JobActions
  /** Send an invoice, Remind and the visit panel's own actions; server actions in the app */
  visitActions?: VisitActions
  /** filter chips set on first render, from an address like `?money=paid`; the list then opens on All */
  defaultFilters?: { column: string; values: string[] }[]
}

function Grid({ rows, services, defaultFilters }: { rows: JobRow[]; services: AdminData["services"]; defaultFilters?: JobsScreenProps["defaultFilters"] }) {
  const host = useOpenRecord()
  const grid = useMemo(() => rows.map(gridJobOf), [rows])
  return (
    <JobsGrid
      rows={grid}
      defaultFilters={defaultFilters}
      onOpen={(row) => host?.open("job", row.id)}
      statusOptions={statusOptionsOf(grid)}
      whoOptions={whoOptionsOf(grid)}
      billingOptions={BILLING_OPTIONS}
      serviceOptions={serviceOptions(services, rows)}
    />
  )
}

export function JobsScreen({ data, today, defaultJobId, defaultVisitId, readOnly = false, actions, visitActions, defaultFilters }: JobsScreenProps) {
  const rows = useMemo(() => jobRows(data, today), [data, today])
  return (
    <div data-slot="jobs-screen">
      <RecordHost data={data} today={today} readOnly={readOnly} visitActions={visitActions} jobActions={actions} initial={initialRecord({ jobId: defaultJobId, visitId: defaultVisitId })}>
        <PageHeader
          title="Jobs"
          context={jobsContext(rows, today)}
          actions={
            <>
              {!readOnly && <NewJobButton data={data} today={today} actions={visitActions} />}
            </>
          }
        />
        <Grid rows={rows} services={data.services} defaultFilters={defaultFilters} />
      </RecordHost>
    </div>
  )
}
