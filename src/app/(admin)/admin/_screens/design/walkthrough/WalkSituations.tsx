"use client"

import { useState } from "react"
import { JobPage } from "../JobPage"
import { JobPagePass, JobPageReturnTrip } from "../JobPageTrips"
import { JOB_STATES, type JobState } from "../job-fixtures"
import { PASS_STATES, type PassState } from "../trip-fixtures"
import { useToast } from "@/components/blocks/Toast"
import { Chips } from "./WalkChips"
import { jobView, type Situation } from "./jobs-data"
import { ChangePassDialog } from "../../PassPanel"
import { passForJob } from "./walk-reports"

// Prototype only (Dec 1 2026): the job pages the Jobs list cannot reach by its rows. A row of chips above a job page shows the same job in each state the design pages draw
// (the one-visit page's sixteen states, the Season Pass in four, the repair with a return visit). "As the list has it" is the page the row opens.

const WORDS: Record<JobState, string> = {
  unscheduled: "Unscheduled", scheduled: "Scheduled", today: "Today", "on-the-way": "On the way", active: "Active", late: "Late", "done-unpaid": "Complete, unpaid", "done-paid": "Complete, paid", "paid-check": "Paid, check",
  "paid-card": "Paid, card", "paid-deposit": "Paid, deposit", refunded: "Refunded", "part-refunded": "Part refunded", "invoice-sent": "Invoice sent", "past-due": "Past due", canceled: "Canceled",
}
const PASS_WORDS: Record<PassState, string> = { ahead: "Both ahead", "one-done": "One complete", "both-done": "Both complete", canceled: "Pass canceled" }
const OWN = "own"

const pick = (v: string): Situation => (v === OWN ? {} : v === "back" ? { back: true } : (PASS_STATES as readonly string[]).includes(v) ? { pass: v as PassState } : { state: v as JobState })

/** The page of one job that is not Andrea's repair, with the chips that change its state. */
export function JobSituations({ id, kind, defaultOpen, picker = true }: { id: string; kind: "page" | "trips"; defaultOpen?: string; picker?: boolean }) {
  const toast = useToast()
  const [value, setValue] = useState(OWN)
  const [changing, setChanging] = useState(false)
  const v = jobView(id, pick(value))
  const pass = kind === "trips"
  const options = [
    { value: OWN, label: "As the list has it" },
    ...(pass ? [...PASS_STATES.map((s) => ({ value: s as string, label: PASS_WORDS[s] })), { value: "back", label: "Return visit" }] : JOB_STATES.map((s) => ({ value: s as string, label: WORDS[s] }))),
  ]
  return (
    <div data-slot="walk-situations" className="space-y-4">
      {picker && !id.startsWith("dale") && <div className="space-y-2 rounded-lg border border-dashed border-border bg-stone px-4 py-3">
        <p className="type-ui-small text-muted-foreground">Prototype only: this job in each state.</p>
        <Chips label="Job state" value={value} onChange={setValue} options={options} />
      </div>}
      {v.kind === "page" && <JobPage unbuilt job={v.data} onDo={(label) => (label === "Schedule" || label === "Move" ? undefined : toast(`${label}: this job is the catalogue state. The clickable one is Andrea Dalton's repair.`))} />}
      {v.kind === "trips" && (v.back ? <JobPageReturnTrip data={v.data} /> : <JobPagePass key={value} data={v.data} customer={v.customer} defaultOpen={defaultOpen} onDo={(label) => label === "Change the pass" && setChanging(true)} />)}
      {changing && passForJob(id) && <ChangePassDialog pass={passForJob(id)!} run={(call) => void call} open onOpenChange={(o) => !o && setChanging(false)} />}
    </div>
  )
}
