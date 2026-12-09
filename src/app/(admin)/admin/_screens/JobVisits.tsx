"use client"

import { EmptyState } from "@/components/blocks/EmptyState"
import { RECORD_ROW, RecordList } from "@/components/blocks/RecordPanel"
import { StatusPills } from "@/components/blocks/StatusPill"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { visitJob, type Job } from "@/lib/admin/jobs"
import type { Pass, Visit } from "@/lib/admin/types"
import { OpenVisit } from "./RecordHost"
import { dayLabel, dayOfVisit, kindLabel, timeWords } from "./visit-panel-model"
import type { JobMoneyState } from "./jobs-model"


// The Visits card's rows on the job page: each visit with its day, who has it and its two pills. A row opens that visit in place over the page
// (the visit panel, with every action a visit has); the header's buttons act on the one visit that leads.

export function JobVisits({ visits, today, pass, money }: { visits: Visit[]; today: string; pass?: Pass; /** the job's own money state: a visit under an invoice that is out or past due says the same word the job does */ money?: JobMoneyState }) {
  const day = dayOf(today, TIME_ZONE)
  if (visits.length === 0) return <div className="px-5 py-4"><EmptyState size="sm" title="No visits yet." /></div>
  return (
    <RecordList className="mt-0 px-5">
      {visits.map((v) => {
        const d = dayOfVisit(v)
        const detail = [d ? dayLabel(d) : "", timeWords(v), v.personName].filter(Boolean).join(", ")
        const states = visitJob(v, day, TIME_ZONE, pass?.cardFailedAt)
        // A visit's own words have no Past due (only its job's invoice does): while the job reads Past due, a visit under that invoice says it too.
        const pastDue = money === "overdue" && (states.money === "owed" || states.money === "bill-sent")
        const shown: Job = pastDue ? { ...states, money: "overdue" as never, moneyLabel: "Past due" } : states
        return (
          <li key={v.id}>
            <OpenVisit id={v.id} className={`${RECORD_ROW} flex-wrap gap-y-1 py-2`}>
              {/* the pills drop under the words on a phone rather than cutting them off */}
              <span className="block min-w-0 flex-1 basis-44">
                <span className="block font-medium">{kindLabel(v)}</span>
                {detail && <span className="block type-admin-meta text-muted-foreground">{detail}</span>}
              </span>
              <span className="shrink-0">
                <StatusPills job={shown} />
              </span>
            </OpenVisit>
          </li>
        )
      })}
    </RecordList>
  )
}
