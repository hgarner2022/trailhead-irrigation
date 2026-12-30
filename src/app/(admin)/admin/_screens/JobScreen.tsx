"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { BillingCard } from "./design/BillingCard"
import { MessageTable } from "@/components/blocks/MessageTable"
import { RecordPage } from "@/components/blocks/RecordPage"
import type { FooterAction } from "@/components/blocks/RecordFooter"
import { SectionCard } from "@/components/blocks/SectionCard"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { listCrumb } from "@/components/blocks/admin-nav"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE, money } from "@/lib/admin/format"
import { routePeople } from "@/lib/admin/people"
import { withoutTextsForOthers, visitBar } from "./visit-bar-model"
import type { AdminData } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { needsAddress } from "@/lib/admin/address-needed"
import { placeOf } from "@/lib/admin/properties"
import { AddressNeeded, type AddressEdit } from "./AddressFields"
import { addressEditOf } from "./address-edit"
import type { JobActions } from "./job-actions-types"
import { footerPlan, jobBar, soleVisitOf } from "./job-footer-model"
import { collectAmount } from "./jobs-model"
import { jobCollect, jobFacts, waitsForVisit, withVisitDone, type JobFacts } from "./job-panel-model"
import { activeHeader, bandOfFacts, billingOf, focusVisitOf, lateNoticeOf, openTripOf, pageHeading, propertyOfJob, showVisitsCard } from "./job-page-model"
import { Notice } from "@/components/blocks/Notice"
import { JobFooter, useJobActs } from "./JobFooter"
import { CancelJobDialog, NewVisitDialog } from "./JobDialogs"
import { JobCollectDialog } from "./JobCollect"
import { JobLinesSection } from "./JobLinesSection"
import { JobVisitTrips } from "./JobVisitTrips"
import { JobAside } from "./JobAside"
import { MoneyPill, StagePill } from "./JobPills"
import { JobPhotos, showJobPhotos } from "./PanelPhotos"
import { VisitChecklist } from "./VisitChecklist"
import { CancelDialog, ChangePassDialog, PassSeasonView } from "./PassPanel"
import { RecordHost } from "./RecordHost"
import { useRunner } from "./use-runner"
import { VisitFooter } from "./VisitFooter"
import { useVisitDone } from "./use-visit-done"
import { visitFooter } from "./visit-collect-model"
import { dayOfVisit, kindLabel, visitFacts } from "./visit-panel-model"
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
// A job waiting on a quote leads with Add a line. A job with more than one visit, and every Season Pass, has the prototype's Visits card instead
// (`JobVisitTrips`, `design/JobPageTrips.tsx`): each visit a row that opens in place with its own buttons, checklist, photos and notes, one at a time,
// and the header holds only the job's (or the pass's) own buttons. `?visit=` opens that row; a visit of another job opens in the panel.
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
  /** the property's address, corrected in the Property card's Edit and added from the notice; left out it is built from `visitActions` (`addressEditOf`), and a technician's page has none */
  address?: AddressEdit
  actions?: JobActions
  visitActions?: VisitActions
}

function JobPageBody({ facts, data, today, readOnly = false, tech = false, address: given, actions, visitActions, openTrip, onOpenTrip, scrollToTrip, onVisitDone }: Omit<JobScreenProps, "defaultVisitId" | "jobId"> & { onVisitDone: (visitId: string) => void; facts: JobFacts; openTrip: string | null; onOpenTrip: (id: string | null) => void; scrollToTrip: boolean }) {
  const { pending, error, done, run } = useRunner()
  const [adding, setAdding] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancellingJob, setCancellingJob] = useState(false)
  const [changingPass, setChangingPass] = useState(false)
  const [addingLine, setAddingLine] = useState(false)
  const [refunding, setRefunding] = useState<string | null>(null)
  const [reminding, setReminding] = useState(false)
  // How is this paid? keeps what it opened with, so after the money arrives it stays to say what happened until it is closed
  const [collect, setCollect] = useState<{ facts: JobFacts; plan: ReturnType<typeof jobCollect>; visit?: { id: string; label: string } } | null>(null)
  const canAct = !readOnly
  // the visits open in place: the header holds the job's own buttons, and Open visit is the row itself
  const inPlace = showVisitsCard(facts)
  const planned = footerPlan(facts, canAct)
  const plan = inPlace && planned.primary === "open-visit" ? { primary: null } : planned
  const passOpen = Boolean(canAct && facts.pass?.status === "active")
  const bar = jobBar(facts, plan, canAct, facts.pass, passOpen)
  const focus = focusVisitOf(facts.visits)
  const at = propertyOfJob(facts, focus).id
  const place = placeOf(facts.client, at)
  const address = given ?? (readOnly || tech ? undefined : addressEditOf({ propertyId: at, street: place.address, town: place.town }, visitActions))
  // Mark complete asks what is paid next, with the visit just marked read as complete whether or not the refreshed data is here yet
  const askPaid = (visitId: string) => {
    onVisitDone(visitId)
    const now = jobFacts(withVisitDone(data, visitId, dayOf(today, TIME_ZONE)), facts.job.id, today)
    if (now && (now.bill.canSend || now.canRecord)) setCollect({ facts: now, plan: jobCollect(now, data) })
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
  const yardZones = propertyOfJob(facts).yard?.zones ?? undefined
  const dayToday = dayOf(today, TIME_ZONE)
  const active = activeHeader(data, focus, dayToday), late = row.stage === "cancelled" ? undefined : lateNoticeOf(focus, dayToday)
  const say = (call: () => Promise<{ ok: boolean }>, said?: string) => run(call as never, undefined, said ?? "")
  // A visit's button says that visit's amount. Where the job as a whole would ask for another, the dialog is the visit's own.
  const openCollect = (visitId?: string) => {
    const vf = visitId ? visitFacts(data, visitId, today) : undefined
    const vplan = vf ? visitFooter(vf, "all", data.settings.billing?.dueDays) : undefined
    if (vf && vplan?.plan && vplan.unpaid > 0 && vplan.unpaid !== collectAmount(facts.row))
      return setCollect({ facts, plan: { plan: vplan.plan, visitId: vf.visit.id }, visit: { id: vf.visit.id, label: kindLabel(vf.visit) } })
    setCollect({ facts, plan: jobCollect(facts, data) })
  }

  // Who leads the header: a visit when one is ahead (or the last one), unless the job is waiting on a quote line
  const visitLed = canAct && !inPlace && plan.primary !== "add-line" && focus
  let actionsNode: React.ReactNode
  if (visitLed) {
    const vf = visitFacts(data, focus.id, today)
    const vplan = vf ? visitFooter(vf, "all", data.settings.billing?.dueDays) : undefined
    if (vf && vplan) {
      const raw = visitBar(vf, vplan, "all", dayToday)
      const vbar = withoutTextsForOthers({ ...raw, primary: raw.primary === "open-job" ? undefined : raw.primary, secondary: raw.secondary.filter((id) => id !== "open-job"), more: raw.more.filter((id) => id !== "open-job") }, false)
      // the job's own buttons go under More; the visit already says Collect when it leads with it
      const payPage: FooterAction[] = facts.bill.invoice?.payUrl ? [{ label: "Open pay page", href: facts.bill.invoice.payUrl, external: true }] : []
      // a job with one visit has ONE cancel: the visit's own becomes "Cancel job" (the whole job, told or not in its dialog) and the job's plain one is not listed
      const whole = vbar.destructive === "cancel" && (actions?.cancelJob || !visitActions) && soleVisitOf(facts)?.id === focus.id ? { jobId: job.id, held: facts.held, cancel: actions?.cancelJob } : undefined
      const extras = [...payPage, ...[...bar.secondary, ...bar.more, ...(bar.destructive ? [bar.destructive] : [])].filter((id) => id !== "open-visit" && id !== "collect" && !(id === "cancel-job" && whole) && !(id === "record" && (vbar.primary === "collect" || vbar.more.includes("collect")))).map((id) => jobActs[id])]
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
          onCollect={() => openCollect(focus.id)}
          onMarkedDone={() => askPaid(focus.id)}
          onLeaveCollect={() => undefined}
          destructiveInMenu
          extraMore={extras}
          wholeJob={whole}
        />
      )
    }
  } else if (canAct && (bar.primary || bar.secondary.length || bar.more.length || bar.destructive)) {
    actionsNode = <JobFooter facts={facts} bar={bar} nextVisitId={plan.nextVisitId} pass={pass} pending={pending} destructiveInMenu onCollect={() => openCollect()} onAddVisit={() => setAdding(true)} onAddLine={() => setAddingLine(true)} onChangePass={() => setChangingPass(true)} onSendCardUpdateLink={jobActs["card-link"].onClick!} onResendConfirmation={jobActs.resend.onClick!} onCancelPass={() => setCancelling(true)} onCancelJob={() => setCancellingJob(true)} />
  }

  const heading = pageHeading(facts)
  const missing = canAct && !tech && address && needsAddress(address.street) ? address : undefined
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
            {/* an active pass says nothing the other pills don't (Hannah, Dec 30 2026): only Pending, Canceled and Expired are drawn */}
            {pass && pass.status !== "active" && <StatusPill status={pass.status} size="lg" />}
            <MoneyPill money={row.money} />
          </>
        }
        notice={
          done || error || late || missing ? (
            <>
              {missing && <AddressNeeded edit={missing} />}
              {late && <Notice tone="page" role="status">{late}</Notice>}
              <p role="status" className="type-admin-body text-muted-foreground empty:hidden">{done}</p>
              <p role="alert" className="type-admin-body text-destructive empty:hidden">{error}</p>
            </>
          ) : undefined
        }
        band={<SummaryBand items={bandOfFacts(facts, focus, active.since)} />}
        aside={<JobAside facts={facts} data={data} today={today} focus={focus} readOnly={readOnly} tech={tech} address={address} actions={actions} visitActions={visitActions} />}
        actions={actionsNode}
      >
        {inPlace && (
          <SectionCard title="Visits" id="visits-h" flush>
            <JobVisitTrips data={data} today={today} visits={facts.visits} pass={pass} money={row.money} openId={openTrip} onOpenChange={onOpenTrip} scrollToOpen={scrollToTrip} readOnly={readOnly} tech={tech} visitActions={visitActions} onCollect={openCollect} onMarkedDone={askPaid} />
          </SectionCard>
        )}
        {pass && (
          <SectionCard title="Season Pass" id="pass-h">
            <PassSeasonView pass={pass} today={today} money={row.moneyText} idPrefix="job-pass" withAccess={false} variant={inPlace ? "customer" : undefined} />
          </SectionCard>
        )}
        {(!pass || inPlace) && (
          <SectionCard title="What's included" id="included-h">
            <JobLinesSection bare jobId={job.id} lines={facts.lines} total={row.total} tax={facts.tax} data={data} zones={yardZones} editable={canAct && facts.canEditLines} actions={actions} adding={addingLine} onAddingChange={setAddingLine} addInFooter />
          </SectionCard>
        )}
        {!inPlace && focus && !canceled && <VisitChecklist key={focus.id} visitId={focus.id} actions={visitActions?.checklist} tech={tech} />}
        {!inPlace && photosShown && (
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
      {collect && <JobCollectDialog facts={collect.facts} {...collect.plan} visit={collect.visit} open onOpenChange={(o) => !o && setCollect(null)} actions={actions} visitActions={visitActions} />}
      {canAct && facts.canCancel && <CancelJobDialog jobId={job.id} held={facts.held} open={cancellingJob} onOpenChange={setCancellingJob} onCancel={actions?.cancelJob} />}
      {canAct && facts.canAddVisit && <NewVisitDialog jobId={job.id} data={data} zones={yardZones} quoted={waitsForVisit(facts)} today={today} open={adding} onOpenChange={setAdding} actions={actions} />}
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

export function JobScreen({ defaultVisitId, visitActions, data: given, ...props }: JobScreenProps) {
  const [data, onVisitDone] = useVisitDone(given, props.today)
  const rest = { ...props, data }
  const facts = jobFacts(rest.data, rest.jobId, rest.today)
  const inPlace = Boolean(facts && showVisitsCard(facts))
  const ownVisit = (id: string | undefined) => Boolean(id && facts?.visits.some((v) => v.id === id))
  // one visit open at a time in the Visits card: the address's when it is this job's, else the one that leads
  const [openTrip, setOpenTrip] = useState<string | null>(() => (facts && inPlace ? openTripOf(facts.visits, defaultVisitId) : null))
  const [scrollToTrip, setScrollToTrip] = useState(() => inPlace && ownVisit(defaultVisitId))
  if (!facts) return null
  // a visit of this job opens its row on the page (Open visit, a note's link); any other visit opens in the panel
  const onOpenVisit = inPlace ? (id: string) => (ownVisit(id) ? (setOpenTrip(id), setScrollToTrip(true)) : false) : undefined
  const initial = inPlace && ownVisit(defaultVisitId) ? undefined : initialRecord({ visitId: defaultVisitId })
  return (
    <RecordHost data={rest.data} today={rest.today} readOnly={rest.readOnly} visitActions={visitActions} jobActions={rest.actions} initial={initial} onOpenVisit={onOpenVisit}>
      <div data-slot="job-screen">
        <JobPageBody {...rest} facts={facts} visitActions={visitActions} openTrip={openTrip} onOpenTrip={(id) => (setOpenTrip(id), setScrollToTrip(false))} scrollToTrip={scrollToTrip} onVisitDone={onVisitDone} />
      </div>
    </RecordHost>
  )
}
