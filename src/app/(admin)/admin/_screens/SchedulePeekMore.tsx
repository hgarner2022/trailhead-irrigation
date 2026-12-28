"use client"

import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { routePeople } from "@/lib/admin/people"
import type { AdminData } from "@/lib/admin/types"
import { VisitFooter } from "./VisitFooter"
import type { JobActions } from "./job-actions-types"
import { soleVisitOf } from "./job-footer-model"
import { jobFacts } from "./job-panel-model"
import type { VisitActions } from "./visit-actions-types"
import { visitBar, withoutTextsForOthers, type BarId, type VisitBar } from "./visit-bar-model"
import { visitFooter } from "./visit-collect-model"
import { dayOfVisit, visitFacts } from "./visit-panel-model"

// The rest of a visit's actions on the Schedule's peek (the owner, Dec 28 2026: the peek "should have other CRUD functionality from the main thing too, like cancel the job"). The peek keeps its own
// Mark complete, Edit (the day, time, person and length in one dialog) and Open job; this adds ONE More menu beside them with what the visit panel's footer offers for the same visit in the same state
// (`visitBar`, never a second rule): Not complete, Send a text, On my way, Customer confirmed, Undo complete, Refund, and last, in red, Cancel visit (Cancel job for a job with one visit). Each opens the
// visit panel's own dialog (`VisitFooter`), so the words, the texts and the refusals are the ones already reviewed. Collect payment opens the visit's panel, where "How is this paid?" lives.

/** What the peek already draws as its own buttons. */
const IN_PEEK: readonly BarId[] = ["mark-done", "place", "move", "edit", "open-job"]

/** The visit's bar with the peek's own buttons taken out and everything else under More. Pure. */
export function peekMoreBar(bar: VisitBar): VisitBar {
  const rest = [...(bar.primary ? [bar.primary] : []), ...bar.secondary, ...bar.more].filter((id) => !IN_PEEK.includes(id))
  return { secondary: [], more: rest, destructive: bar.destructive }
}

export interface SchedulePeekMoreProps {
  data: AdminData
  /** ISO datetime of now */
  today: string
  visitId: string
  readOnly?: boolean
  canCollect?: boolean
  actions?: VisitActions
  cancelJob?: JobActions["cancelJob"]
  /** Collect payment: the visit's panel takes it */
  onOpenVisit?: (id: string) => void
}

export function SchedulePeekMore({ data, today, visitId, readOnly = false, canCollect = false, actions, cancelJob, onOpenVisit }: SchedulePeekMoreProps) {
  const facts = visitFacts(data, visitId, today)
  const access = !readOnly ? "all" : canCollect ? "collect" : "none"
  const plan = facts ? visitFooter(facts, access, data.settings.billing?.dueDays) : undefined
  if (!facts || !plan) return null
  const { visit } = facts
  const day = dayOf(today, TIME_ZONE)
  const full = withoutTextsForOthers(visitBar(facts, plan, access, day), access === "collect" && data.ownCustomerIds !== undefined && !data.ownCustomerIds.includes(visit.clientId))
  const bar = peekMoreBar(full)
  if (!bar.more.length && !bar.destructive) return null
  // a job with one visit has ONE cancel, "Cancel job", as its page and the visit panel have
  const ownJob = visit.jobId && bar.destructive === "cancel" ? jobFacts(data, visit.jobId, today) : undefined
  const whole = ownJob && (cancelJob || !actions) && soleVisitOf(ownJob)?.id === visit.id ? { jobId: ownJob.job.id, held: ownJob.held, cancel: cancelJob } : undefined
  return (
    <VisitFooter
      key={visit.id}
      className="w-auto"
      facts={facts}
      people={routePeople(data.settings.people)}
      plan={plan}
      bar={bar}
      contactHidden={readOnly}
      today={day}
      visitDay={dayOfVisit(visit)}
      pass={facts.pass}
      actions={actions}
      collecting={false}
      settled={false}
      onCollect={() => onOpenVisit?.(visit.id)}
      onMarkedDone={() => undefined}
      onLeaveCollect={() => undefined}
      destructiveInMenu
      wholeJob={whole}
    />
  )
}
