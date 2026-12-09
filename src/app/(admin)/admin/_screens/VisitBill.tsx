"use client"

import { SectionHeading } from "@/components/blocks/SectionHeading"
import { TextLink } from "@/components/blocks/TextLink"
import { Button } from "@/components/ui/button"
import type { AdminData, AdminInvoice, SoldJob } from "@/lib/admin/types"
import type { VisitActions } from "./visit-actions-types"
import { billState, billWords, type BillState } from "./bill-model"
import { FORM_STATUS, useRunner } from "./use-runner"

// The invoice on a job, in the visit panel and the customer panel. A Done job that still owes money offers Send an invoice; once one
// is out the panel says "Invoice sent Nov 17, due Dec 1" with Remind and the customer's pay link. Both are the office's buttons:
// a tech's panels render none of it (the pay link is not even in a tech's data).

/** The one line that says an invoice is out, with the pay link and Remind. */
export function BillSent({ invoice, actions }: { invoice: AdminInvoice; actions?: VisitActions }) {
  const { pending, error, done, run } = useRunner()
  return (
    <div data-slot="bill-sent" className="type-admin-body">
      <p className="font-medium">{billWords(invoice)}</p>
      <p className="mt-1 text-muted-foreground">
        <TextLink href={`/admin/invoices/${encodeURIComponent(invoice.id)}`}>{invoice.number}</TextLink>
        {`, $${invoice.total.toLocaleString("en-US")}`}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button size="touch"
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => (actions ? run(() => actions.remindBill(invoice.id), undefined, "Reminder sent.") : console.info("remind", invoice.id))}>
          Remind
        </Button>
        {invoice.payUrl && (
          <a href={invoice.payUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-primary-dark underline underline-offset-2">
            Pay link
          </a>
        )}
      </div>
      <p role="alert" className={`${FORM_STATUS} mt-1 ${error ? "text-destructive" : "text-muted-foreground"}`}>
        {error || done}
      </p>
    </div>
  )
}

/** Send an invoice, for a Done job that owes money: freezes the lines and sends the pay link by text, or by email when there is no mobile. */
export function SendBill({ jobId, actions }: { jobId: string; actions?: VisitActions }) {
  const { pending, error, done, run } = useRunner()
  return (
    <div data-slot="send-bill">
      <Button size="touch"
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => (actions ? run(() => actions.sendBill(jobId), undefined, "Invoice sent.") : console.info("send an invoice", jobId))}>
        Send an invoice
      </Button>
      <p className="mt-1 type-admin-body text-muted-foreground">Texts a pay link, or emails it when there is no mobile.</p>
      <p role="alert" className={`${FORM_STATUS} mt-1 ${error ? "text-destructive" : "text-muted-foreground"}`}>
        {error || done}
      </p>
    </div>
  )
}

/** What a job is called in the invoices list: its pass number, else the names of its live lines. */
const jobTitle = (job: SoldJob): string => (job.passNumber ? `Season Pass ${job.passNumber}` : (job.lines ?? []).filter((l) => !l.cancelledAt).map((l) => l.name).join(", ") || "Job")

/**
 * A customer's jobs that can be invoiced or have an invoice out, each with Send an invoice or the sent invoice. Nothing when there are none;
 * the office's own section (a tech's panel does not render it).
 */
export function CustomerBills({ jobs, data, actions }: { jobs: SoldJob[]; data: Pick<AdminData, "visits" | "passes">; actions?: VisitActions }) {
  const rows = jobs
    .map((job) => {
      const pass = data.passes.find((p) => p.id === job.passId)
      const visits = data.visits.filter((v) => v.jobId === job.id)
      // a job charged to the card on its pass is left to the card, unless that card failed
      const failed = visits.some((v) => v.chargeFailed) || Boolean(pass?.cardFailedAt)
      return { job, state: billState(job, visits, Boolean(pass?.cardLast4) && !failed) }
    })
    .filter((r) => r.state.invoice || r.state.canSend)
  if (rows.length === 0) return null
  return (
    <section aria-labelledby="customer-bills" data-slot="customer-bills">
      <SectionHeading id="customer-bills">Invoices</SectionHeading>
      <ul className="mt-2 divide-y divide-border">
        {rows.map(({ job, state }) => (
          <li key={job.id} className="py-3">
            <p className="mb-2 type-admin-label">{`${jobTitle(job)}${job.money?.words ? `, ${job.money.words.toLowerCase()}` : ""}`}</p>
            {state.invoice ? <BillSent invoice={state.invoice} actions={actions} /> : <SendBill jobId={job.id} actions={actions} />}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The invoice block of a job: Send an invoice, or the sent invoice. Nothing when the job can be neither invoiced nor has an invoice. */
export function BillBlock({ state, jobId, actions, headingId, className }: { state: BillState; jobId: string; actions?: VisitActions; headingId: string; className?: string }) {
  if (!state.invoice && !state.canSend) return null
  return (
    <section aria-labelledby={headingId} className={className}>
      <SectionHeading id={headingId} className="mb-2">
        Invoice
      </SectionHeading>
      {state.invoice ? <BillSent invoice={state.invoice} actions={actions} /> : <SendBill jobId={jobId} actions={actions} />}
    </section>
  )
}
