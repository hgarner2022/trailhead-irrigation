"use client"

import { useState, type ReactNode } from "react"
import { CollectPayment } from "@/components/blocks/CollectPayment"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { SplitButton } from "@/components/blocks/SplitButton"
import { useToast } from "@/components/blocks/Toast"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { collectPlan } from "@/lib/money/collect"
import type { Outcome } from "../action-types"
import { collectConfirm, deleteCustomerCopy, type ConfirmCopy, type Reach } from "./confirm-copy"
import type { CustomerPageData } from "./customer-fixtures"
import { money } from "@/lib/admin/format"
import { SelectField } from "@/components/blocks/SelectField"

// The dialogs behind the customer page's buttons. A button that reaches the customer or their money opens one of these first; each states its
// exact effect and the customer's own channel, and a result is a toast, never a message left in a section. Pure props: nothing is sent.

export const contactOf = (d: Pick<CustomerPageData, "firstName" | "contact">): Reach => ({ first: d.firstName, channel: d.contact.channel, phone: d.contact.phone.text, email: d.contact.email })

/** A confirmation from its `Copy`: with a quiet twin the confirm is a split button whose caret opens below. */
export function CopyDialog({ copy, onClose, onDone, children, size }: { copy: ConfirmCopy; onClose: () => void; onDone: (variant?: string) => void; children?: ReactNode; size?: "sm" | "md" }) {
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={copy.title}
      message={copy.message}
      confirmLabel={copy.confirmLabel}
      destructive={copy.destructive}
      size={size}
      slot="action-confirm"
      onConfirm={async (variant) => (onDone(variant), { ok: true })}
      renderConfirm={copy.quiet ? ({ confirm, pending }) => <SplitButton label={copy.confirmLabel} onClick={() => confirm("notify")} disabled={pending} menuLabel="More ways" menu={[{ label: copy.quiet!, onSelect: () => confirm("quiet") }]} /> : undefined}
    >
      {copy.body && <p className="whitespace-pre-wrap rounded-lg bg-stone p-3 type-ui-small">{copy.body}</p>}
      {children}
    </ConfirmDialog>
  )
}

/**
 * The live Delete customer: the prototype's destructive confirmation over `customers.delete`. The API reads the rule again at this moment, so a customer who got
 * anything since the page was drawn is refused in its words, here in the dialog; on success the page goes back to the Customers list (`onDeleted`).
 */
export function LiveDelete({ name, remove, onClose, onDeleted }: { name: string; remove: () => Promise<Outcome>; onClose: () => void; onDeleted: () => void }) {
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      {...deleteCustomerCopy(name)}
      slot="action-confirm"
      onConfirm={async () => {
        const out = await remove()
        if (!out.ok) return out
        onDeleted()
        return { ok: true }
      }}
    />
  )
}

export interface CollectDialogProps {
  who: Reach
  amount: number
  card?: { brand: string; last4: string }
  /** the invoice that is out, if any: recording a payment settles it and closes its pay link */
  invoice?: { number: string; jobName: string; amount: string }
  onClose: () => void
  /** money went through: the page changes state (a new pill, a new payment row) */
  onPaid?: () => void
}

/** "How is this paid?": the card on file first and preselected when there is one, Check with an empty number box, Venmo, Cash, and Send an invoice only when none is out. */
export function CollectDialog({ who, amount, card, invoice, onClose, onPaid }: CollectDialogProps) {
  const toast = useToast()
  const plan = collectPlan({ amount, card, isPass: false, invoiceOpen: false, canInvoice: !invoice, declined: false, charging: false, dueDays: 14 })
  const so = (words: string, notify?: boolean) => toast(notify === false ? `${words}. ${who.first} was not notified.` : words)
  const ways = { check: "check", venmo: "Venmo payment", cash: "cash payment" } as const
  return (
    <ConfirmDialog open onOpenChange={(o) => !o && onClose()} title="How is this paid?" actions="none" size="md" slot="collect-dialog">
      <CollectPayment
        plan={plan}
        summary={invoice ? `Invoice ${invoice.number} · ${invoice.jobName} · ${invoice.amount} unpaid` : `${money(amount)} unpaid`}
        firstName={who.first}
        onCharge={async (o) => (so(`Charged ${money(amount)} to the ${plan.cardWords ?? "card"}`, o?.notify), { ok: true })}
        onRecord={async (o) => (so(`Recorded a ${money(amount)} ${ways[o.method]}${invoice ? `, invoice ${invoice.number} settled` : ""}`, o.notify), { ok: true })}
        onInvoice={async () => (so("Invoice sent"), { ok: true })}
        onLater={onClose}
        onClose={onClose}
        onSettled={() => (onPaid?.(), onClose())}
        notNow
        buttonLabel={(o) => (o.value === "card" ? `Charge ${money(amount)} to the ${plan.cardWords}` : ({ check: "Record the check", venmo: "Record the Venmo payment", cash: "Record the cash", invoice: "Send the invoice" } as Record<string, string>)[o.value] ?? o.button)}
        confirmFor={(o, reference) => collectConfirm(o.value, { ...who, service: "job", amount: money(amount), address: "", dueOn: "14 days from today", cardWords: plan.cardWords, invoiceOpen: Boolean(invoice), invoiceNumber: invoice?.number }, reference)}
      />
    </ConfirmDialog>
  )
}


export interface EditedDetails {
  name: string
  phone: string
  email: string
  /** the Do not service box and its optional reason; absent when the box is not ticked */
  dns?: { reason?: string }
}

/** Edit: the name, phone and email, and the Do not service box. In the live admin (`onSave`) Save writes them through `customers.update` and `customers.setDoNotService` and a refusal shows in the dialog; Contact by is the Consent card's there (one place), so it is not drawn here. */
export function EditDetailsDialog({ d, dns, dnsField = true, onClose, onDone, onSave }: { d: CustomerPageData; dns?: { reason?: string }; /** the Do not service box; off for a story that shows the page without it */ dnsField?: boolean; onClose: () => void; onDone: (v: { dns?: { reason?: string } }) => void; onSave?: (v: EditedDetails) => Promise<{ ok: true } | { ok: false; message: string }> }) {
  const [channel, setChannel] = useState(d.contact.channel)
  const [mark, setMark] = useState(Boolean(dns))
  const [reason, setReason] = useState(dns?.reason ?? "")
  const [name, setName] = useState(d.name)
  const [phone, setPhone] = useState(d.contact.phone.text)
  const [email, setEmail] = useState(d.contact.email)
  return (
    <ConfirmDialog open onOpenChange={(o) => !o && onClose()} title="Edit" message={`Save ${d.firstName}'s details. Nobody is notified. Texts and emails already sent keep their old address.`} confirmLabel="Save" size="md" slot="edit-details" onConfirm={async () => {
      if (onSave) {
        const out = await onSave({ name, phone, email, ...(dnsField && mark ? { dns: reason.trim() ? { reason: reason.trim() } : {} } : {}) })
        if (!out.ok) return out
      }
      onDone({ dns: mark ? { reason: reason.trim() || undefined } : undefined })
      return { ok: true }
    }}>
      <div className="flex flex-col gap-3">
        <FormRow label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} className="min-h-(--control-touch)" /></FormRow>
        <FormRow label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className="min-h-(--control-touch)" /></FormRow>
        <FormRow label="Email"><Input value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" className="min-h-(--control-touch)" /></FormRow>
        {!onSave && (
          <FormRow label="Contact by">
            <SelectField value={channel} onChange={(e) => setChannel(e.target.value as "text" | "email")}>
              <option value="text">Text</option>
              <option value="email">Email</option>
            </SelectField>
          </FormRow>
        )}
        {dnsField && <div className="flex min-h-(--control-touch) items-center gap-3 type-ui-small font-medium">
          <input id="dns-box" type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} aria-labelledby="dns-box-l" className="size-5 shrink-0 cursor-pointer accent-primary" />
          <span id="dns-box-l" className="cursor-pointer" onClick={() => setMark((m) => !m)}>Do not service this customer</span>
        </div>}
        {dnsField && mark && (
          <FormRow label="Reason" hint="Optional. Kept in the history. The customer never sees it, and it blocks nothing.">
            <Textarea value={reason} rows={2} onChange={(e) => setReason(e.target.value)} />
          </FormRow>
        )}
      </div>
    </ConfirmDialog>
  )
}

export function MergeDialog({ d, others, copy, onClose, onDone }: { d: CustomerPageData; others: readonly string[]; copy: (other: string) => ConfirmCopy; onClose: () => void; onDone: (other: string) => void }) {
  const [other, setOther] = useState(others[0] ?? "")
  const c = copy(other)
  return (
    <ConfirmDialog open onOpenChange={(o) => !o && onClose()} title={c.title} message={c.message} confirmLabel={c.confirmLabel} destructive size="md" slot="merge-customers" onConfirm={async () => (onDone(other), { ok: true })}>
      <FormRow label={`Merge into ${d.name}`}>
        <SelectField value={other} onChange={(e) => setOther(e.target.value)}>
          {others.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </SelectField>
      </FormRow>
    </ConfirmDialog>
  )
}
