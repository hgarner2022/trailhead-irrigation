"use client"

import { useMemo } from "react"
import { ExternalLink } from "lucide-react"
import { BillingBody, type BillingLine } from "@/components/blocks/BillingBody"
import type { InvoiceRowData, PaymentRowData } from "@/components/blocks/BillingTables"
import { SectionCard } from "@/components/blocks/SectionCard"
import { TextLink } from "@/components/blocks/TextLink"
import { sortInvoices, toInvoiceRows, toPaymentRows } from "./CustomerTables"
import type { CustomerBillingData } from "./customer-fixtures"

// The Billing card of the customer's page, on the same `BillingBody` as a job's (docs/plans/2026-11-19-job-object-design.md; Hannah, Nov 20 2026):
// one status line ("Paid in full", "$145 unpaid. Invoice INV-2026-0042 sent Nov 6, due Nov 26.", "Past due since ...", "Refunded"), the three
// figures only when they add something, the customer's card row (it is managed here, so it stays: Update card sends the customer the card link,
// Open in Stripe leaves the app), then "Invoices and payments" (a paid invoice and its payment are one row) and "Payments" for the ones with no
// invoice. Refund is under More on a payment row. Nothing here shows a result: an action's result is a toast and the table gains a row. Pure props.

export interface CustomerBillingProps {
  billing: CustomerBillingData
  /** Update card: opens the card-link confirmation */
  onUpdateCard: () => void
  /** Refund, from a payment row's More: opens the refund confirmation */
  onRefund: (row: PaymentRowData) => void
  /** Remind, from an invoice row: opens the reminder dialog */
  onRemind: (row: InvoiceRowData) => void
  /** Refund shows under a payment's More; the live admin has no refund here yet (a refund is made from the visit) */
  canRefund?: boolean
  /** the card row's Update card and Send card link: only when the customer has a pass to hang the link on */
  canCardLink?: boolean
}

/** The headline, from the customer's money: the invoice still out (newest first, past due on top) is named in the sentence. */
export function lineOf(billing: CustomerBillingData): BillingLine {
  const out = sortInvoices(billing.invoices).find((i) => i.status === "overdue" || i.status === "bill-sent")
  const invoice = out ? { name: out.number } : undefined
  if (billing.line === "Not billed yet") return { tone: "none", title: billing.line }
  if (billing.settled === "paid") return { tone: "paid", title: billing.line }
  if (billing.settled === "refunded" || billing.unpaid === "$0") return { tone: "refunded", title: billing.line }
  if (billing.tone === "past-due") return { tone: "pastdue", title: billing.line, text: out ? `${billing.unpaid} unpaid. Invoice {invoice} sent ${out.sent}.` : `${billing.unpaid} unpaid.`, invoice }
  return { tone: "unpaid", title: billing.line, text: out ? `Invoice {invoice} sent ${out.sent}, due ${out.due}.` : undefined, invoice }
}

export function CustomerBilling({ billing, onUpdateCard, onRefund, onRemind, canRefund = true, canCardLink = true }: CustomerBillingProps) {
  const { card } = billing
  const facts: [string, string][] = [["Total", billing.total], ["Paid", billing.paid], billing.refunded ? ["Refunded", billing.refunded] : ["Unpaid", billing.unpaid]]
  const cardWords = card ? `${card.brand} ending ${card.last4}` : undefined
  const payments = useMemo(() => toPaymentRows(billing.payments, { cardWords, canRefund }), [billing.payments, cardWords, canRefund])
  const invoices = useMemo(() => toInvoiceRows(billing.invoices), [billing.invoices])
  const cardRow = card ? (
    <span id="card-row" className="flex flex-wrap items-center gap-x-4">
      <span>
        {card.brand} ending {card.last4}, expires {card.expires}
      </span>
      {canCardLink && <TextLink onClick={onUpdateCard}>Update card</TextLink>}
      {card.stripeUrl && (
        <TextLink href={card.stripeUrl} target="_blank" rel="noreferrer">
          Open in Stripe
          <ExternalLink className="size-3.5" aria-hidden />
          <span className="sr-only"> (opens in a new tab)</span>
        </TextLink>
      )}
    </span>
  ) : (
    <span id="card-row" className="flex flex-wrap items-center gap-x-4">
      <span className="text-muted-foreground">No card yet</span>
      {canCardLink && <TextLink onClick={onUpdateCard}>Send card link</TextLink>}
    </span>
  )
  return (
    <SectionCard title="Billing" id="billing-h">
      <BillingBody line={lineOf(billing)} facts={facts} invoices={invoices} payments={payments} card={cardRow} emptyLine="No invoice or payment yet. They show here when a job is complete." onRemind={onRemind} onRefund={onRefund} />
    </SectionCard>
  )
}
