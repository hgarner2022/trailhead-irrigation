import "server-only"
import { and, eq, gte, isNotNull, isNull, ne } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { customerStreet } from "@/lib/admin/address-needed"
import { baseData } from "@/lib/messaging/data"
import { queueMessage } from "@/lib/messaging/queue"
import { loadPassRecord } from "./record"

/** The Home line for a canceled pass: "Season Pass TH-2027-0004 cancelled: Andrea, Erie". */
export const cancelledMessage = (number: string, firstName: string, town: string) => `Season Pass ${number} canceled: ${firstName}, ${town}`

async function loadPass(db: Database, passId: string, organizationId?: string) {
  const pass = await loadPassRecord(db, passId, organizationId)
  if (!pass) throw new Error(`Pass ${passId} not found`)
  const [row] = await db
    .select({ customer: s.customer, town: s.property.town, address: s.property.address })
    .from(s.customer)
    .innerJoin(s.property, eq(s.property.id, pass.propertyId))
    .where(eq(s.customer.id, pass.customerId))
  if (!row) throw new Error(`Pass ${passId} not found`)
  return { pass, ...row }
}

/**
 * The `pass-cancel` task. There is no Jobber API connection, so it cancels no Jobber jobs: it raises the Home alert (one per
 * pass, a repeat adds nothing) and the Claude routine (`docs/jobber-routine.md`) reads cancelled passes and cancels their
 * Jobber requests and jobs. The id may be a job id or the old pass id of a task queued before the move; the alert is keyed by the
 * job id either way. Returns whether this call raised the alert.
 */
export async function cancelPassTask(db: Database, passId: string, organizationId?: string): Promise<boolean> {
  const { pass, customer, town } = await loadPass(db, passId, organizationId)
  if (!pass.cancelledAt) return false
  const added = await db
    .insert(s.adminAlert)
    .values({ organizationId: pass.organizationId, kind: "pass-cancelled", key: pass.jobId, jobId: pass.jobId, message: cancelledMessage(pass.number, customer.firstName, town) })
    .onConflictDoNothing()
    .returning({ id: s.adminAlert.id })
  return added.length > 0
}

/** The `cancelled` email row: nothing further is charged, with the pass page link. A customer with no email gets none. The message is once per pass (its key is the job id, which the old pass id resolves to). */
export async function queueCancelledEmail(db: Database, passId: string, origin: string, organizationId?: string): Promise<boolean> {
  const { pass, customer, address } = await loadPass(db, passId, organizationId)
  if (!customer.email) return false
  // Another home's pass goes on, and is still charged: the email then says which home this one was for.
  const others = await db.select({ id: s.job.id }).from(s.job).where(and(eq(s.job.organizationId, pass.organizationId), eq(s.job.customerId, customer.id), ne(s.job.propertyId, pass.propertyId), isNotNull(s.job.season), isNotNull(s.job.soldOn), isNull(s.job.cancelledAt), gte(s.job.season, pass.season))).limit(1)
  const street = others.length ? customerStreet(address) : ""
  return queueMessage(db, { organizationId: pass.organizationId, customerId: customer.id, kind: "cancelled", key: pass.jobId, data: { ...baseData(origin, customer), season: pass.season, ...(street ? { address: street } : {}) } })
}
