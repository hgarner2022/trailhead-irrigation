import "server-only"
import { and, eq, sql, type SQLWrapper } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"

// The one rule for Delete customer (`customers.delete`, and `customers.get`'s `deletable`, which the customer page reads to offer it).

/**
 * True when the customer holds anything that is a record, so deleting them would lose it: a job of any state (a Season Pass is a job, a pending
 * one too), a visit, a quote (a Draft too), a payment row, an invoice, a photo, a message we queued or sent, a text they sent us, a consent row,
 * a request that became work for them, or a card or Stripe customer (Stripe holds them; our row is the only way to reach it). One query.
 * Null when the customer is not in this organization.
 */
export async function deleteBlocked(db: Database, organizationId: string, customerId: string): Promise<boolean | null> {
  const [row] = await db.select(records()).from(s.customer).where(and(eq(s.customer.id, customerId), eq(s.customer.organizationId, organizationId)))
  if (!row) return null
  return Object.values(row).some(Boolean)
}

/** Every customer who may be deleted, by the same rule (the Customers list's bulk Delete). */
export async function deletableCustomerIds(db: Database, organizationId: string): Promise<string[]> {
  const rows = await db.select({ id: s.customer.id, ...records() }).from(s.customer).where(eq(s.customer.organizationId, organizationId))
  return rows.filter((r) => !Object.entries(r).some(([key, held]) => key !== "id" && held)).map((r) => r.id)
}

/** One column per kind of record: true when the customer holds one. */
function records() {
  // the outer row is written out as "customer"."id": a column inside sql`` renders unqualified, and in the subquery it would bind to the inner table's own id
  const has = (table: SQLWrapper, column: SQLWrapper) => sql<boolean>`exists (select 1 from ${table} where ${column} = "customer"."id")`
  return {
    job: has(s.job, s.job.customerId),
    visit: has(s.visit, s.visit.customerId),
    quote: has(s.quote, s.quote.customerId),
    payment: has(s.charge, s.charge.customerId),
    invoice: has(s.invoice, s.invoice.customerId),
    photo: has(s.photo, s.photo.customerId),
    message: has(s.messageLog, s.messageLog.customerId),
    inbound: has(s.inboundMessage, s.inboundMessage.customerId),
    consent: has(s.consent, s.consent.customerId),
    request: has(s.request, s.request.customerId),
    stripe: sql<boolean>`(${s.customer.stripeCustomerId} is not null or ${s.customer.stripePaymentMethodId} is not null)`,
  }
}
