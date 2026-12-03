"use client"

import { useState } from "react"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, Visit } from "@/lib/admin/types"
import { EditDialog } from "../VisitEditText"
import { NotDoneDialog } from "../VisitMoveDone"
import type { VisitActions } from "../visit-actions-types"
import { YARD, oneOffs } from "../visits-fixture"
import { JobPage } from "./JobPage"
import { PageLines } from "./PageLines"
import { jobPageOf, type JobState } from "./job-fixtures"
import { linesRule, visitPagePlan, type PageLine, type VisitPageInput } from "./record-page-model"

// A one-visit job page that runs the visit's own actions where the job page must (docs/plans/2026-11-30-panels-to-pages-plan.md, table 2, Visits and
// Footer actions): the buttons are the shipped visit panel's (`visitBar`, through `visitPagePlan`), Mark complete asks the day and turns the page to
// Collect payment, Collect payment opens How is this paid?, Move and Schedule open the one Schedule dialog, and Edit and Not complete open the visit
// panel's OWN dialogs (`EditDialog`, `NotDoneDialog`) over a stand-in for the live actions. A technician (`readOnly`) has the `collect` scope (the shipped bar):
// Mark complete, On my way on the day and Collect payment. The lines are the live editing (`PageLines`). Nothing is sent.

const TODAY = "2026-11-12"
const PEOPLE = (snapshot as unknown as AdminData).settings.people
const DAY: Partial<Record<JobState, string>> = { scheduled: "2026-11-18", today: TODAY, "on-the-way": TODAY, late: "2026-11-10", "done-unpaid": TODAY, "done-paid": TODAY }
const WORK: Partial<Record<JobState, VisitPageInput["work"]>> = { unscheduled: "needs-a-day", scheduled: "scheduled", today: "scheduled", "on-the-way": "scheduled", late: "scheduled", "done-unpaid": "done", "done-paid": "done", canceled: "cancelled" }
const PAID: Partial<Record<JobState, number>> = { "done-paid": 145 }
export const ANDREA_LINES: PageLine[] = [{ id: "line-1", name: "Repair", description: "A visit to find the problem and fix what we can that day.", quantity: 1, unitPrice: 145 }]

/** The visit behind the page, for the panel's own dialogs: Andrea's repair at 480 Briggs St. */
const visitOf = (state: JobState): Visit => ({ ...oneOffs[0]!, id: "andrea-visit", clientName: "Andrea Dalton", scheduledOn: DAY[state], property: { ...YARD, gateCode: "4417", accessNote: "Side gate by the garage, dog is friendly." } })

export interface JobPageVisitProps {
  start?: JobState
  readOnly?: boolean
}

export function JobPageVisit({ start = "today", readOnly = false }: JobPageVisitProps) {
  const [state, setState] = useState<JobState>(start)
  const [dialog, setDialog] = useState<"edit" | "not-done" | null>(null)
  const work = WORK[state] ?? "scheduled"
  const plan = visitPagePlan({ work, day: DAY[state], today: TODAY, access: readOnly ? "collect" : "all", collect: state === "done-unpaid", canUndo: state === "done-unpaid" })
  const job = { ...jobPageOf(state), footer: plan }
  // a stand-in for the live `VisitActions`: the panel's dialogs call these, and the page moves to the state the server would answer with
  const actions = {
    edit: async () => ({ ok: true }),
    markNotDone: async () => (setState("unscheduled"), { ok: true, data: { day: DAY[state] } }),
    putBack: async () => (setState(state), { ok: true }),
  } as unknown as VisitActions
  const onDo = (label: string) => {
    if (label === "Edit") setDialog("edit")
    else if (label === "Not complete") setDialog("not-done")
    else if (label === "Mark complete") setState("done-unpaid")
    else if (label === "Undo complete") setState("today")
    else if (label === "Schedule") setState("scheduled")
    else if (label === "On my way") setState("on-the-way")
    else if (label === "Cancel job") setState("canceled")
  }
  const rule = linesRule({ readOnly, isPass: false, canceled: state === "canceled", total: 145, owed: state === "done-paid" ? 0 : 145 })
  return (
    <>
      <JobPage
        job={job}
        readOnly={readOnly}
        onDo={onDo}
        intercept={["Edit", "Not complete", "Undo complete"]}
        handlers={{ onDone: () => setState("done-paid") }}
        included={<PageLines lines={ANDREA_LINES} paid={PAID[state] ?? 0} rule={rule} />}
      />
      {dialog === "edit" && <EditDialog visit={visitOf(state)} people={PEOPLE} actions={actions} open onOpenChange={(o) => !o && setDialog(null)} />}
      {dialog === "not-done" && <NotDoneDialog visit={visitOf(state)} actions={actions} open onOpenChange={(o) => !o && setDialog(null)} />}
    </>
  )
}
