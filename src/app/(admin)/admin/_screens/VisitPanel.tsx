"use client"

import { useState } from "react"
import { CollectPayment, REPORT_LABEL } from "@/components/blocks/CollectPayment"
import { CheckDeliveryButton } from "@/components/blocks/CheckDeliveryButton"
import { MessageThread } from "@/components/blocks/MessageThread"
import { RECORD_ROW, RecordFacts, RecordList, RecordPanel, RecordRowEnd, RecordRowText, type RecordFact } from "@/components/blocks/RecordPanel"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { StatusPills } from "@/components/blocks/StatusPill"
import { dayOf } from "@/lib/admin/calendar"
import { money, shortDate, TIME_ZONE } from "@/lib/admin/format"
import { visitJob } from "@/lib/admin/jobs"
import { customerUrl, jobUrl } from "@/lib/admin/links"
import { routePeople } from "@/lib/admin/people"
import { placeOf } from "@/lib/admin/properties"
import type { AdminData } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { type CollectPlan } from "@/lib/money/collect"
import { propertyLines, yardFromPass } from "./customers-model"
import { photosAddedWords } from "@/components/blocks/Photos"
import { PanelNotes } from "./PanelNotes"
import { VisitPhotos } from "./PanelPhotos"
import { VisitChecklist } from "./VisitChecklist"
import { RecordLink } from "./RecordHost"
import { BillBlock } from "./VisitBill"
import { VisitFooter } from "./VisitFooter"
import { soleVisitOf } from "./job-footer-model"
import { jobFacts } from "./job-panel-model"
import type { JobActions } from "./job-actions-types"
import { useVisitDone } from "./use-visit-done"
import { Included, JobLines } from "./VisitLines"
import type { VisitActions } from "./visit-actions-types"
import { visitBar, withoutTextsForOthers } from "./visit-bar-model"
import { visitFooter } from "./visit-collect-model"
import { wasScheduledDay } from "@/lib/admin/visit-day"
import { dayLabel, dayOfVisit, kindLabel, priceWords, timeWords, visitFacts, whenCanceled, type VisitFacts } from "./visit-panel-model"

// The visit panel, a `RecordPanel` (docs/plans/2026-11-18-admin-holistic-design.md, section 7): from Visits, Home, Schedule, the pass panel and
// the customer panel. The header names the customer and what the visit is, with its two pills under the subtitle; the facts are When, Who,
// Minutes, Price, Job (a link up) and the phone; then At the property, What is included, Notes and history, the job, the invoice when one
// is out, and the messages. The footer is `RecordFooter` (`visitBar` says which buttons): every action is a button that acts at once or
// opens one dialog, and after Mark complete the body itself turns to "How is this paid?". A tech sees all of it and the buttons their role
// allows. On a laptop it is the drawer over the page; on a phone it is a sheet.

/** The job the visit belongs to, one line: "Season Pass TH-2027-0007 · 2027" or "Repair · sold Nov 3", linking to that job on Jobs: the way up from a visit. */
function JobLine({ facts }: { facts: VisitFacts }) {
  const { pass, job, visit } = facts
  const kind = job?.kind === "repair" ? "Sprinkler repair" : job?.kind === "install" ? "Installation" : "Job"
  const text = pass ? `Season Pass ${pass.number} · ${pass.season}` : `${kind}${job?.soldOn ? ` · sold ${shortDate(job.soldOn, TIME_ZONE)}` : ""}`
  return (
    <RecordLink kind={visit.jobId ? "job" : "customer"} id={visit.jobId ?? visit.clientId} href={visit.jobId ? jobUrl(visit.jobId) : customerUrl(visit.clientId)} className="text-primary-dark underline underline-offset-2">
      <span data-slot="visit-job-line" title={text}>{text}</span>
    </RecordLink>
  )
}

/** The facts under the header, in order: When, Who, Minutes, Price, Job (a link up) and the customer's phone (tap to call). */
function factsOf(facts: VisitFacts): RecordFact[] {
  const { client, visit, states } = facts
  const day = dayOfVisit(visit)
  const when = visit.status === "cancelled" ? whenCanceled(visit) : day ? `${dayLabel(day)}, ${timeWords(visit).replace(/^Any time/, "any time")}` : "Unscheduled"
  const was = wasScheduledDay(visit)
  return [
    // an Active visit says since when under its time ("Active since 9:12 am"), as the prototype's page does
    ["When", was ? <span key="when">{when}<span className="block text-muted-foreground">{`Was scheduled ${dayLabel(was)}`}</span></span> : states.activeSince ? <span key="when">{when}<span data-slot="active-since" className="block font-medium text-navy">{states.activeSince}</span></span> : when],
    ["Who", visit.personName ?? ""],
    ["Minutes", String(visit.minutes ?? 60)],
    ["Price", facts.priceCancelled ? "Canceled" : priceWords({ price: facts.price })],
    ["Job", <JobLine key="job" facts={facts} />],
    ...(client?.phone ? ([["Phone", <a key="p" className="text-primary-dark underline underline-offset-2" href={`tel:${client.phone}`}>{formatPhone(client.phone)}</a>]] as RecordFact[]) : []),
  ]
}

/**
 * The yard the visit is at, as the property holds it, with the street first. The gate code, access note and on-site phone are shown when the
 * data carries them: the API gives them to a manager, and to a tech only for their own visit (`canSeeYard`), so a tech at the gate has them.
 */
function AtTheProperty({ facts, readOnly }: { facts: VisitFacts; readOnly: boolean }) {
  const { client, visit } = facts
  // Only the fixtures (a client with no property rows) fall back to the pass; live data never does.
  const yard = visit.property ?? (client?.properties ? undefined : yardFromPass(facts.pass))
  const lines = yard ? propertyLines(yard, { canSeeContact: true }) : []
  const street = [placeOf(client, visit.propertyId).address, visit.town].filter(Boolean).join(", ")
  return (
    <section aria-labelledby="visit-property" data-slot="visit-property">
      <SectionHeading id="visit-property">At the property</SectionHeading>
      <ul className="mt-2 space-y-1 type-admin-body">
        <li className="font-medium">{street}</li>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {!readOnly && client?.email && <p className="mt-2 type-admin-body text-muted-foreground">{client.email}</p>}
    </section>
  )
}

/** The job the visit belongs to: what it is and its money, the lines, and the job's other visits (each opens its own panel). */
function JobBlock({ facts, today, onOpenVisit }: { facts: VisitFacts; today: string; onOpenVisit: (id: string) => void }) {
  const { pass, job, siblings, visit } = facts
  const day = dayOf(today, TIME_ZONE)
  const title = pass ? `Season Pass ${pass.number}` : job ? `${job.kind === "repair" || job.kind === "install" ? kindLabel({ kind: job.kind }) : "Booked work"}, ${job.source === "site" ? "from the site" : "taken by the office"}` : "One-off visit"
  return (
    <section aria-labelledby="visit-job" data-slot="visit-job">
      <SectionHeading id="visit-job">Job</SectionHeading>
      <p className="mt-2 type-admin-body">
        <span className="font-medium">{title}</span>
        {facts.money && <span className="text-muted-foreground">{`. ${facts.money}.`}</span>}
      </p>
      {job?.lines?.length ? <JobLines lines={job.lines} visitId={visit.id} /> : null}
      {siblings.length > 1 && (
        <RecordList>
          {siblings.map((v) => (
            <li key={v.id}>
              <button type="button" onClick={() => onOpenVisit(v.id)} aria-current={v.id === visit.id ? "true" : undefined} className={`flex min-h-(--control-touch) w-full items-center text-left ${RECORD_ROW}`}>
                <RecordRowText title={kindLabel(v)} detail={dayOfVisit(v) ? dayLabel(dayOfVisit(v)!) : undefined} strong={v.id === visit.id} />
                <RecordRowEnd>
                  <StatusPills job={visitJob(v, day, TIME_ZONE, pass?.cardFailedAt)} />
                </RecordRowEnd>
              </button>
            </li>
          ))}
        </RecordList>
      )}
    </section>
  )
}

export interface VisitPanelProps {
  data: AdminData
  today: string
  visitId: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenVisit: (id: string) => void
  readOnly?: boolean
  /** a tech who may Mark complete and take the money, though the rest of the panel is read-only */
  canCollect?: boolean
  actions?: VisitActions
  /** `jobs.cancel`, for the one cancel of a job with one visit ("Cancel job") */
  cancelJob?: JobActions["cancelJob"]
  /** the record this one was opened from: the crumb above the title */
  back?: { label: string; onClick: () => void }
}

export function VisitPanel({ data: given, today, visitId, open, onOpenChange, onOpenVisit, readOnly = false, canCollect = false, actions, cancelJob, back }: VisitPanelProps) {
  // Beat two ("How is this paid?") keeps the plan it opened with, as state: once the money has arrived the page refreshes and the visit has
  // no plan any more, but the body stays to say what happened until it is closed, and closing it is what keeps it shut. After Mark complete the
  // visit reads as complete at once (`useVisitDone`), and `wantCollect` takes the plan that gives it, once.
  const [data, visitDone] = useVisitDone(given, today)
  const [collectPlan, setCollectPlan] = useState<CollectPlan | null>(null)
  const [settled, setSettled] = useState(false)
  const [wantCollect, setWantCollect] = useState(false)
  const [shownFor, setShownFor] = useState({ visitId, open })
  // Closing the panel or opening another visit starts over: beat two never comes back by itself.
  if (shownFor.visitId !== visitId || shownFor.open !== open) {
    setShownFor({ visitId, open })
    if (collectPlan) setCollectPlan(null)
    if (wantCollect) setWantCollect(false)
  }
  const facts = visitId ? visitFacts(data, visitId, today) : undefined
  const access = !readOnly ? "all" : canCollect ? "collect" : "none"
  const plan = facts ? visitFooter(facts, access, data.settings.billing?.dueDays) : undefined
  if (wantCollect && plan?.plan) {
    setCollectPlan(plan.plan)
    setSettled(false)
    setWantCollect(false)
  }
  if (!facts || !plan) return null
  const { visit, states, client, pass } = facts
  const day = dayOf(today, TIME_ZONE)
  const visitDay = dayOfVisit(visit)
  // A tech texts only the customers on their own visits (the API refuses the rest), so those two buttons are not drawn for anyone else's.
  const bar = withoutTextsForOthers(visitBar(facts, plan, access, day), access === "collect" && data.ownCustomerIds !== undefined && !data.ownCustomerIds.includes(visit.clientId))
  // a job with one visit has ONE cancel, as its page has: "Cancel job", the whole job through the same dialog
  const ownJob = visit.jobId && bar.destructive === "cancel" ? jobFacts(data, visit.jobId, today) : undefined
  // (a host that gives the visit's actions but not the job's keeps Cancel visit, which cancels a job with no visit left too)
  const whole = ownJob && (cancelJob || !actions) && soleVisitOf(ownJob)?.id === visit.id ? { jobId: ownJob.job.id, held: ownJob.held, cancel: cancelJob } : undefined
  const hasFooter = Boolean(collectPlan || bar.primary || bar.secondary.length || bar.more.length || bar.destructive)
  const first = visit.clientName.split(" ")[0] ?? visit.clientName
  const startCollect = () => {
    setSettled(false)
    setCollectPlan(plan.plan ?? null)
  }
  // beat two says how many photos staff added on the visit ("2 photos added"), when any
  const staffPhotos = (data.photos ?? []).filter((p) => p.visitId === visit.id && !p.byCustomer).length
  const log = (what: string) => async () => (console.info(what, visit.id), { ok: true as const })
  const notes = [facts.customerChange, states.dayPassed && visitDay ? `Late: the day was ${dayLabel(visitDay)}. Mark it complete or move it.` : ""].filter(Boolean)
  return (
    <RecordPanel
      open={open}
      onOpenChange={onOpenChange}
      back={back}
      title={visit.clientName}
      // The pills carry the state, so the line says only what the visit is and, once it has one, its day.
      subtitle={`${kindLabel(visit)}${visitDay ? `, ${dayLabel(visitDay)}` : ""}`}
      pills={<StatusPills job={states} waiting={visit.waiting} />}
      facts={collectPlan ? undefined : factsOf(facts)}
      slot="visit-panel"
      notice={
        !collectPlan && notes.length > 0 ? (
          <div data-slot="customer-change" className="space-y-1 type-admin-body text-muted-foreground">
            {notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        ) : undefined
      }
      footer={
        hasFooter ? (
          <VisitFooter
            key={visit.id}
            facts={facts}
            people={routePeople(data.settings.people)}
            plan={plan}
            bar={bar}
            contactHidden={readOnly}
            today={day}
            visitDay={visitDay}
            pass={pass}
            actions={actions}
            collecting={Boolean(collectPlan)}
            settled={settled}
            onCollect={startCollect}
            onMarkedDone={() => (visitDone(visit.id), setWantCollect(true))}
            onLeaveCollect={() => setCollectPlan(null)}
            wholeJob={whole}
          />
        ) : undefined
      }
    >
      {collectPlan ? (
        <div data-slot="collect-dialog">
          <SectionHeading id="visit-collect">How is this paid?</SectionHeading>
          {photosAddedWords(staffPhotos) && (
            <p data-slot="photos-added" className="mt-1 type-admin-body text-muted-foreground">
              {photosAddedWords(staffPhotos)}
            </p>
          )}
          <CollectPayment
            className="mt-3"
            plan={collectPlan}
            summary={`${kindLabel(visit)}${plan.unpaid > 0 ? ` · ${money(plan.unpaid)} unpaid` : ""}`}
            firstName={first}
            onCharge={actions ? () => actions.chargeCard(visit.id) : log("charge")}
            onRecord={actions ? (input) => actions.recordPayment(visit.id, input) : log("record")}
            onInvoice={actions && visit.jobId ? (o) => actions.sendBill(visit.jobId!, { report: o?.report }) : log("invoice")}
            reportLabel={REPORT_LABEL}
            onLater={() => setCollectPlan(null)}
            onClose={() => setCollectPlan(null)}
            onSettled={() => setSettled(true)}
          />
        </div>
      ) : (
        <>
          <AtTheProperty facts={facts} readOnly={readOnly} />
          {facts.line?.description ? <Included text={facts.line.description} /> : null}
          {visit.status !== "cancelled" && !visit.skipped && <VisitChecklist bare visitId={visit.id} actions={actions?.checklist} tech={Boolean(data.ownCustomerIds)} />}
          <VisitPhotos data={data} visitId={visit.id} visitDone={visit.status === "completed"} readOnly={readOnly} actions={actions?.photos} />
          <PanelNotes about="visit" aboutId={visit.id} timeline={visit.timeline} addNote={actions?.addNote} />
          {/* The plain row stays for a visit whose story is missing (the catalog's fixtures) or empty, so a note a person typed never disappears. */}
          {visit.notes && !visit.timeline?.length ? <RecordFacts rows={[["Notes", visit.notes]]} /> : null}
          <JobBlock facts={facts} today={today} onOpenVisit={onOpenVisit} />
          {!readOnly && facts.bill.invoice && <BillBlock state={facts.bill} jobId={visit.jobId ?? ""} headingId="visit-bill" actions={actions} />}
          <section aria-labelledby="visit-thread">
            <SectionHeading id="visit-thread" action={!readOnly ? <CheckDeliveryButton onCheck={actions?.checkDelivery} /> : undefined}>Messages</SectionHeading>
            <MessageThread messages={facts.messages} newestFirst className="mt-3" />
          </section>
        </>
      )}
    </RecordPanel>
  )
}
