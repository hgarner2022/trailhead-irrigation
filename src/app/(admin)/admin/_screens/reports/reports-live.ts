import type { AdminData } from "@/lib/admin/types"
import type { UnpaidItem } from "../design/reports/aging"
import { isOut, type InvoiceRow } from "../invoices/invoices-model"
import { jobRows } from "../jobs-model"

// The ONE translator from the app's data to what the Reports pages were built on (the prototype's `UnpaidItem`). Pure, and it defines
// nothing of its own: an invoice is unpaid when the Invoices list says it is out (`invoices.rows`: Invoice sent or Past due, at its total),
// and work with no invoice is unpaid when the Jobs list's Billing says Unpaid or Failed (`jobRows`, which reads `jobUnpaid`, the one rule:
// only what is complete and not paid). So Aged receivables, the Invoices tiles, the Jobs list and Home's rows are the same facts.
// Revenue needs no translating: `reports.revenue` answers `RevenueFacts`, the shape the report reads.

/** Everything unpaid as of `today` ("2026-11-12"): every invoice that is out, then every job with complete, unpaid work and no invoice out. */
export function unpaidItemsOf(invoiceRows: readonly InvoiceRow[], data: AdminData, today: string): UnpaidItem[] {
  const clients = new Map(data.clients.map((c) => [c.id, c]))
  const sold = new Map((data.jobs ?? []).map((j) => [j.id, j]))
  const out = invoiceRows.filter((r) => isOut(r.status))
  const invoiced = new Set(out.map((r) => r.jobId))
  const items: UnpaidItem[] = out.map((r) => ({
    id: r.id,
    customerId: r.customerId,
    customer: r.customerName,
    street: r.street ?? "",
    town: clients.get(r.customerId)?.town ?? "",
    service: r.jobName,
    amount: r.balance,
    completedOn: r.sentOn,
    invoice: { id: r.id, number: r.number, sentOn: r.sentOn, dueOn: r.dueOn, remindedToday: r.remindedToday },
    jobId: r.jobId,
  }))
  for (const job of jobRows(data, `${today}T12:00:00Z`)) {
    if (invoiced.has(job.id) || job.owed <= 0 || (job.money !== "owed" && job.money !== "failed")) continue
    const client = clients.get(job.customerId)
    const done = data.visits.filter((v) => (v.jobId === job.id || sold.get(job.id)?.visitIds.includes(v.id)) && v.status === "completed" && v.completedOn).map((v) => v.completedOn!).sort()
    items.push({
      id: `job-${job.id}`,
      customerId: job.customerId,
      customer: job.name,
      street: client?.address ?? "",
      town: client?.town ?? "",
      service: job.title,
      amount: job.owed,
      completedOn: done.at(-1) ?? today,
      jobId: job.id,
      ...(job.money === "failed" ? { cardFailed: true } : {}),
    })
  }
  return items
}
