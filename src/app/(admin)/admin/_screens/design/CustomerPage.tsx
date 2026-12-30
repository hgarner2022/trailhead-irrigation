"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { CalendarDays, CreditCard, Receipt, Ticket } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/blocks/EmptyState"
import { NotesAndHistory } from "@/components/blocks/NotesAndHistory"
import { Photos } from "@/components/blocks/Photos"
import { RecordFooter, type FooterAction } from "@/components/blocks/RecordFooter"
import { CheckDeliveryButton, type CheckDeliveryResult } from "@/components/blocks/CheckDeliveryButton"
import { RecordPage } from "@/components/blocks/RecordPage"
import { RecordFacts } from "@/components/blocks/RecordPanel"
import { CustomerCard } from "@/components/blocks/CustomerCard"
import { SectionCard } from "@/components/blocks/SectionCard"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand, type SummaryItem } from "@/components/blocks/SummaryBand"
import { useToast } from "@/components/blocks/Toast"
import { useUndoToast } from "@/components/blocks/Toast"
import { DoNotServiceTag } from "@/components/blocks/DoNotServiceTag"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { customerStatusOf } from "@/lib/customers/status"
import type { AdminData, Yard } from "@/lib/admin/types"
import { NewJob } from "../NewJob"
import { needsAddress } from "@/lib/admin/address-needed"
import { AddressNeeded, backToProperty, type AddressEdit } from "../AddressFields"
import { PropertyFields } from "../PropertyFields"
import { TextDialog } from "../VisitEditText"
import { ReminderConfirm } from "../invoices/InvoiceDialogs"
import type { Outcome } from "../action-types"
import type { VisitActions } from "../visit-actions-types"
import { ConsentCard } from "./ConsentCard"
import { SeasonPassCard } from "./CustomerPassCard"
import { CustomerBilling } from "./CustomerBilling"
import { LiveCollect, LiveRefund, type RecordPayment } from "./CustomerMoneyDialogs"
import { CollectDialog, CopyDialog, EditDetailsDialog, LiveDelete, MergeDialog, contactOf, type EditedDetails } from "./CustomerDialogs"
import { MessagesTable, JobsTable } from "./CustomerTables"
import { cardLinkCopy, deleteCustomerCopy, mergeCopy, refundCopy } from "./confirm-copy"
import { AS_OF, STATUS_PILL, type CustomerPageData, type PropertyPrototype } from "./customer-fixtures"
import { CustomerQuotes } from "./CustomerQuotes"
import { MessageDialog } from "./MessageDialog"
import { ReminderDialog } from "./ReminderDialog"
import { NOW, noteOk } from "./job-fixtures"
import { TextLink } from "@/components/blocks/TextLink"
import { customerHeading } from "@/lib/admin/record-title"
import { listCrumb } from "@/components/blocks/admin-nav"
import { jobUrl } from "@/lib/admin/links"
import { customerHeader, type CustomerDialog, type HeaderAct } from "./customer-page-actions"
import { TECH_HIDDEN_FACTS } from "./record-page-model"

// The customer page (Hannah: "update the customer layout to look like this"), on the page frame of the job page and the rules of
// docs/plans/2026-11-19-admin-page-layout-research.md and her rules of Nov 19 2026. Header: the name, the badges, and the actions at the top
// right: New job (primary), Send a message, Collect payment when anything is unpaid, More (Edit, New quote, Send card link, Merge, and Delete only
// while nothing has happened). The summary band: Next visit, Unpaid, Season Pass, Card on file; each scrolls to its section on this page (Jobs, Billing, Season Pass, the card row)
// and none leaves it, since the job, the invoice and the pass are each linked once in their own section (Hannah, Nov 25 2026: "Too many links"); a cell with nothing behind it is plain. Main column: Jobs, Quotes (Nov 22 2026, with New quote), Season Pass, Billing, Messages, Photos, Notes and history. Aside: Contact (with how
// to reach them: the one `CustomerCard` with no name, since a page never links to itself), Property (the address is text), Consent. A job's name is its row's one link. Every action that reaches the customer or their money confirms in a dialog
// with the effect and the customer's channel; a result is a toast, never a message in a section. Pure props, nothing wired.

export type { CustomerDialog }

/**
 * The live admin's side of the page (docs/plans/2026-12-07-build-plan.md, stage 4): the reviewed page on real data. Every button of the old customer panel is here,
 * on the page: New job and Sell a Season Pass open the New job sheet (`data`, `actions.createVisit`, `actions.sellPass`), Send a text is the live text dialog,
 * Edit saves name, phone and email (`onSaveDetails`), the Property card's Edit opens the yard's fields in place (`actions.updateProperty`), Send card link
 * and Check delivery and Add note and Record phone opt-out run their actions, and Remind runs `onRemind`. Since Dec 16 2026: Archive customer and Unarchive
 * (`onArchive`, `onUnarchive`), the Do not service box of Edit (saved by `onSaveDetails`) and the Consent card's Contact by (`onContactBy`). What has no backend
 * yet stays out (Merge, and the marketing text switch: nothing sends marketing texts). The email marketing switch (`onEmailOffers`) is live since Dec 17 2026, and the customer's own Photos (`customerPhotosOf`, no Remove). Since Dec 17 2026: Delete customer (`onDelete`, `customers.delete`), offered as in the
 * prototype only while nothing has happened (`untouched`, from `customers.get`'s `deletable`), then the Customers list with the prototype's toast. Since Dec 17 2026: Collect payment (`onRecordPayment`, the open invoice
 * or the oldest complete and unpaid job) and Refund on a payment row (`actions.refundPayment`), both through `CustomerMoneyDialogs.tsx`.
 */
export interface LiveCustomer {
  data: AdminData
  /** ISO datetime of now: the status, the season and the notes read from it */
  today: string
  actions: VisitActions
  /** the first property, for Edit property; absent when the customer has none */
  property?: { id: string; yard: Yard }
  /** that property's address, corrected in Edit property and added from the notice (`addressEditOf`); a technician's page hands none in */
  address?: AddressEdit
  /** the pass the card link hangs on (the customer's newest) */
  passId?: string
  onSaveDetails: (v: EditedDetails) => Promise<Outcome>
  onRemind: (invoiceId: string, number: string) => Promise<Outcome>
  /** Collect payment: `payments.record` on a job (a check, Venmo or cash; it settles the job's open invoice); absent for a technician */
  onRecordPayment?: RecordPayment
  /** Archive customer (`customers.archive`); absent for a technician */
  onArchive?: () => Promise<Outcome>
  /** Unarchive, from the banner and the archive toast's Undo (`customers.unarchive`) */
  onUnarchive?: () => Promise<Outcome>
  /** the Consent card's Contact by (`customers.setContactBy`) */
  onContactBy?: (contactBy: "text" | "email" | "both") => Promise<Outcome>
  /** the Consent card's email marketing switch (`customers.setEmailMarketing`): on with how the customer said yes, off at once; the page reads the new consent back */
  onEmailOffers?: (on: boolean, note?: string) => Promise<Outcome>
  /** Delete customer (`customers.delete`): only a customer with nothing yet; absent for a technician */
  onDelete?: () => Promise<Outcome>
}

const scrollTo = (id: string) => () => {
  const el = document.getElementById(id)
  el?.scrollIntoView({ behavior: "smooth", block: "center" })
}

export function bandOf(d: CustomerPageData, tech = false): SummaryItem[] {
  const { next, unpaid, pass, card } = d.band
  const hasUnpaid = d.unpaid !== undefined || Boolean(unpaid.invoiceId)
  const all: SummaryItem[] = [
    { label: "Next visit", value: next.value, sub: next.sub, subOnPhone: true, icon: CalendarDays, ...(next.jobId ? { onClick: scrollTo("jobs-h") } : {}) },
    { label: "Unpaid", value: unpaid.value, sub: unpaid.sub, tone: unpaid.alert ? "alert" : "plain", icon: Receipt, ...(hasUnpaid ? { onClick: scrollTo("billing-h") } : {}) },
    { label: "Season Pass", value: pass.value, sub: pass.sub, icon: Ticket, ...(pass.jobId && d.area.kind === "pass" ? { onClick: scrollTo("pass-h") } : {}) },
    { label: "Card on file", value: card.value, sub: card.sub, icon: CreditCard, ...(d.billing.card ? { onClick: scrollTo("card-row") } : {}) },
  ]
  // a technician reads no money about the customer: not what they owe, not the card on file (Dec 3 2026)
  return tech ? all.filter((i) => i.label !== "Unpaid" && i.label !== "Card on file") : all
}

export interface CustomerPageProps extends PropertyPrototype {
  customer: CustomerPageData
  /** the dialog open on first render (the stories that show one) */
  initialDialog?: CustomerDialog
  /** the Consent dialog open on first render (the stories that show one) */
  initialConsent?: "opt-in" | "history" | null
  /** draw the prototype features with no backend yet (Archive, Merge, Delete, Do not service, Quotes, Collect payment here, the customer's Photos); off, they are hidden (decision 2) */
  unbuilt?: boolean
  /** a technician: no header actions, no Billing, no Edit, the yard without its gate code, access note and contact phone */
  readOnly?: boolean
  /** a technician: the page without its money (no Unpaid or Card on file tile, no Billing, no Collect payment, no Send card link) and without Edit; the gate code, access note and contact phone do not show (`gateYard`) */
  tech?: boolean
  /** the Messages card's Check delivery (`messages.refreshDelivery`); without it the button only logs */
  onCheckDelivery?: () => Promise<CheckDeliveryResult>
  /** Record phone opt-out in the Consent card (`recordMarketingOptOut`) */
  onOptOut?: () => Promise<{ ok: true } | { ok: false; message: string }>
  /** the live admin: real data, real actions */
  live?: LiveCustomer
}

export function CustomerPage({ customer: d, initialDialog = null, initialConsent = null, unbuilt = false, readOnly = false, tech = false, onCheckDelivery, onOptOut, propertyCard, onNewJob, live }: CustomerPageProps) {
  const router = useRouter()
  const [editingYard, setEditingYard] = useState(false)
  const [dialog, setDialog] = useState<CustomerDialog>(initialDialog)
  // the payment or invoice row a refund or a reminder was opened from
  const [row, setRow] = useState<{ id?: string; number?: string; amount: string; how?: string; methodLabel?: string; due?: string; pastDue?: boolean } | null>(null)
  const toast = useToast()
  const undoToast = useUndoToast()
  // The status is read from the facts by `customerStatusOf`; Archive is the one status the office sets, so it is the one piece of state here.
  // In the live admin both are the customer's own row, read again after each action; in a story they are state.
  const [archivedState, setArchivedAt] = useState(unbuilt ? (d.statusFacts.archivedAt ?? null) : null)
  const [dnsState, setDns] = useState(unbuilt ? d.doNotService : undefined)
  const archivedAt = live ? (d.statusFacts.archivedAt ?? null) : archivedState
  const dns = live ? d.doNotService : dnsState
  const unarchive = async () => {
    if (!live) return (setArchivedAt(null), toast(`${d.firstName} is back on the Customers list`))
    const out = await live.onUnarchive!()
    toast(out.ok ? `${d.firstName} is back on the Customers list` : out.message)
  }
  const [history, setHistory] = useState<typeof d.notes>([])
  const nowIso = live?.today ?? NOW.toISOString()
  const status = customerStatusOf({ ...d.statusFacts, archivedAt }, live ? nowIso.slice(0, 10) : AS_OF)
  const openJobs = d.jobs.filter((j) => j.open && j.status !== "cancelled")
  const pill = STATUS_PILL[status]
  const c = contactOf(d)
  const close = () => setDialog(null)
  const open = (which: CustomerDialog) => () => setDialog(which)
  // the header's buttons are `customerHeader` (pure); selling a pass lives there and in New job, never in a card of its own
  const header = customerHeader({ id: d.id, telHref: d.contact.phone.href, unpaid: d.unpaid !== undefined || Boolean(d.collect), tech, hasPass: d.area.kind === "pass" && d.area.pass.status === "active", archived: Boolean(archivedAt), untouched: Boolean(d.untouched), unbuilt, readOnly, live: Boolean(live), canCardLink: Boolean(live?.passId || live?.actions.sendCustomerCardLink), canArchive: Boolean(live?.onArchive), canDelete: Boolean(live?.onDelete), canCollect: Boolean(live?.onRecordPayment && d.collect) })
  const act = (a: HeaderAct): FooterAction => (onNewJob && a.label === "New job" ? { label: a.label, onClick: onNewJob } : a.dialog ? { label: a.label, onClick: open(a.dialog) } : { label: a.label, href: a.href })
  const property = tech || readOnly ? d.property.filter(([k]) => !TECH_HIDDEN_FACTS.includes(String(k))) : d.property
  const optOut = async () => {
    const out = await onOptOut!()
    toast(out.ok ? "Marketing opt-out recorded." : out.message)
    return out.ok
  }
  const pay = row ?? (d.billing.payments[0] ? { amount: d.billing.payments[0].amount, how: d.billing.payments[0].how.split(" ")[0]!.toLowerCase() } : undefined)
  const inv = row?.number ? row : d.openInvoice ? { number: d.openInvoice.number, amount: d.openInvoice.amount, due: d.openInvoice.due, pastDue: false } : undefined
  const sentVia = d.contact.channel === "text" ? "texted" : "emailed"
  const quiet = (variant?: string) => variant === "quiet"
  return (
    <>
      <RecordPage
        crumb={listCrumb("customers")}
        {...customerHeading({ name: d.name, detail: d.subtitle })}
        badges={
          <>
            <StatusPill status={pill.status} label={pill.label} size="lg" />
            {d.pills.filter((p) => p.status !== "owed" && p.status !== "overdue").map((p) => <StatusPill key={p.label ?? p.status} status={p.status} label={p.label} size="lg" />)}
            {dns && <DoNotServiceTag reason={dns.reason} />}
          </>
        }
        notice={
          (unbuilt || live) && archivedAt ? (
            <p data-slot="archived-banner" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-5 py-3 type-ui-small shadow-sm">
              <span>Archived {d.archivedOn ?? "Nov 14"}. New work brings them back.</span>
              {(!live || live.onUnarchive) && (
                <Button type="button" variant="outline" onClick={() => void unarchive()}>
                  Unarchive
                </Button>
              )}
            </p>
          ) : live?.address && !tech && needsAddress(live.address.street) ? (
            <AddressNeeded edit={live.address} />
          ) : undefined
        }
        band={<SummaryBand items={bandOf(d, tech)} />}
        asideLabel="About this customer"
        actions={header ? <RecordFooter primary={act(header.primary)} secondary={header.secondary.map(act) as [FooterAction] | [FooterAction, FooterAction]} more={header.more.map(act)} destructive={header.destructive && act(header.destructive)} destructiveInMenu /> : undefined}
        aside={
          <>
            <CustomerCard title="Contact" id="contact-h" phone={d.contact.phone.text} email={d.contact.email} action={readOnly || tech ? undefined : <TextLink onClick={open("edit")}>Edit</TextLink>} />
            {propertyCard ?? <SectionCard title="Property" id="property-h" action={readOnly || tech ? undefined : live ? (live.property && !editingYard ? <TextLink onClick={() => setEditingYard(true)}>Edit</TextLink> : undefined) : <TextLink onClick={open("edit")}>Edit</TextLink>}>
              {live?.property && editingYard ? (
                <PropertyFields propertyId={live.property.id} yard={live.property.yard} address={live.address} actions={live.actions} onDone={() => (setEditingYard(false), live.address && backToProperty())} onCancel={() => setEditingYard(false)} />
              ) : (
                <RecordFacts divided rows={[["Address", live?.address && needsAddress(d.address[0]) ? "Address needed" : d.address.filter(Boolean).join(", ")], ...property]} />
              )}
            </SectionCard>}
            {!readOnly && <ConsentCard key={live ? d.consent.history.length : undefined} consent={d.consent} firstName={d.firstName} initial={initialConsent} onOptOut={onOptOut && optOut} readOnly={tech} live={Boolean(live)} onContactBy={live?.onContactBy} onEmailMarketing={live?.onEmailOffers} />}
          </>
        }
      >
        <SectionCard title="Jobs" id="jobs-h">
          {d.lastVisit !== undefined && <RecordFacts rows={[["Last visit", d.lastVisit || "None"]]} className="mb-3 mt-0" />}
          {d.jobs.length ? (
            <JobsTable rows={d.jobs} />
          ) : (
            <EmptyState title="No jobs yet" line="Start with a repair, a spring turn-on or a Season Pass. The job and its days show here." action={live ? <Button variant="outline" onClick={open("new-job")}>New job</Button> : <Button asChild variant="outline"><Link href={`/admin/jobs?new=1&customer=${d.id}`}>New job</Link></Button>} />
          )}
        </SectionCard>
        {(unbuilt || live) && <CustomerQuotes quotes={d.quotes ?? []} customerId={d.id} />}
        <SeasonPassCard d={d} today={nowIso} />
        {!readOnly && !tech && <CustomerBilling billing={d.billing} onUpdateCard={open("card-link")} canRefund={!live || Boolean(live.actions.refundPayment)} canCardLink={!live || Boolean(live.passId || live.actions.sendCustomerCardLink)} onRefund={(r) => (setRow({ id: r.id, amount: r.amount, methodLabel: r.methodLabel, how: r.methodLabel.split(" ")[0]!.toLowerCase() }), setDialog("refund"))} onRemind={(r) => (setRow({ id: r.id, number: r.number, amount: r.amount, due: r.due, pastDue: r.status === "overdue" }), setDialog("remind"))} />}
        <SectionCard title="Messages" id="messages-h" action={readOnly ? undefined : <CheckDeliveryButton onCheck={onCheckDelivery} />}>
          <MessagesTable messages={d.messages} to={{ sms: d.contact.phone.text, email: d.contact.email }} />
        </SectionCard>
        {(unbuilt || live) && d.photos.length > 0 && (
          <SectionCard title="Photos" id="photos-h">
            <Photos photos={d.photos} audience="staff" customerName={d.firstName} bare canShow={false} camera={false} heading="Photos from the customer" />
          </SectionCard>
        )}
        <SectionCard title="Notes and history" id="notes-h">
          <NotesAndHistory bare lines={[...history, ...d.notes]} onAddNote={live ? async (text) => { const out = await live.actions.addNote("customer", d.id, text); return out.ok ? { ok: true as const, line: out.data } : out } : noteOk} now={live ? new Date(live.today) : NOW} />
        </SectionCard>
      </RecordPage>

      {live && <TextDialog client={{ id: d.id, phone: d.contact.phone.text ? d.contact.phone.href.replace("tel:", "") : undefined, email: d.contact.email || undefined }} actions={live.actions} open={dialog === "message"} onOpenChange={(o) => !o && close()} contactHidden={false} />}
      {live && (dialog === "new-job" || dialog === "sell-pass") && (
        <NewJob key={dialog} data={live.data} today={live.today} open onOpenChange={(o) => !o && close()} customerId={d.id} actions={live.actions} {...(dialog === "sell-pass" ? { initial: { choice: "season-pass" } } : {})} onCreated={(made) => router.push(jobUrl(made.jobId))} />
      )}
      {!live && dialog === "message" && (
        <MessageDialog facts={{ first: d.firstName, channel: d.contact.channel, email: d.contact.email, phone: d.contact.phone.text, service: "job", amount: d.unpaid ?? "$0", address: d.address[0], dueOn: "", customer: d.name }} onClose={close} onSend={(m) => toast(`${m.channel === "text" ? "Text sent" : "Email sent"} to ${d.firstName}`)} />
      )}
      {dialog === "collect" && !live && <CollectDialog who={c} amount={Number((d.unpaid ?? "$0").replace(/\D/g, ""))} card={d.billing.card} invoice={d.openInvoice} onClose={close} />}
      {dialog === "collect" && live?.onRecordPayment && d.collect && <LiveCollect target={d.collect} contact={{ first: d.firstName, channel: d.contact.channel, phone: d.contact.phone.text, email: d.contact.email }} record={live.onRecordPayment} onClose={close} />}
      {dialog === "refund" && live && row?.id && <LiveRefund payment={{ id: row.id, amount: row.amount, methodLabel: row.methodLabel ?? "" }} refund={live.actions.refundPayment} onClose={close} />}
      {dialog === "card-link" && <CopyDialog copy={cardLinkCopy(c)} onClose={close} onDone={() => (live ? void (live.actions.sendCustomerCardLink ? live.actions.sendCustomerCardLink(d.id) : live.actions.sendCardUpdateLink(live.passId!)).then((out) => toast(out.ok ? `Card link emailed to ${d.firstName}` : out.message)) : toast(`Card link ${sentVia} to ${d.firstName}`))} />}
      {dialog === "refund" && !live && pay && <CopyDialog copy={refundCopy(c, pay.amount, pay.how ?? "card")} onClose={close} onDone={(v) => toast(quiet(v) ? `Refunded ${pay.amount}. ${d.firstName} was not notified.` : `Refunded ${pay.amount}. ${d.firstName} was ${sentVia} a notice.`)} />}
      {dialog === "remind" && inv && live && row?.id && <ReminderConfirm contact={{ first: d.firstName, channel: d.contact.channel, phone: d.contact.phone.text, email: d.contact.email }} invoice={{ id: row.id, number: inv.number! }} actions={{ remind: live.onRemind, record: async () => ({ ok: false, message: "Not from here." }), cancel: async () => ({ ok: false, message: "Not from here." }) }} onClose={close} />}
      {dialog === "remind" && inv && !live && <ReminderDialog who={c} invoice={{ number: inv.number!, amount: inv.amount, service: "job", dueOn: inv.due ?? "", pastDue: inv.pastDue }} onClose={close} onSend={() => toast(`Reminder ${sentVia} to ${d.firstName}`)} />}
      {dialog === "edit" && (
        <EditDetailsDialog
          d={d}
          dns={dns}
          dnsField={unbuilt || Boolean(live)}
          onSave={live?.onSaveDetails}
          onClose={close}
          onDone={(v) => {
            // live: the mark and its line in the history are read back from the customer's own story
            if (live) return void toast("Details saved")
            if (Boolean(v.dns) !== Boolean(dns) || v.dns?.reason !== dns?.reason) setHistory((h) => [{ id: `dns${h.length}`, at: "2026-11-14T15:00:00Z", actor: "Ryan", kind: "event", what: v.dns ? `Marked Do not service${v.dns.reason ? `: ${v.dns.reason}` : ""}` : "Cleared Do not service" }, ...h])
            setDns(v.dns)
            toast("Details saved")
          }}
        />
      )}
      {dialog === "archive" && openJobs.length > 0 && (
        <ConfirmDialog open onOpenChange={(o) => !o && close()} title="Archive customer" blocked={`Open jobs: ${openJobs.map((j) => j.name).join(", ")}. Finish or cancel them first.`} actions="none" slot="archive-refused" />
      )}
      {dialog === "archive" && openJobs.length === 0 && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && close()}
          title="Archive customer"
          message={d.unpaid ? `${d.name} owes ${d.unpaid}. Archive anyway? The invoice stays open and shows on Reports.` : `Archive ${d.name}? They leave the Customers list until Show archived is on. New work brings them back.`}
          confirmLabel="Archive customer"
          destructive
          slot="archive-confirm"
          onConfirm={async () => {
            if (!live) return (setArchivedAt(AS_OF), undoToast(`Archived ${d.name}`, () => setArchivedAt(null)), { ok: true })
            const out = await live.onArchive!()
            if (!out.ok) return out
            undoToast(`Archived ${d.name}`, () => void live.onUnarchive!())
            return { ok: true }
          }}
        />
      )}
      {dialog === "merge" && <MergeDialog d={d} others={["Andrea Daltons (duplicate)", "A. Dalton"]} copy={(o) => mergeCopy(d.name, o)} onClose={close} onDone={(o) => toast(`Merged ${o} into ${d.name}`)} />}
      {dialog === "delete" && !live && <CopyDialog copy={deleteCustomerCopy(d.name)} onClose={close} onDone={() => toast(`Deleted ${d.name}`)} />}
      {dialog === "delete" && live?.onDelete && <LiveDelete name={d.name} remove={live.onDelete} onClose={close} onDeleted={() => (toast(`Deleted ${d.name}`), router.push("/admin/customers"))} />}
    </>
  )
}
