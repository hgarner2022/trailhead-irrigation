"use client"

import { CollectPayment } from "@/components/blocks/CollectPayment"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { useToast } from "@/components/blocks/Toast"
import { collectPlan } from "@/lib/money/collect"
import { money } from "@/lib/admin/format"
import { collectConfirm, reminderCopy, resendInvoiceCopy, type ConfirmCopy, type Reach } from "../design/confirm-copy"
import type { InvoiceActions, InvoiceContact } from "./invoice-actions-types"

// The dialogs behind the Invoices list and the invoice page: the prototype's words (`design/confirm-copy.ts`), over the real actions. Every one states its
// exact effect before it does anything; a result is a toast, and a refusal is said in the API's own words in the dialog.

const reach = (c: InvoiceContact): Reach => ({ first: c.first, channel: c.channel, phone: c.phone, email: c.email })

/** "Send a payment reminder": what goes out and to whom. One press, one reminder; the API sends one a day. */
export function ReminderConfirm({ contact, invoice, actions, onClose }: { contact?: InvoiceContact; invoice: { id: string; number: string }; actions: InvoiceActions; onClose: () => void }) {
  const toast = useToast()
  const base: ConfirmCopy = contact && (contact.phone || contact.email) ? reminderCopy(reach(contact), invoice) : { title: "Send a payment reminder", message: `Send the customer a reminder for invoice ${invoice.number}. Nothing else changes.`, confirmLabel: "Send the reminder" }
  const sentVia = contact?.channel === "email" ? "emailed" : "texted"
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={base.title}
      message={base.message}
      confirmLabel={base.confirmLabel}
      slot="reminder-dialog"
      onConfirm={async () => {
        const out = await actions.remind(invoice.id, invoice.number)
        if (out.ok) toast(`Reminder ${sentVia} to ${contact?.first ?? "the customer"}`)
        return out
      }}
    />
  )
}

/** "Resend the invoice": the prototype's words; the same invoice and the same pay link go again (`invoices.resend`, once a day). */
export function ResendConfirm({ contact, invoice, actions, onClose }: { contact?: InvoiceContact; invoice: { id: string; number: string; amount: string }; actions: InvoiceActions; onClose: () => void }) {
  const toast = useToast()
  const copy: ConfirmCopy = contact && (contact.phone || contact.email) ? resendInvoiceCopy(reach(contact), invoice) : { title: "Resend the invoice", message: `Send invoice ${invoice.number} for ${invoice.amount} to the customer again, with the same pay link.`, confirmLabel: "Resend the invoice" }
  const sentVia = contact?.channel === "email" ? "emailed" : "texted"
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={copy.title}
      message={copy.message}
      confirmLabel={copy.confirmLabel}
      slot="resend-dialog"
      onConfirm={async () => {
        if (!actions.resend) return { ok: false, message: "Resend is not available here." }
        const out = await actions.resend(invoice.id)
        if (out.ok) toast(`Invoice ${sentVia} to ${contact?.first ?? "the customer"} again`)
        return out
      }}
    />
  )
}

/** "Cancel invoice": the pay link closes and the invoice stays on record as Canceled; the API sends no notice, so nobody is told. */
export function CancelInvoiceConfirm({ invoice, actions, onClose }: { invoice: { id: string; number: string }; actions: InvoiceActions; onClose: () => void }) {
  const toast = useToast()
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Cancel invoice"
      message={`Cancel invoice ${invoice.number} and close its pay link. The invoice stays on record as Canceled and the job is unpaid again. Nobody is notified.`}
      confirmLabel="Cancel invoice"
      destructive
      slot="action-confirm"
      onConfirm={async () => {
        const out = await actions.cancel(invoice.id)
        if (out.ok) toast(`Canceled ${invoice.number}`)
        return out
      }}
    />
  )
}

/**
 * "How is this paid?" for an invoice that is out: the card on file (when the page has one and the action, `invoices.chargeCard`) charges exactly the invoice's total, and a
 * check, Venmo or cash is one payment row; either settles the invoice and closes its pay link (the prototype's invoice page, `design/InvoicePanel.tsx`).
 */
export function CollectInvoice({ contact, invoice, card, actions, onClose }: { contact?: InvoiceContact; invoice: { id: string; jobId: string; number: string; jobName: string; unpaid: number }; card?: { brand: string | null; last4: string }; actions: InvoiceActions; onClose: () => void }) {
  const toast = useToast()
  const chargeable = card && actions.chargeCard ? card : undefined
  const plan = collectPlan({ amount: invoice.unpaid, ...(chargeable ? { card: chargeable } : {}), payingInvoice: true, isPass: false, invoiceOpen: true, canInvoice: false, declined: false, charging: false, dueDays: 14 })
  const first = contact?.first ?? "the customer"
  const ways = { check: "check", venmo: "Venmo payment", cash: "cash payment" } as const
  const facts = { first, channel: contact?.channel, phone: contact?.phone ?? "", email: contact?.email, service: invoice.jobName.toLowerCase(), amount: money(invoice.unpaid), address: "", dueOn: "", invoiceOpen: true, invoiceNumber: invoice.number, cardWords: plan.cardWords }
  return (
    <ConfirmDialog open onOpenChange={(o) => !o && onClose()} title="How is this paid?" actions="none" size="md" slot="collect-dialog">
      <CollectPayment
        plan={plan}
        summary={`Invoice ${invoice.number} · ${invoice.jobName} · ${money(invoice.unpaid)} unpaid`}
        firstName={first}
        onCharge={async () => {
          if (!actions.chargeCard) return { ok: false, message: "This customer has no card on file. Pick another way." }
          const out = await actions.chargeCard(invoice.id)
          if (out.ok) toast(`Charged ${money(invoice.unpaid)} to the ${plan.cardWords ?? "card"}, invoice ${invoice.number} settled`)
          return out.ok ? { ok: true } : out
        }}
        onRecord={async (o) => {
          const out = await actions.record(invoice.jobId, { method: o.method, amount: o.amount ?? invoice.unpaid, ...(o.reference ? { reference: o.reference } : {}) })
          if (out.ok) toast(`Recorded a ${money(o.amount ?? invoice.unpaid)} ${ways[o.method]}, invoice ${invoice.number} settled`)
          return out.ok ? { ok: true } : out
        }}
        onInvoice={async () => ({ ok: false, message: "An invoice is already out for this job." })}
        onLater={onClose}
        onClose={onClose}
        onSettled={onClose}
        buttonLabel={(o) => (o.value === "card" ? `Charge ${money(invoice.unpaid)} to the ${plan.cardWords}` : ({ check: "Record the check", venmo: "Record the Venmo payment", cash: "Record the cash" } as Record<string, string>)[o.value] ?? o.button)}
        confirmFor={(o, reference) => collectConfirm(o.value, facts, reference)}
      />
    </ConfirmDialog>
  )
}

/** "How is this paid?" for complete work nobody has invoiced (Aged receivables): a check, Venmo or cash is one payment row on the job. The card on file is charged from the job's own page, where the visit is, so it is not offered here. */
export function CollectJob({ contact, job, actions, onClose }: { contact?: InvoiceContact; job: { jobId: string; jobName: string; unpaid: number }; actions: InvoiceActions; onClose: () => void }) {
  const toast = useToast()
  const plan = collectPlan({ amount: job.unpaid, isPass: false, invoiceOpen: false, canInvoice: false, declined: false, charging: false })
  const first = contact?.first ?? "the customer"
  const ways = { check: "check", venmo: "Venmo payment", cash: "cash payment" } as const
  const facts = { first, channel: contact?.channel, phone: contact?.phone ?? "", email: contact?.email, service: job.jobName.toLowerCase(), amount: money(job.unpaid), address: "", dueOn: "", invoiceOpen: false }
  return (
    <ConfirmDialog open onOpenChange={(o) => !o && onClose()} title="How is this paid?" actions="none" size="md" slot="collect-dialog">
      <CollectPayment
        plan={plan}
        summary={`${job.jobName} · ${money(job.unpaid)} unpaid`}
        firstName={first}
        onCharge={async () => ({ ok: false, message: "Charge the card on file from the job." })}
        onRecord={async (o) => {
          const out = await actions.record(job.jobId, { method: o.method, amount: o.amount ?? job.unpaid, ...(o.reference ? { reference: o.reference } : {}) })
          if (out.ok) toast(`Recorded a ${money(o.amount ?? job.unpaid)} ${ways[o.method]}`)
          return out.ok ? { ok: true } : out
        }}
        onInvoice={async () => ({ ok: false, message: "Send the invoice from the job." })}
        onLater={onClose}
        onClose={onClose}
        onSettled={onClose}
        buttonLabel={(o) => ({ check: "Record the check", venmo: "Record the Venmo payment", cash: "Record the cash" } as Record<string, string>)[o.value] ?? o.button}
        confirmFor={(o, reference) => collectConfirm(o.value, facts, reference)}
      />
    </ConfirmDialog>
  )
}
