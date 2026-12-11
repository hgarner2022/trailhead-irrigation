"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/blocks/PageHeader"
import type { AdminData } from "@/lib/admin/types"
import type { JobActions } from "./job-actions-types"
import { JobsGrid } from "./design/JobsGridDesign"
import { BILLING_OPTIONS, INVOICES_OUT, gridJobOf, statusOptionsOf, whoOptionsOf } from "./jobs-grid-model"
import { billsChip, billsOut, jobRows, jobsContext, serviceOptions, type JobRow } from "./jobs-model"
import { NewJobButton } from "./NewJob"
import type { VisitActions } from "./visit-actions-types"
import { RecordHost, useOpenRecord } from "./RecordHost"
import { initialRecord } from "@/lib/admin/record-url"

// Every job of the season: a Season Pass or a one-off, one row each. The grid is the prototype's (`design/JobsGridDesign.tsx`, Dec 10 2026):
// Job (the row's one link), Customer (the street under the name), Status, Visits, Total, Billing and Next; filters Status, Who, Billing and Job;
// search by name, street, phone or pass number; Export; New job in the header. `jobs-grid-model.ts` is the one translator from the app's rows.
// The invoices that are out come first, and "N invoices out" in the header applies the Billing filter that shows them. A row opens the job's
// page. Client because the open record is state; the route's page.tsx supplies `data`, `today` and the actions.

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
  /** the customer panel's marketing opt-out, for a customer opened from a job */
  /** filter chips set on first render: Home's money line links here with the jobs its figure counts */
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
  // The grid reads its filters once, so the "invoices out" chip starts it over: with the Billing filter set to the two invoice states, or
  // with none when pressed again.
  const [applied, setApplied] = useState(defaultFilters)
  const [gridKey, setGridKey] = useState(0)
  const billsOn = Boolean(applied?.some((f) => f.column === "billing" && INVOICES_OUT.every((v) => f.values.includes(v))))
  const toggleBills = () => {
    setApplied(billsOn ? undefined : [{ column: "billing", values: [...INVOICES_OUT] }])
    setGridKey((k) => k + 1)
  }
  const out = billsOut(rows)
  return (
    <div data-slot="jobs-screen">
      <RecordHost data={data} today={today} readOnly={readOnly} visitActions={visitActions} jobActions={actions} initial={initialRecord({ jobId: defaultJobId, visitId: defaultVisitId })}>
        <PageHeader
          title="Jobs"
          context={jobsContext(rows, today)}
          actions={
            <>
              {out > 0 && (
                <Button size="touch" type="button" variant="outline" aria-pressed={billsOn} onClick={toggleBills}>
                  {billsChip(out)}
                </Button>
              )}
              {!readOnly && <NewJobButton data={data} today={today} actions={visitActions} />}
            </>
          }
        />
        <Grid key={gridKey} rows={rows} services={data.services} defaultFilters={applied} />
      </RecordHost>
    </div>
  )
}
