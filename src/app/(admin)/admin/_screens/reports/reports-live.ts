import { placeOf } from "@/lib/admin/properties"
import type { AdminData } from "@/lib/admin/types"
import type { SeasonPassFacts } from "@/lib/reports/season-pass-facts"
import { passTotals } from "../design/reports/report-models"
import type { UnpaidItem } from "../design/reports/aging"
import { isOut, type InvoiceRow } from "../invoices/invoices-model"
import { jobRows } from "../jobs-model"

// The ONE translator from the app's data to what the Reports pages were built on (the prototype's `UnpaidItem`). Pure, and it defines
// nothing of its own: an invoice is unpaid when the Invoices list says it is out (`invoices.rows`: Invoice sent or Past due, at its total),
// and work with no invoice (or beyond the invoice on its job) is unpaid when the Jobs list's Billing says Unpaid or Failed (`jobRows`, which reads `jobUnpaid`, the one rule:
// only what is complete and not paid). So Aged receivables, the Invoices tiles, the Jobs list and Home's rows are the same facts.
// Revenue, Products and services, Quotes and Season Pass need no translating: `reports.revenue`, `reports.productsAndServices`, `reports.quotes`
// and `reports.seasonPass` answer the shapes those reports read (`src/lib/reports/`). The home's Season Passes figure is read by the Season Pass
// report's own model (`passTotals`), so the home and the report say the same count.

/** The home's Season Passes figure: this season, its passes (canceled ones left out) and last season's. */
export function passGlanceOf(facts: SeasonPassFacts): { season: number; now: number; then: number } {
  return { season: facts.season, now: passTotals(facts.passes, facts.season).passes, then: passTotals(facts.passes, facts.season - 1).passes }
}

/** Everything unpaid as of `today` ("2026-11-12"): every invoice that is out, then every job with complete, unpaid work and no invoice out. */
export function unpaidItemsOf(invoiceRows: readonly InvoiceRow[], data: AdminData, today: string): UnpaidItem[] {
  const clients = new Map(data.clients.map((c) => [c.id, c]))
  const sold = new Map((data.jobs ?? []).map((j) => [j.id, j]))
  const out = invoiceRows.filter((r) => isOut(r.status))
  const invoiced = new Map<string, number>()
  for (const r of out) invoiced.set(r.jobId, (invoiced.get(r.jobId) ?? 0) + r.balance)
  const items: UnpaidItem[] = out.map((r) => ({
    id: r.id,
    customerId: r.customerId,
    customer: r.customerName,
    street: r.street ?? "",
    town: placeOf(clients.get(r.customerId), sold.get(r.jobId)?.propertyId).town ?? "",
    service: r.jobName,
    amount: r.balance,
    completedOn: r.sentOn,
    invoice: { id: r.id, number: r.number, sentOn: r.sentOn, dueOn: r.dueOn, remindedToday: r.remindedToday },
    jobId: r.jobId,
  }))
  for (const job of jobRows(data, `${today}T12:00:00Z`)) {
    // a job with an invoice out can still hold complete work that no invoice asks for: what it owes beyond the invoice
    const billed = invoiced.get(job.id)
    const amount = job.owed - (billed ?? 0)
    if (amount <= 0 || (billed === undefined && job.money !== "owed" && job.money !== "failed")) continue
    // the job's own home, not the customer's first
    const at = placeOf(clients.get(job.customerId), sold.get(job.id)?.propertyId)
    const done = data.visits.filter((v) => (v.jobId === job.id || sold.get(job.id)?.visitIds.includes(v.id)) && v.status === "completed" && v.completedOn).map((v) => v.completedOn!).sort()
    items.push({
      id: `job-${job.id}`,
      customerId: job.customerId,
      customer: job.name,
      street: at.address ?? "",
      town: at.town ?? "",
      service: job.title,
      amount,
      completedOn: done.at(-1) ?? today,
      jobId: job.id,
      ...(job.money === "failed" ? { cardFailed: true } : {}),
    })
  }
  return items
}
