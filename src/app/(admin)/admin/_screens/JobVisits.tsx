"use client"

import { EmptyState } from "@/components/blocks/EmptyState"
import { RECORD_ROW, RecordList } from "@/components/blocks/RecordPanel"
import { StatusPills } from "@/components/blocks/StatusPill"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { visitJob } from "@/lib/admin/jobs"
import type { Pass, Visit } from "@/lib/admin/types"
import { OpenVisit } from "./RecordHost"
import { dayLabel, dayOfVisit, kindLabel } from "./visit-panel-model"

// The Visits card's rows on the job page: each visit with its day, who has it and its two pills. A row opens that visit in place over the page
// (the visit panel, with every action a visit has); the header's buttons act on the one visit that leads.

export function JobVisits({ visits, today, pass }: { visits: Visit[]; today: string; pass?: Pass }) {
  const day = dayOf(today, TIME_ZONE)
  if (visits.length === 0) return <EmptyState size="sm" title="No visits yet." />
  return (
    <RecordList className="mt-0 px-5">
      {visits.map((v) => {
        const d = dayOfVisit(v)
        const detail = [d ? dayLabel(d) : "", v.personName].filter(Boolean).join(", ")
        return (
          <li key={v.id}>
            <OpenVisit id={v.id} className={`${RECORD_ROW} flex-wrap gap-y-1 py-2`}>
              {/* the pills drop under the words on a phone rather than cutting them off */}
              <span className="block min-w-0 flex-1 basis-44">
                <span className="block font-medium">{kindLabel(v)}</span>
                {detail && <span className="block type-admin-meta text-muted-foreground">{detail}</span>}
              </span>
              <span className="shrink-0">
                <StatusPills job={visitJob(v, day, TIME_ZONE, pass?.cardFailedAt)} />
              </span>
            </OpenVisit>
          </li>
        )
      })}
    </RecordList>
  )
}
