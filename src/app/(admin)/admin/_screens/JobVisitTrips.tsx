"use client"

import { useEffect } from "react"
import { RecordFacts, RecordList } from "@/components/blocks/RecordPanel"
import { StatusPills } from "@/components/blocks/StatusPill"
import { TripRow } from "@/components/blocks/TripRow"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { visitJob, type Job } from "@/lib/admin/jobs"
import { routePeople } from "@/lib/admin/people"
import type { AdminData, Pass, Visit } from "@/lib/admin/types"
import type { JobMoneyState } from "./jobs-model"
import { PanelNotes } from "./PanelNotes"
import { VisitPhotos } from "./PanelPhotos"
import { VisitChecklist } from "./VisitChecklist"
import { VisitFooter } from "./VisitFooter"
import type { VisitActions } from "./visit-actions-types"
import { visitBar, withoutTextsForOthers } from "./visit-bar-model"
import { visitFooter } from "./visit-collect-model"
import { dayLabel, dayOfVisit, kindLabel, timeWords, visitFacts } from "./visit-panel-model"

// The Visits card of a job with more than one visit (a Season Pass, a repair with a return visit), as the prototype's page has it
// (`design/JobPageTrips.tsx`, stories "Admin/Job page, Season Pass and return visit"): one `TripRow` per visit, each opening IN PLACE on the
// job page, one at a time, the visit that leads open to begin with (or the one the address names, `?visit=`, scrolled into view). An open
// visit holds what the visit panel holds for it, the same blocks: When and Who, the visit's own buttons by state (`visitBar` through
// `VisitFooter`: Schedule, Move, Mark complete then How is this paid?, On my way, Collect, Undo complete, Refund, Edit, Send a text, Cancel
// visit), its checklist, its photos and its notes. Client.

/** The row's one line: "Tue, May 4, 9:00 am, Ryan Garner", as the old Visits rows said it. */
export function tripDetail(v: Visit): string {
  const d = dayOfVisit(v)
  return [d ? dayLabel(d) : "", timeWords(v), v.personName].filter(Boolean).join(", ")
}

/** The rows in the order of the season: visits with a day by their day, then the ones still waiting for a day, each group as the job holds them. */
export function tripOrder(visits: readonly Visit[]): Visit[] {
  const dated = visits.filter((v) => dayOfVisit(v)).sort((a, b) => dayOfVisit(a)!.localeCompare(dayOfVisit(b)!))
  return [...dated, ...visits.filter((v) => !dayOfVisit(v))]
}

/** A visit's two pills; while the job reads Past due, a visit under that invoice says it too (a visit's own words have no Past due). */
export function tripStates(v: Visit, day: string, pass: Pass | undefined, money: JobMoneyState | undefined): Job {
  const states = visitJob(v, day, TIME_ZONE, pass?.cardFailedAt)
  const pastDue = money === "overdue" && (states.money === "owed" || states.money === "bill-sent")
  return pastDue ? { ...states, money: "overdue" as never, moneyLabel: "Past due" } : states
}

export interface JobVisitTripsProps {
  data: AdminData
  today: string
  visits: Visit[]
  pass?: Pass
  money?: JobMoneyState
  /** the open visit (one at a time), null when all are shut */
  openId: string | null
  onOpenChange: (id: string | null) => void
  /** scroll the open visit into view once (the address named it) */
  scrollToOpen?: boolean
  readOnly?: boolean
  tech?: boolean
  visitActions?: VisitActions
  /** How is this paid?: the page's own dialog, for this visit */
  onCollect: (visitId: string) => void
  /** Mark complete went through for this visit: the page opens How is this paid? */
  onMarkedDone: (visitId: string) => void
}

function TripBody({ data, today, visit, readOnly, tech, visitActions, onCollect, onMarkedDone }: { data: AdminData; today: string; visit: Visit } & Pick<JobVisitTripsProps, "readOnly" | "tech" | "visitActions" | "onCollect" | "onMarkedDone">) {
  const day = dayOf(today, TIME_ZONE)
  const facts = visitFacts(data, visit.id, today)
  const plan = facts && !readOnly ? visitFooter(facts, "all", data.settings.billing?.dueDays) : undefined
  // the job page is the job: the visit's own Open job is not drawn here
  const raw = facts && plan ? visitBar(facts, plan, "all", day) : undefined
  const bar = raw ? withoutTextsForOthers({ ...raw, primary: raw.primary === "open-job" ? undefined : raw.primary, secondary: raw.secondary.filter((id) => id !== "open-job"), more: raw.more.filter((id) => id !== "open-job") }, false) : undefined
  const visitDay = dayOfVisit(visit)
  const when = visitDay ? (
    <span key="w" className="inline-flex flex-wrap items-center gap-2">
      {dayLabel(visitDay)}
      <span className="font-normal text-muted-foreground">{timeWords(visit)}</span>
    </span>
  ) : (
    "Unscheduled"
  )
  const live = visit.status !== "cancelled" && !visit.skipped
  return (
    <>
      <RecordFacts className="mt-0" rows={[["When", when], ["Who", visit.personName || "No one yet"]]} />
      {facts && plan && bar && (bar.primary || bar.secondary.length > 0 || bar.more.length > 0 || bar.destructive) && (
        <div data-slot="trip-actions">
          <VisitFooter
            key={visit.id}
            facts={facts}
            people={routePeople(data.settings.people)}
            plan={plan}
            bar={bar}
            today={day}
            visitDay={visitDay}
            pass={facts.pass}
            actions={visitActions}
            collecting={false}
            settled={false}
            onCollect={() => onCollect(visit.id)}
            onMarkedDone={() => onMarkedDone(visit.id)}
            onLeaveCollect={() => undefined}
            destructiveInMenu
          />
        </div>
      )}
      {live && <VisitChecklist bare visitId={visit.id} actions={visitActions?.checklist} tech={Boolean(tech)} />}
      {live && <VisitPhotos data={data} visitId={visit.id} visitDone={visit.status === "completed"} readOnly={Boolean(readOnly)} actions={visitActions?.photos} />}
      <PanelNotes about="visit" aboutId={visit.id} timeline={visit.timeline} addNote={visitActions?.addNote} />
    </>
  )
}

export function JobVisitTrips({ data, today, visits, pass, money, openId, onOpenChange, scrollToOpen, ...rest }: JobVisitTripsProps) {
  const day = dayOf(today, TIME_ZONE)
  useEffect(() => {
    if (scrollToOpen) document.querySelector<HTMLElement>('[data-slot="trip-row"][data-open="true"]')?.scrollIntoView?.({ block: "center" })
  }, [scrollToOpen, openId])
  return (
    <RecordList className="mt-0 px-5">
      {tripOrder(visits).map((v) => (
        <TripRow
          key={v.id}
          title={kindLabel(v)}
          detail={tripDetail(v)}
          pills={<StatusPills job={tripStates(v, day, pass, money)} />}
          open={openId === v.id}
          onToggle={() => onOpenChange(openId === v.id ? null : v.id)}
        >
          {openId === v.id && <TripBody data={data} today={today} visit={v} {...rest} />}
        </TripRow>
      ))}
    </RecordList>
  )
}
