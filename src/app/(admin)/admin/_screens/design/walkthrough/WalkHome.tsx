"use client"

import { useMemo, useState } from "react"
import { VisitPeek } from "@/components/blocks/VisitPeek"
import { hoursWords } from "@/lib/admin/day-fill"
import { HomeScreen } from "../../HomeScreen"
import { useWorldState } from "../schedule-world-store"
import { visitWhen } from "../schedule-prototype-model"
import { HOME_NOW, homeData } from "./walk-home"
import { walkSchedule } from "./walk-schedule"
import { WALK_PEOPLE, WALK_SCHEDULE_TODAY } from "./visits-data"
import { HomeRequestRows } from "./WalkRequests"

// Home over the Schedule's own calendar (docs/plans/2026-11-30-panels-to-pages-plan.md, decision 3): a stop on Home is a visit, so it PEEKS, the same
// slim `VisitPeek` the Schedule opens (Edit, Mark complete for today or earlier, Open job), and the page stays under it. Open job, and Edit (which lives on the
// job page), go to the job's page with that visit in focus; a job or a customer is never a peek. Mark complete marks it on the one calendar, so Home's Today
// and the Schedule agree.

export function WalkHome({ onOpenJob }: { onOpenJob: (id: string, visit?: string) => void }) {
  const store = walkSchedule()
  const state = useWorldState(store)
  const data = useMemo(() => homeData(state), [state])
  const [open, setOpen] = useState<string | null>(null)
  const visit = open ? state.visits.find((v) => v.id === open) : undefined
  // in this world a one-visit job's id is its visit's id, as the Schedule's Open job reads it
  const toJob = (id: string) => (setOpen(null), onOpenJob(id))
  return (
    <>
      <HomeScreen data={data} today={HOME_NOW} needsActionLead={<HomeRequestRows />} onOpenVisit={setOpen} />
      {visit && (
        <VisitPeek
          customer={state.meta[visit.id]?.customer ?? visit.name}
          service={visit.service}
          when={visitWhen(visit)}
          length={hoursWords(visit.minutes)}
          who={WALK_PEOPLE.find((p) => p.id === visit.personId)?.name ?? "No one yet"}
          address={`${visit.title}, ${visit.town}`}
          job={`${visit.service} at ${visit.title}`}
          done={visit.done}
          waiting={visit.waiting}
          canMarkDone={visit.day <= WALK_SCHEDULE_TODAY && !visit.done}
          className="md:fixed md:inset-y-0 md:right-0 md:z-40 md:w-[360px] md:border-l md:border-border md:shadow-xl"
          onEdit={() => toJob(visit.id)}
          onMarkDone={() => store.dispatch({ type: "mark-done", id: visit.id })}
          onOpenJob={() => toJob(visit.id)}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
}
