"use client"

import { useState } from "react"
import { Calendar, CheckCircle2, Receipt, Send } from "lucide-react"
import { CustomerCard } from "@/components/blocks/CustomerCard"
import { LineItemList } from "@/components/blocks/LineItemList"
import { MessageTable } from "@/components/blocks/MessageTable"
import { NotesAndHistory } from "@/components/blocks/NotesAndHistory"
import { PaymentTable } from "@/components/blocks/BillingTables"
import { RecordChip } from "@/components/blocks/RecordChip"
import { RecordFooter, type FooterAction } from "@/components/blocks/RecordFooter"
import { RecordPage } from "@/components/blocks/RecordPage"
import { SectionCard } from "@/components/blocks/SectionCard"
import { StatusPill } from "@/components/blocks/StatusPill"
import { SummaryBand, type SummaryItem } from "@/components/blocks/SummaryBand"
import { ToastProvider } from "@/components/blocks/Toast"
import { listCrumb } from "@/components/blocks/admin-nav"
import { jobUrl } from "@/lib/admin/links"
import { invoiceHeading } from "@/lib/admin/record-title"
import { CancelInvoiceConfirm, CollectInvoice, ReminderConfirm, ResendConfirm } from "./InvoiceDialogs"
import type { InvoiceActions } from "./invoice-actions-types"
import { INVOICE_PILL, type InvoicePageData } from "./invoices-model"

// The invoice as a page of its own, on real data, in the shape of the prototype's (`design/InvoicePanel.tsx`; Hannah, Nov 19 2026): the number as the
// title with its status pill, the actions at the top right (Send a payment reminder, primary while it is out; Collect payment; More: Open pay page and
// Cancel invoice in the destructive colour), the summary band (Amount, Sent, Due, Paid on: each scrolls to its section on this page and none leaves it),
// then Lines (frozen, with the tax), Payments and Messages; the aside holds the one `CustomerCard` (the page's only link to the customer), the Job (its
// chip, once) and Notes and history, last, as on every record page. Every action that reaches the customer confirms with the exact effect first.
// Left out because the data does not exist yet: the Reminders section (there is no reminder schedule; each reminder shows in Messages and in the history).
// More holds "Resend the invoice" (`invoices.resend`, once a day, the remind rule) while it is out. Collect payment offers the card on file (`invoices.chargeCard`) when the customer has one and the person may see it.

const scrollTo = (id: string) => () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
type Dialog = "remind" | "collect" | "resend" | "cancel" | null

export interface InvoiceScreenProps {
  invoice: InvoicePageData
  actions: InvoiceActions
  initialDialog?: Dialog
}

export function InvoiceScreen({ invoice: d, actions, initialDialog = null }: InvoiceScreenProps) {
  const [dialog, setDialog] = useState<Dialog>(initialDialog)
  const status = d.status
  const out = status === "sent" || status === "past-due"
  const first = d.customer.first
  const close = () => setDialog(null)
  const act = (label: string, onClick: () => void, disabled?: boolean): FooterAction => ({ label, onClick, disabled })
  const pill = INVOICE_PILL[status]
  const contact = { first, channel: d.customer.channel, phone: d.customer.phone, email: d.customer.email }
  const payRow = d.paidOn ?? d.refundedOn

  const band: SummaryItem[] = [
    { label: "Amount", value: d.amount, sub: d.totals.some(([k, v]) => k === "Tax" && v !== "$0") ? "Tax included" : "No tax", icon: Receipt, onClick: scrollTo("lines-h") },
    { label: "Sent", value: d.sent, sub: first && d.messages.some((m) => m.kind === "invoice") ? `${d.customer.channel === "text" ? "Text" : "Email"} to ${first}` : undefined, icon: Send, onClick: scrollTo("messages-h") },
    { label: "Due", value: d.due, sub: status === "past-due" ? "Past due" : status === "sent" ? "Not yet due" : undefined, tone: status === "past-due" ? "alert" : "plain", icon: Calendar },
    { label: "Paid on", value: d.refundedOn ? "Refunded" : d.paidOn ? d.paidOn.label.split(",")[0]! : "Not paid", sub: d.refundedOn ? d.refundedOn.label : d.paidOn ? (d.paidOn.label.split(", ")[1] ?? "") : status === "canceled" ? "Canceled" : `${d.unpaid} unpaid`, icon: CheckCircle2, ...(payRow ? { onClick: scrollTo("payments-h") } : {}) },
  ]

  // The prototype's More: Resend the invoice, then Open pay page (Cancel invoice is the menu's destructive item).
  const more: FooterAction[] = [...(out && d.canRemind && actions.resend ? [act("Resend the invoice", () => setDialog("resend"))] : []), ...(d.payUrl && out ? [{ label: "Open pay page", href: d.payUrl, external: true }] : [])]
  const actionsBar = (
    <RecordFooter
      primary={out && d.canRemind ? act(d.remindedToday ? "Reminded today" : "Send a payment reminder", () => setDialog("remind"), d.remindedToday) : out && d.canCollect ? act("Collect payment", () => setDialog("collect")) : undefined}
      secondary={out && d.canRemind && d.canCollect ? [act("Collect payment", () => setDialog("collect"))] : undefined}
      more={more}
      destructive={out && d.canCancel ? act("Cancel invoice", () => setDialog("cancel")) : undefined}
      destructiveInMenu
    />
  )
  return (
    <>
      <RecordPage
        crumb={listCrumb("invoices")}
        {...invoiceHeading({ number: d.number, service: d.jobName, customer: d.customer.name, detail: `Sent ${d.sent}` })}
        badges={<StatusPill status={pill.pill} label={pill.label} size="lg" />}
        band={<SummaryBand items={band} />}
        asideLabel="About this invoice"
        actions={actionsBar}
        aside={
          <>
            <CustomerCard
              id="customer-h"
              customer={{ id: d.customer.id, name: d.customer.name, unpaid: d.unpaid, ...(d.customer.doNotService ? { doNotService: d.customer.doNotService } : {}) }}
              {...(d.customer.phone ? { phone: d.customer.phone } : {})}
              address={[d.customer.street, d.customer.town].filter(Boolean)}
              channel={d.customer.channel}
            />
            <SectionCard title="Job" id="job-h">
              <div className="flex flex-col gap-2">
                <RecordChip kind="job" name={d.job.name} href={jobUrl(d.job.id)} />
                <div className="flex flex-wrap items-center gap-2 type-admin-body">
                  <StatusPill status={d.job.pill} label={d.job.statusLabel} />
                  <span className="text-muted-foreground">{d.job.total}</span>
                </div>
              </div>
            </SectionCard>
            <SectionCard title="Notes and history" id="notes-h">
              <NotesAndHistory bare lines={d.notes} />
            </SectionCard>
          </>
        }
      >
        <SectionCard title="Lines" id="lines-h">
          <LineItemList lines={d.lines} totals={d.totals} />
        </SectionCard>
        <SectionCard title="Payments" id="payments-h">
          {d.payments.length ? <PaymentTable rows={d.payments} /> : <p className="type-admin-body text-muted-foreground">No payments yet. A payment shows here with its receipt, and settles the invoice.</p>}
        </SectionCard>
        <SectionCard title="Messages" id="messages-h">
          <MessageTable messages={d.messages} to={{ sms: d.customer.phone, email: d.customer.email }} toolbar={false} compact />
        </SectionCard>
      </RecordPage>

      {dialog === "remind" && <ReminderConfirm contact={contact} invoice={{ id: d.id, number: d.number }} actions={actions} onClose={close} />}
      {dialog === "collect" && <CollectInvoice contact={contact} invoice={{ id: d.id, jobId: d.job.id, number: d.number, jobName: d.jobName, unpaid: d.balance }} {...(d.card ? { card: d.card } : {})} actions={actions} onClose={close} />}
      {dialog === "resend" && <ResendConfirm contact={contact} invoice={{ id: d.id, number: d.number, amount: d.amount }} actions={actions} onClose={close} />}
      {dialog === "cancel" && <CancelInvoiceConfirm invoice={{ id: d.id, number: d.number }} actions={actions} onClose={close} />}
    </>
  )
}

/** The page inside its own toast provider, for a story or a page rendered outside the admin shell. */
export function InvoiceScreenStandalone(props: InvoiceScreenProps) {
  return (
    <ToastProvider>
      <InvoiceScreen {...props} />
    </ToastProvider>
  )
}
