"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CustomerCard } from "@/components/blocks/CustomerCard"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { BillingCard } from "./design/BillingCard"
import { MessageTable } from "@/components/blocks/MessageTable"
import { RecordPage } from "@/components/blocks/RecordPage"
import type { FooterAction } from "@/components/blocks/RecordFooter"
import { RecordFacts } from "@/components/blocks/RecordPanel"
import { SectionCard } from "@/components/blocks/SectionCard"
import { StatusPill } from "@/components/blocks/StatusPill"
import { TextLink } from "@/components/blocks/TextLink"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { listCrumb } from "@/components/blocks/admin-nav"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE, money, shortDate } from "@/lib/admin/format"
import { routePeople } from "@/lib/admin/people"
import { jobHeading } from "@/lib/admin/record-title"
import { withoutTextsForOthers, visitBar } from "./visit-bar-model"
import type { AdminData, Visit } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { PastVisitsCard } from "./design/JobPageParts"
import type { JobActions } from "./job-actions-types"
import { footerPlan, jobBar } from "./job-footer-model"
import { jobCollect, jobFacts, type JobFacts } from "./job-panel-model"
import { activeHeader, bandOfFacts, billingOf, focusVisitOf, lateNoticeOf, pageService, pastVisitsOf, propertyOfJob, propertyRowsOf, showVisitsCard } from "./job-page-model"
import { Notice } from "@/components/blocks/Notice"
import { JobFooter, useJobActs } from "./JobFooter"
import { CancelJobDialog, NewVisitDialog } from "./JobDialogs"
import { JobCollectDialog } from "./JobCollect"
import { JobLinesSection } from "./JobLinesSection"
import { JobQuoteLink } from "./JobQuoteLink"
import { JobVisits } from "./JobVisits"
import { MoneyPill, StagePill } from "./JobPills"
import { PanelNotes } from "./PanelNotes"
import { JobPhotos, showJobPhotos } from "./PanelPhotos"
import { VisitChecklist } from "./VisitChecklist"
import { PropertyFields } from "./PropertyFields"
import { CancelDialog, ChangePassDialog, PassSeasonView } from "./PassPanel"
import { RecordHost } from "./RecordHost"
import { useRunner } from "./use-runner"
import { VisitFooter } from "./VisitFooter"
import { visitFooter } from "./visit-collect-model"
import { dayOfVisit, visitFacts } from "./visit-panel-model"
import type { VisitActions } from "./visit-actions-types"
import { ReminderConfirm } from "./invoices/InvoiceDialogs"
import type { InvoiceActions } from "./invoices/invoice-actions-types"
import { initialRecord } from "@/lib/admin/record-url"

// The job as a page of its own, on real data, in the shape of the prototype's (`design/JobPage.tsx`, `design/JobPageTrips.tsx`; docs/plans/2026-12-07-build-plan.md,
// Stage 4): the service as the title with "for <customer>" under it (a Season Pass is "Season Pass 2027"), its stage, pass and money pills, the actions at
// the top right, the summary band (When or Next visit, Who, Where, Total with its money word), then Visits, What's included (or the season for a pass),
// Photos, Billing and Messages; the aside holds the one CustomerCard, the Property and Notes and history, last. The visit that leads the job (the next one
// ahead, else the last) is acted on in place: its own buttons (Schedule, Move, Mark complete, On my way, Collect, Undo complete, Refund, Edit, Send a text,
// Cancel visit) are the page's, with the job's own (Add a line, New visit, Change the pass, Send card link, Resend confirmation, Cancel job or pass) under More.
// A job waiting on a quote leads with Add a line. Every visit row opens that visit in place (the visit panel stays available from the Schedule).
// Client; the route's page.tsx supplies the data and the actions.

export interface JobScreenProps {
  data: AdminData
  today: string
  jobId: string
  /** a visit open over the page on first render (`?visit=`) */
  defaultVisitId?: string
  readOnly?: boolean
  /** a technician: the page shows no Edit on the Property (docs/ROLES.md) */
  tech?: boolean
  actions?: JobActions
  visitActions?: VisitActions
}

function Aside({ facts, data, today, focus, readOnly, tech, actions, visitActions }: { facts: JobFacts; data: AdminData; today: string; focus: Visit | undefined; readOnly: boolean; tech: boolean; actions?: JobActions; visitActions?: VisitActions }) {
  const router = useRouter()
  const [editingYard, setEditingYard] = useState(false)
  const { row, client, job } = facts
  const { id: propertyId, yard } = propertyOfJob(facts, focus)
  const rows = propertyRowsOf(yard, !readOnly)
  const canEditYard = !readOnly && !tech && Boolean(propertyId && yard && visitActions)
  const past = pastVisitsOf(data, job.id, propertyId, today)
  const street = row.property.split(", ")[0] ?? ""
  const town = row.property.split(", ").slice(1).join(", ")
  const quote = !readOnly && actions?.openQuote && (row.stage === "needs-a-quote" || row.stage === "quoted")
  return (
    <>
      <CustomerCard
        customer={{ id: row.customerId, name: row.name, ...(client?.doNotService ? { doNotService: client.doNotService } : {}) }}
        {...(client?.phone && !readOnly ? { phone: formatPhone(client.phone) } : {})}
        address={[street, town ? `${town}, CO` : ""].filter(Boolean)}
      />
      {quote && (
        <SectionCard title="Quote" id="quote-h">
          <JobQuoteLink jobId={row.id} openQuote={actions!.openQuote!} />
        </SectionCard>
      )}
      {(rows.length > 0 || editingYard) && (
        <SectionCard title="Property" id="property-h" action={canEditYard && !editingYard ? <TextLink onClick={() => setEditingYard(true)}>Edit</TextLink> : undefined}>
          {editingYard && propertyId && yard ? (
            <PropertyFields propertyId={propertyId} yard={yard} actions={visitActions} onDone={() => (setEditingYard(false), router.refresh())} onCancel={() => setEditingYard(false)} />
          ) : (
            <RecordFacts divided rows={rows} />
          )}
        </SectionCard>
      )}
      {propertyId && <PastVisitsCard street={street || "this property"} visits={past.visits} total={past.total} customerId={row.customerId} />}
      {job.timeline ? (
        <SectionCard title="Notes and history" id="notes-h">
          <PanelNotes bare about="job" aboutId={job.id} timeline={job.timeline} addNote={actions?.addNote} />
        </SectionCard>
      ) : job.notes ? (
        <SectionCard title="Notes" id="notes-h">
          <p className="whitespace-pre-line type-admin-body">{job.notes}</p>
        </SectionCard>
      ) : null}
    </>
  )
}

function JobPageBody({ facts, data, today, readOnly = false, tech = false, actions, visitActions }: Omit<JobScreenProps, "defaultVisitId" | "jobId"> & { facts: JobFacts }) {
  const { pending, error, done, run } = useRunner()
  const [adding, setAdding] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancellingJob, setCancellingJob] = useState(false)
  const [changingPass, setChangingPass] = useState(false)
  const [addingLine, setAddingLine] = useState(false)
  const [refunding, setRefunding] = useState<string | null>(null)
  const [reminding, setReminding] = useState(false)
  const [wantCollect, setWantCollect] = useState(false)
  // How is this paid? keeps what it opened with, so after the money arrives it stays to say what happened until it is closed
  const [collect, setCollect] = useState<{ facts: JobFacts; plan: ReturnType<typeof jobCollect> } | null>(null)
  const canAct = !readOnly
  const plan = footerPlan(facts, canAct)
  const passOpen = Boolean(canAct && facts.pass?.status === "active")
  const bar = jobBar(facts, plan, canAct, facts.pass, passOpen)
  const focus = focusVisitOf(facts.visits)
  // Mark complete asks what is paid next: the refreshed facts say once there is something to collect
  if (wantCollect && (facts.bill.canSend || facts.canRecord)) {
    setCollect({ facts, plan: jobCollect(facts, data) })
    setWantCollect(false)
  }
  const jobActs = useJobActs({
    facts: facts,
    nextVisitId: plan.nextVisitId,
    pass: facts.pass,
    pending,
    onCollect: () => setCollect({ facts, plan: jobCollect(facts, data) }),
    onAddVisit: () => setAdding(true),
    onAddLine: () => setAddingLine(true),
    onChangePass: () => setChangingPass(true),
    onSendCardUpdateLink: () => (actions?.pass && facts.pass ? run(() => actions.pass!.sendCardUpdateLink(facts.pass!.id), undefined, "Card update link sent.") : undefined),
    onResendConfirmation: () => (actions?.pass && facts.pass ? run(() => actions.pass!.resendConfirmation(facts.pass!.id), undefined, "Confirmation sent.") : undefined),
    onCancelPass: () => setCancelling(true),
    onCancelJob: () => setCancellingJob(true),
  })
  const { job, row, pass } = facts
  const dayToday = dayOf(today, TIME_ZONE)
  const active = activeHeader(data, focus, dayToday), late = row.stage === "cancelled" ? undefined : lateNoticeOf(focus, dayToday)
  const say = (call: () => Promise<{ ok: boolean }>, said?: string) => run(call as never, undefined, said ?? "")
  const openCollect = () => setCollect({ facts, plan: jobCollect(facts, data) })

  // Who leads the header: a visit when one is ahead (or the last one), unless the job is waiting on a quote line
  const visitLed = canAct && plan.primary !== "add-line" && focus
  let actionsNode: React.ReactNode
  if (visitLed) {
    const vf = visitFacts(data, focus.id, today)
    const vplan = vf ? visitFooter(vf, "all", data.settings.billing?.dueDays) : undefined
    if (vf && vplan) {
      const raw = visitBar(vf, vplan, "all", dayToday)
      const vbar = withoutTextsForOthers({ ...raw, primary: raw.primary === "open-job" ? undefined : raw.primary, secondary: raw.secondary.filter((id) => id !== "open-job"), more: raw.more.filter((id) => id !== "open-job") }, false)
      // the job's own buttons go under More; the visit already says Collect when it leads with it
      const payPage: FooterAction[] = facts.bill.invoice?.payUrl ? [{ label: "Open pay page", href: facts.bill.invoice.payUrl, external: true }] : []
      const extras = [...payPage, ...[...bar.secondary, ...bar.more, ...(bar.destructive ? [bar.destructive] : [])].filter((id) => id !== "open-visit" && id !== "collect" && !(id === "record" && vbar.primary === "collect")).map((id) => jobActs[id])]
      actionsNode = (
        <VisitFooter
          key={focus.id}
          facts={vf}
          people={routePeople(data.settings.people)}
          plan={vplan}
          bar={vbar}
          today={dayToday}
          visitDay={dayOfVisit(focus)}
          pass={vf.pass}
          actions={visitActions}
          collecting={false}
          settled={false}
          onCollect={openCollect}
          onMarkedDone={() => setWantCollect(true)}
          onLeaveCollect={() => undefined}
          destructiveInMenu
          extraMore={extras}
        />
      )
    }
  } else if (canAct && (bar.primary || bar.secondary.length || bar.more.length || bar.destructive)) {
    actionsNode = <JobFooter facts={facts} bar={bar} nextVisitId={plan.nextVisitId} pass={pass} pending={pending} destructiveInMenu onCollect={openCollect} onAddVisit={() => setAdding(true)} onAddLine={() => setAddingLine(true)} onChangePass={() => setChangingPass(true)} onSendCardUpdateLink={jobActs["card-link"].onClick!} onResendConfirmation={jobActs.resend.onClick!} onCancelPass={() => setCancelling(true)} onCancelJob={() => setCancellingJob(true)} />
  }

  const service = pageService(facts)
  const heading = jobHeading({ service, customer: row.name, detail: row.soldOn ? `Sold ${shortDate(row.soldOn)}` : undefined })
  const card = facts.client?.card ?? (pass?.cardLast4 ? { last4: pass.cardLast4 } : undefined)
  const billing = billingOf(facts, card ? { brand: "brand" in card ? (card.brand ?? undefined) : undefined, last4: card.last4 ?? undefined } : undefined, canAct && Boolean(visitActions), canAct && Boolean(visitActions?.remindBill))
  const canceled = row.stage === "cancelled"
  const photosShown = showJobPhotos(data, facts.visits, canceled, job.id)
  const messages = data.messages.filter((m) => facts.visits.some((v) => v.id === m.visitId) || (m.jobId === job.id && (m.kind === "invoice" || m.kind === "invoice-reminder")))
  const refundRow = refunding ? facts.payments.find((p) => p.id === refunding) : undefined
  return (
    <>
      <RecordPage
        crumb={listCrumb("jobs")}
        {...heading}
        badges={
          <>
            {active.since ? <StatusPill status="job-active" data-pill="work" /> : <StagePill stage={row.stage} />}
            {active.note && <span data-slot="on-my-way-sent" className="type-admin-meta text-muted-foreground">{active.note}</span>}
            {late && <span data-slot="late-note" className="type-admin-meta text-muted-foreground">Late</span>}
            {pass && <StatusPill status={pass.status} size="lg" />}
            <MoneyPill money={row.money} />
          </>
        }
        notice={
          done || error || late ? (
            <>
              {late && <Notice tone="page" role="status">{late}</Notice>}
              <p role="status" className="type-admin-body text-muted-foreground empty:hidden">{done}</p>
              <p role="alert" className="type-admin-body text-destructive empty:hidden">{error}</p>
            </>
          ) : undefined
        }
        band={<SummaryBand items={bandOfFacts(facts, focus, active.since)} />}
        aside={<Aside facts={facts} data={data} today={today} focus={focus} readOnly={readOnly} tech={tech} actions={actions} visitActions={visitActions} />}
        actions={actionsNode}
      >
        {pass ? (
          <SectionCard title="Season Pass" id="pass-h">
            <PassSeasonView pass={pass} today={today} money={row.moneyText} idPrefix="job-pass" withAccess={false} />
          </SectionCard>
        ) : (
          <>
            {showVisitsCard(facts) && (
              <SectionCard title="Visits" id="visits-h" flush>
                <JobVisits visits={facts.visits} today={today} pass={pass} money={row.money} />
              </SectionCard>
            )}
            <SectionCard title="What's included" id="included-h">
              <JobLinesSection bare jobId={job.id} lines={facts.lines} total={row.total} tax={facts.tax} data={data} editable={canAct && facts.canEditLines} actions={actions} adding={addingLine} onAddingChange={setAddingLine} addInFooter />
            </SectionCard>
          </>
        )}
        {focus && !canceled && <VisitChecklist key={focus.id} visitId={focus.id} actions={visitActions?.checklist} tech={tech} />}
        {photosShown && (
          <SectionCard title="Photos" id="photos-h">
            <JobPhotos headless data={data} visits={facts.visits} jobId={job.id} readOnly={readOnly} actions={actions?.photos} first={row.name.split(" ")[0] ?? row.name} canceled={canceled} />
          </SectionCard>
        )}
        <BillingCard data={{ billing }} onRefund={visitActions ? (r) => setRefunding(r.id) : undefined} onRemind={visitActions?.remindBill && canAct ? () => setReminding(true) : undefined} />
        <SectionCard title="Messages" id="messages-h">
          <MessageTable messages={messages} to={{ sms: readOnly ? "" : formatPhone(facts.client?.phone ?? ""), email: readOnly ? "" : (facts.client?.email ?? "") }} toolbar={false} compact />
        </SectionCard>
      </RecordPage>
      {pass && passOpen && <ChangePassDialog pass={pass} actions={actions?.pass} run={(call, said) => say(call, said)} open={changingPass} onOpenChange={setChangingPass} />}
      {pass && canAct && <CancelDialog pass={pass} open={cancelling} onOpenChange={setCancelling} onCancel={actions?.pass?.cancel} />}
      {collect && <JobCollectDialog facts={collect.facts} {...collect.plan} open onOpenChange={(o) => !o && setCollect(null)} actions={actions} visitActions={visitActions} />}
      {canAct && facts.canCancel && <CancelJobDialog jobId={job.id} held={facts.held} open={cancellingJob} onOpenChange={setCancellingJob} onCancel={actions?.cancelJob} />}
      {canAct && facts.canAddVisit && <NewVisitDialog jobId={job.id} data={data} today={today} open={adding} onOpenChange={setAdding} actions={actions} />}
      {reminding && facts.bill.invoice && visitActions?.remindBill && (
        <ReminderConfirm
          contact={{ first: row.name.split(" ")[0] ?? row.name, channel: facts.client?.phone ? "text" : "email", phone: facts.client?.phone ? formatPhone(facts.client.phone) : "", email: facts.client?.email ?? "" }}
          invoice={{ id: facts.bill.invoice.id, number: facts.bill.invoice.number }}
          actions={{ remind: (id: string) => visitActions.remindBill!(id) } as unknown as InvoiceActions}
          onClose={() => setReminding(false)}
        />
      )}
      {refundRow && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setRefunding(null)}
          title={`Refund ${money(refundRow.amount)}?`}
          message={`Takes back the ${money(refundRow.amount)} recorded for this job. It is a refund row on the job and nothing is deleted.`}
          destructive
          confirmLabel={`Refund ${money(refundRow.amount)}`}
          onConfirm={visitActions ? () => visitActions.refundPayment(refundRow.id) : undefined}
          log={`refund ${refundRow.id}`}
        />
      )}
    </>
  )
}

export function JobScreen({ defaultVisitId, visitActions, ...rest }: JobScreenProps) {
  const facts = jobFacts(rest.data, rest.jobId, rest.today)
  if (!facts) return null
  return (
    <RecordHost data={rest.data} today={rest.today} readOnly={rest.readOnly} visitActions={visitActions} jobActions={rest.actions} initial={initialRecord({ visitId: defaultVisitId })}>
      <div data-slot="job-screen">
        <JobPageBody {...rest} facts={facts} visitActions={visitActions} />
      </div>
    </RecordHost>
  )
}
