import type { Outcome as ActionOutcome } from "../action-types"

// What the Invoices list and the invoice page call. The server actions in `(shell)/invoice-actions.ts` are these; a story hands in fakes.
export interface InvoiceActions {
  /** `invoices.remind`; refused in words when a reminder already went today */
  remind: (invoiceId: string, number: string) => Promise<ActionOutcome>
  /** `payments.record` on a job: a check, Venmo or cash, which settles the job's open invoice when it has one */
  record: (jobId: string, input: { method: "check" | "venmo" | "cash"; amount: number; reference?: string }) => Promise<ActionOutcome>
  /** `invoices.chargeCard`: the card on file pays the open invoice; a declined card is refused in words and nothing is written. Left out where the page offers no card. */
  chargeCard?: (invoiceId: string) => Promise<ActionOutcome>
  /** `invoices.resend`: the same invoice and pay link again, once a day; left out where the page offers no Resend */
  resend?: (invoiceId: string) => Promise<ActionOutcome>
  /** `invoices.cancel` (an admin's) */
  cancel: (invoiceId: string) => Promise<ActionOutcome>
}

/** Who a message reaches, as the confirmations word it. */
export interface InvoiceContact {
  first: string
  channel: "text" | "email"
  phone: string
  email: string
}
