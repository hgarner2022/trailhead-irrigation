import "server-only"
import { and, eq, inArray, isNull, isNotNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { recordEvent, whoOf } from "@/lib/events/record"
import { loadJobKinds } from "@/lib/jobs/kind-load"
import { stageOf } from "@/lib/jobs/stage"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { idInput } from "../shared"
import { customerOut, getCustomerRow } from "./handlers"
import { CustomerOut } from "./schemas"

// What the office decides about a customer, as facts on the row (migration 0035, docs/DATA_MODEL.md "customer.archived_at"):
// Archive (off the default Customers list, nothing deleted, new work brings them back), Do not service (a mark with an optional
// staff-only reason; it warns and blocks nothing) and Contact by (text, email or both). Each is the office's: an admin or a key with
// the write scope, never a tech. Each change is one `customer.edited` event on the customer's story, in staff-only words.

type CustomerRow = typeof s.customer.$inferSelect

const set = async (ctx: Ctx, id: string, values: Partial<CustomerRow>) => {
  const [row] = await ctx.db.update(s.customer).set({ ...values, updatedAt: ctx.now }).where(and(eq(s.customer.id, id), eq(s.customer.organizationId, ctx.organizationId))).returning()
  return row!
}
const told = (ctx: Ctx, id: string, detail: Record<string, unknown>) =>
  recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "customer", aboutId: id, customerId: id, kind: "customer.edited", detail, who: whoOf(ctx), at: ctx.now })

/**
 * The names of each customer's open work as their page titles it ("Repair", "Season Pass TH-2027-0014"): a job open, waiting on a quote or with a
 * quote out; a pending pass is no job yet. Quotes first, then jobs newest first. One customer, or every customer at once (the Customers list's
 * bulk Archive), by the same rule.
 */
export async function openWorkByCustomer(ctx: Ctx, customerId?: string): Promise<Map<string, string[]>> {
  const db = ctx.db
  const org = ctx.organizationId
  const found = new Map<string, string[]>()
  const add = (id: string, name: string) => found.set(id, [...(found.get(id) ?? []), name])
  const jobs = (await db.select().from(s.job).where(and(customerId ? eq(s.job.customerId, customerId) : undefined, eq(s.job.organizationId, org), isNull(s.job.cancelledAt)))).filter((j) => j.season === null || j.soldOn)
  // a quote the customer still holds is open work too, with no job until they approve it
  const waiting = await db.select({ customerId: s.quote.customerId, serviceName: s.quote.serviceName }).from(s.quote).where(and(customerId ? eq(s.quote.customerId, customerId) : undefined, eq(s.quote.organizationId, org), isNotNull(s.quote.sentOn), isNull(s.quote.outcome), isNull(s.quote.replacedByQuoteId), isNull(s.quote.archivedAt), isNull(s.quote.jobId)))
  for (const q of waiting) add(q.customerId, q.serviceName)
  if (!jobs.length) return found
  const ids = jobs.map((j) => j.id)
  const [visits, lines, payments, kinds] = await Promise.all([
    db.select().from(s.visit).where(and(inArray(s.visit.jobId, ids), eq(s.visit.organizationId, org))),
    db.select().from(s.lineItem).where(and(inArray(s.lineItem.jobId, ids), eq(s.lineItem.organizationId, org))),
    db.select().from(s.charge).where(and(inArray(s.charge.jobId, ids), eq(s.charge.organizationId, org))),
    loadJobKinds(db, org, jobs),
  ])
  for (const j of jobs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())) {
    const stage = stageOf({ kind: kinds.get(j.id)!, cancelledAt: j.cancelledAt, soldOn: j.soldOn, quoteSentOn: j.quoteSentOn, quoteAcceptedOn: j.quoteAcceptedOn, lines: lines.filter((l) => l.jobId === j.id), visits: visits.filter((v) => v.jobId === j.id), payments: payments.filter((p) => p.jobId === j.id) })
    if (stage === "open" || stage === "needs-a-quote" || stage === "quoted") add(j.customerId, j.season !== null ? `Season Pass ${j.passNumber ?? j.season}` : (lines.find((l) => l.jobId === j.id && !l.cancelledAt)?.name ?? "Job"))
  }
  return found
}

export const openJobNames = async (ctx: Ctx, customerId: string): Promise<string[]> => (await openWorkByCustomer(ctx, customerId)).get(customerId) ?? []

/** The refusal, in the words of the reviewed page's dialog. */
export const openJobsRefusal = (names: readonly string[]) => `Open jobs: ${names.join(", ")}. Finish or cancel them first.`

export const customersArchive = defineHandler({
  name: "customers.archive",
  tech: "deny",
  method: "POST",
  path: "/customers/{id}/archive",
  scope: "write",
  summary: "Archive a customer: they leave the default Customers list until new work brings them back. Nothing is deleted. Refused while the customer has an open job; an unpaid balance does not stop it. Archiving an archived customer changes nothing.",
  input: idInput,
  output: CustomerOut,
  async run(ctx, { id }) {
    const before = await getCustomerRow(ctx, id)
    if (before.archivedAt) return customerOut(ctx, before)
    const open = await openJobNames(ctx, id)
    if (open.length) throw new ApiError("conflict", openJobsRefusal(open))
    const row = await set(ctx, id, { archivedAt: ctx.now })
    await told(ctx, id, { archived: true })
    return customerOut(ctx, row)
  },
})

export const customersUnarchive = defineHandler({
  name: "customers.unarchive",
  tech: "deny",
  method: "POST",
  path: "/customers/{id}/unarchive",
  scope: "write",
  summary: "Bring an archived customer back to the Customers list. A customer who is not archived is answered as they are.",
  input: idInput,
  output: CustomerOut,
  async run(ctx, { id }) {
    const before = await getCustomerRow(ctx, id)
    if (!before.archivedAt) return customerOut(ctx, before)
    const row = await set(ctx, id, { archivedAt: null })
    await told(ctx, id, { archived: false })
    return customerOut(ctx, row)
  },
})

export const customersSetDoNotService = defineHandler({
  name: "customers.setDoNotService",
  tech: "deny",
  method: "POST",
  path: "/customers/{id}/do-not-service",
  scope: "write",
  summary: "Mark a customer Do not service, or clear the mark, with an optional reason only staff read. It is a warning: it blocks no job, visit or message. The same mark and reason again changes nothing.",
  input: idInput.extend({ on: z.boolean(), reason: z.string().max(500).optional().describe("Optional, staff only; kept in the customer's history and never shown to the customer.") }),
  output: CustomerOut,
  async run(ctx, { id, on, reason }) {
    const before = await getCustomerRow(ctx, id)
    const why = on ? reason?.trim() || null : null
    if (Boolean(before.doNotServiceAt) === on && (before.doNotServiceReason ?? null) === why) return customerOut(ctx, before)
    const row = await set(ctx, id, { doNotServiceAt: on ? (before.doNotServiceAt ?? ctx.now) : null, doNotServiceReason: why })
    await told(ctx, id, { doNotService: on, ...(why ? { doNotServiceReason: why } : {}) })
    return customerOut(ctx, row)
  },
})

export const customersSetContactBy = defineHandler({
  name: "customers.setContactBy",
  tech: "deny",
  method: "POST",
  path: "/customers/{id}/contact-by",
  scope: "write",
  summary: "Set how the customer asked to be reached about visits and billing: text, email or both. With email, a message that could go either way goes by email; a text with no email form (On my way, a text the office types) still goes by text. A reply of STOP is never undone by this.",
  input: idInput.extend({ contactBy: z.enum(["text", "email", "both"]) }),
  output: CustomerOut,
  async run(ctx, { id, contactBy }) {
    const before = await getCustomerRow(ctx, id)
    if (before.contactBy === contactBy) return customerOut(ctx, before)
    const row = await set(ctx, id, { contactBy })
    await told(ctx, id, { changed: { contactBy: { from: before.contactBy, to: contactBy } } })
    return customerOut(ctx, row)
  },
})
