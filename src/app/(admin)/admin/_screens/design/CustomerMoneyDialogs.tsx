"use client"

import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { useToast } from "@/components/blocks/Toast"
import type { Outcome } from "../action-types"
import { CollectInvoice, CollectJob } from "../invoices/InvoiceDialogs"
import type { InvoiceActions, InvoiceContact } from "../invoices/invoice-actions-types"
import type { CustomerPageData } from "./customer-types"

// The live customer page's two money dialogs (Dec 17 2026; split from `CustomerPage.tsx` for its file cap). Collect payment is the Invoices list's and Aged receivables'
// own "How is this paid?" (`CollectInvoice` for the invoice still out, `CollectJob` for complete work nobody invoiced): a check, Venmo or cash is one `payments.record`
// row on that job. Refund is the job page's own confirmation (`payments.refund`, the whole of what is left): a refund row, nothing deleted, nobody told.

export type RecordPayment = (jobId: string, input: { method: "check" | "venmo" | "cash"; amount: number; reference?: string }) => Promise<Outcome>

const notHere = async (): Promise<Outcome> => ({ ok: false, message: "Not from here." })

/** "How is this paid?" for what the page offers to collect: the open invoice, else the oldest complete and unpaid job. */
export function LiveCollect({ target, contact, record, onClose }: { target: NonNullable<CustomerPageData["collect"]>; contact: InvoiceContact; record: RecordPayment; onClose: () => void }) {
  const actions: InvoiceActions = { record, remind: notHere, cancel: notHere }
  return target.invoice ? (
    <CollectInvoice contact={contact} invoice={{ id: target.invoice.id, jobId: target.jobId, number: target.invoice.number, jobName: target.jobName, unpaid: target.unpaid }} actions={actions} onClose={onClose} />
  ) : (
    <CollectJob contact={contact} job={{ jobId: target.jobId, jobName: target.jobName, unpaid: target.unpaid }} actions={actions} onClose={onClose} />
  )
}

/** Refund, from a payment row's More: the whole of what is left of that payment, as a negative row naming it. */
export function LiveRefund({ payment, refund, onClose }: { payment: { id: string; amount: string; methodLabel: string }; refund: (paymentId: string) => Promise<Outcome>; onClose: () => void }) {
  const toast = useToast()
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Refund ${payment.amount}?`}
      message={`Takes back the ${payment.amount} recorded by ${payment.methodLabel}. It is a refund row on the job and nothing is deleted.`}
      destructive
      confirmLabel={`Refund ${payment.amount}`}
      slot="refund-dialog"
      onConfirm={async () => {
        const out = await refund(payment.id)
        if (out.ok) toast(`Refunded ${payment.amount}`)
        return out
      }}
      log={`refund ${payment.id}`}
    />
  )
}
