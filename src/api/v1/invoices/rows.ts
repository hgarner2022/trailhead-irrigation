import "server-only"
import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { invoiceListStatus, type InvoiceListStatus } from "@/lib/money/words"
import { defineHandler } from "../../core/handler"
import { Id, today } from "../shared"
import { inScope } from "../visible"
import { InvoiceListStatus as StatusEnum, InvoiceRowOut, InvoiceTotalsOut } from "./schemas"

/** The most invoices read at once: the list is sorted, filtered and paged from these (a quote list reads 500 the same way). */
const READ_LIMIT = 2000

const RANK: Record<InvoiceListStatus, number> = { "past-due": 0, sent: 1, paid: 2, refunded: 2, canceled: 2 }
const OPEN: readonly InvoiceListStatus[] = ["sent", "past-due"]

export const invoicesRows = defineHandler({
  name: "invoices.rows",
  tech: "filtered",
  method: "GET",
  path: "/invoices/rows",
  scope: "read",
  summary:
    "The office's Invoices list: each invoice with its number, customer, street, service, amount, what is still to pay, its days, how it stands (Invoice sent, Past due, Paid, Refunded, Canceled), who is on its visit and whether a reminder went today. Past due first, then sent by due day, then the rest newest first. Filter by status, by person, by customer or job, or search by number (INV-2027-0042 or just 0042), customer name or street. Pages by `cursor`. The totals are the four tiles over every invoice the caller may see. A tech sees only the invoices of their own jobs.",
  input: z.object({
    status: StatusEnum.optional(),
    whoId: Id.optional().describe("The person on the invoice's visit."),
    customerId: Id.optional(),
    jobId: Id.optional(),
    search: z.string().trim().min(1).max(100).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25).describe("Rows per page, 1 to 100."),
    cursor: z.string().regex(/^\d+$/).optional().describe("The `next_cursor` of the previous page."),
  }),
  output: z.object({ data: z.array(InvoiceRowOut), next_cursor: z.string().nullable(), totals: InvoiceTotalsOut }),
  async run(ctx, input) {
    const org = ctx.organizationId
    const day = today(ctx)
    const found = await ctx.db
      .select({ inv: s.invoice, firstName: s.customer.firstName, lastName: s.customer.lastName, doNotServiceAt: s.customer.doNotServiceAt, street: s.property.address })
      .from(s.invoice)
      .innerJoin(s.customer, eq(s.customer.id, s.invoice.customerId))
      .innerJoin(s.job, eq(s.job.id, s.invoice.jobId))
      .leftJoin(s.property, eq(s.property.id, s.job.propertyId))
      .where(and(eq(s.invoice.organizationId, org), inScope(ctx, s.invoice.jobId, "job")))
      // newest first: past the read limit it is the oldest invoices that are left out, never the ones just sent (the rows are sorted for the screen below)
      .orderBy(desc(s.invoice.createdAt), desc(s.invoice.id))
      .limit(READ_LIMIT)
    const ids = found.map((r) => r.inv.id)
    const jobIds = [...new Set(found.map((r) => r.inv.jobId))]
    const paymentIds = found.flatMap((r) => (r.inv.paymentId ? [r.inv.paymentId] : []))

    // what each paid invoice's payment came to after the refunds that name it
    const money = paymentIds.length
      ? await ctx.db.select({ id: s.charge.id, amount: s.charge.amount, of: s.charge.refundsPaymentId }).from(s.charge).where(and(eq(s.charge.organizationId, org), eq(s.charge.status, "succeeded"), inArray(s.charge.id, paymentIds)))
      : []
    const refunds = paymentIds.length
      ? await ctx.db.select({ amount: s.charge.amount, of: s.charge.refundsPaymentId }).from(s.charge).where(and(eq(s.charge.organizationId, org), eq(s.charge.status, "succeeded"), isNotNull(s.charge.refundsPaymentId), inArray(s.charge.refundsPaymentId, paymentIds)))
      : []
    const settled = new Map<string, number>()
    for (const p of money) settled.set(p.id, p.amount)
    for (const r of refunds) settled.set(r.of!, (settled.get(r.of!) ?? 0) + r.amount)

    // what arrived on an open invoice's job since the invoice was made (a part payment by check, Venmo or cash leaves it open): it comes off what is still to pay, the rule the pay page reads (`invoicePayable`)
    const openJobIds = [...new Set(found.filter((r) => !r.inv.paidOn && !r.inv.cancelledAt).map((r) => r.inv.jobId))]
    const since = openJobIds.length
      ? await ctx.db.select({ jobId: s.charge.jobId, amount: s.charge.amount, createdAt: s.charge.createdAt }).from(s.charge).where(and(eq(s.charge.organizationId, org), eq(s.charge.status, "succeeded"), inArray(s.charge.jobId, openJobIds)))
      : []
    const stillToPay = (inv: (typeof found)[number]["inv"]) => {
      const arrived = since.filter((p) => p.jobId === inv.jobId && p.createdAt > inv.createdAt).reduce((n, p) => n + p.amount, 0)
      return Math.max(0, inv.total - Math.max(0, arrived))
    }

    // who: the person on the visit the invoice was sent after, else the job's first visit
    const visits = jobIds.length
      ? await ctx.db.select({ id: s.visit.id, jobId: s.visit.jobId, personId: s.visit.personId }).from(s.visit).where(and(eq(s.visit.organizationId, org), inArray(s.visit.jobId, jobIds))).orderBy(asc(s.visit.createdAt), asc(s.visit.id))
      : []
    const people = new Map((await ctx.db.select({ id: s.person.id, name: s.person.name }).from(s.person).where(eq(s.person.organizationId, org))).map((p) => [p.id, p.name]))
    const whoOf = (jobId: string, visitId: string | undefined) => {
      const mine = visits.filter((v) => v.jobId === jobId)
      const v = (visitId ? mine.find((x) => x.id === visitId) : undefined) ?? mine.find((x) => x.personId) ?? undefined
      return v?.personId ?? null
    }

    // a reminder already went today: its message key is `invoice-<id>-<today>`
    const keys = ids.map((id) => `invoice-${id}-${day}`)
    const reminded = new Set(
      keys.length ? (await ctx.db.select({ key: s.messageLog.key }).from(s.messageLog).where(and(eq(s.messageLog.organizationId, org), eq(s.messageLog.kind, "invoice-reminder"), inArray(s.messageLog.key, keys)))).map((m) => m.key) : [],
    )

    const month = day.slice(0, 7)
    const all = found.map(({ inv, firstName, lastName, doNotServiceAt, street }) => {
      const status = invoiceListStatus(inv, day, inv.paymentId ? (settled.get(inv.paymentId) ?? null) : null)
      const whoId = whoOf(inv.jobId, inv.lines.find((l) => l.visitId)?.visitId ?? undefined)
      return {
        status,
        inv,
        row: {
          id: inv.id, number: inv.number, customerId: inv.customerId, customerName: [firstName, lastName].filter(Boolean).join(" "), doNotService: Boolean(doNotServiceAt), street: street ?? null, jobId: inv.jobId,
          jobName: inv.lines[0]?.name ?? "", amount: inv.total, balance: OPEN.includes(status) ? stillToPay(inv) : 0, sentOn: inv.sentOn, dueOn: inv.dueOn, paidOn: inv.paidOn,
          status, who: whoId ? (people.get(whoId) ?? null) : null, whoId, remindedToday: reminded.has(`invoice-${inv.id}-${day}`),
        },
      }
    })

    const sum = (rows: typeof all, f: (r: (typeof all)[number]) => number) => ({ total: rows.reduce((n, r) => n + f(r), 0), count: rows.length })
    const totals = {
      unpaid: sum(all.filter((r) => OPEN.includes(r.status)), (r) => r.row.balance),
      pastDue: sum(all.filter((r) => r.status === "past-due"), (r) => r.row.balance),
      sentThisMonth: sum(all.filter((r) => r.status !== "canceled" && r.row.sentOn.startsWith(month)), (r) => r.row.amount),
      paidThisMonth: sum(all.filter((r) => r.status === "paid" && r.row.paidOn?.startsWith(month)), (r) => r.row.amount),
    }

    const words = (input.search ?? "").toLowerCase().split(/\s+/).filter(Boolean)
    const rows = all
      .filter((r) => (!input.status || r.status === input.status) && (!input.whoId || r.row.whoId === input.whoId) && (!input.customerId || r.row.customerId === input.customerId) && (!input.jobId || r.row.jobId === input.jobId))
      .filter((r) => words.every((w) => `${r.row.number} ${r.row.customerName} ${r.row.street ?? ""}`.toLowerCase().includes(w)))
      .sort((a, b) => RANK[a.status] - RANK[b.status] || (RANK[a.status] < 2 ? a.row.dueOn.localeCompare(b.row.dueOn) : b.row.sentOn.localeCompare(a.row.sentOn)) || a.row.number.localeCompare(b.row.number))
      .map((r) => r.row)
    const from = Number(input.cursor ?? 0)
    const data = rows.slice(from, from + input.limit)
    return { data, next_cursor: from + input.limit < rows.length ? String(from + input.limit) : null, totals }
  },
})
