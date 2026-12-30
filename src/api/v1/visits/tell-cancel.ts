import "server-only"
import { customerStreet } from "@/lib/admin/address-needed"
import { and, eq, isNull, or } from "drizzle-orm"
import * as s from "@/db/schema"
import { readAppUrl } from "@/lib/env"
import { baseData } from "@/lib/messaging/data"
import { messageChannel, queueMessage } from "@/lib/messaging/queue"
import { personOn } from "@/lib/messaging/texter"
import { visitLinkUrl } from "@/lib/messaging/tokens"
import { kindName } from "@/lib/pass/server/messages"
import type { Ctx } from "../../core/context"

// The one "Visit canceled by us" message (docs/plans/2026-11-20-customer-messages-inventory.md row 8), queued by `visits.cancel` and, for a job
// with one visit to cancel, by `jobs.cancel`: the same words, the same key (the visit id), the same channel and consent rules.

/** What the customer paid that stays as it is: this visit's own payments and any made on the job as a whole (as the customer's own cancel counts it). */
async function paidOnVisit(ctx: Pick<Ctx, "db" | "organizationId">, jobId: string, visitId: string): Promise<number> {
  const rows = await ctx.db.select({ amount: s.charge.amount }).from(s.charge).where(and(eq(s.charge.organizationId, ctx.organizationId), eq(s.charge.jobId, jobId), eq(s.charge.status, "succeeded"), or(eq(s.charge.visitId, visitId), isNull(s.charge.visitId))))
  return Math.max(rows.reduce((sum, r) => sum + r.amount, 0), 0)
}

/** The visit's day, read before the cancel clears it, goes in the message. Queues the one "visit canceled by us" message and answers how it goes, or null when the customer cannot be reached (nothing is queued and the cancel is not refused). */
export async function tellCanceledByUs(ctx: Pick<Ctx, "db" | "organizationId">, visit: typeof s.visit.$inferSelect, address: string, note: string | undefined): Promise<"sms" | "email" | null> {
  const [customer] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.id, visit.customerId), eq(s.customer.organizationId, ctx.organizationId)))
  if (!customer) return null
  const channel = await messageChannel(ctx.db, customer, "visit-cancelled-by-us")
  if (!channel) return null
  const origin = readAppUrl()
  const data = { ...baseData(origin, customer), serviceName: kindName(visit.kind), address: customerStreet(address), day: visit.scheduledOn, paid: await paidOnVisit(ctx, visit.jobId, visit.id), visitUrl: visitLinkUrl(origin, visit.id, visit.customerId), person: await personOn(ctx.db, ctx.organizationId, visit.personId), ...(note ? { note } : {}) }
  const queued = await queueMessage(ctx.db, { organizationId: ctx.organizationId, customerId: customer.id, visitId: visit.id, kind: "visit-cancelled-by-us", key: visit.id, data })
  return queued ? channel : null
}
