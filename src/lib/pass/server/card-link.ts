import "server-only"
import { and, eq } from "drizzle-orm"
import type Stripe from "stripe"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { ApiError } from "@/api/core/errors"
import { createCardUpdateSession } from "@/lib/stripe/card-update"
import { ensureStripeCustomer } from "@/lib/stripe/customer"
import { baseData, cardWords } from "@/lib/messaging/data"
import { queueMessage } from "@/lib/messaging/queue"
import { loadPassRecord } from "./record"

/** Makes a fresh card link and queues it as an email to the customer: to update the card on file, or to add one to a pass sold with none. Each call is its own message, so a second request sends a second link. */
export async function queueCardUpdateLink(db: Database, stripe: Stripe, organizationId: string, passId: string, origin: string): Promise<void> {
  const pass = await loadPassRecord(db, passId, organizationId)
  if (!pass) throw new ApiError("not_found", "Pass not found")
  await queueCustomerCardLink(db, stripe, organizationId, pass.customerId, origin, { passId: pass.jobId, missing: "Pass not found" })
}

/**
 * The same card link and the same email for any customer, with or without a pass (a repair customer whose card failed, or who has none): the setup session names the
 * customer (`appCustomerId`, as the account's own "Update your card" does) unless a pass is given, and the card it saves lands on the customer either way (`applyCardUpdate`).
 */
export async function queueCustomerCardLink(db: Database, stripe: Stripe, organizationId: string, customerId: string, origin: string, opts: { passId?: string; missing?: string } = {}): Promise<void> {
  const [customer] = await db.select().from(s.customer).where(and(eq(s.customer.id, customerId), eq(s.customer.organizationId, organizationId)))
  if (!customer) throw new ApiError("not_found", opts.missing ?? "Customer not found")
  if (!customer.email) throw new ApiError("unprocessable", "This customer has no email address")
  const stripeCustomerId = await ensureStripeCustomer(db, stripe, customer.id, undefined, organizationId)
  const session = await createCardUpdateSession(stripe, { ...(opts.passId ? { passId: opts.passId } : { appCustomerId: customer.id }), customerId: stripeCustomerId, origin })
  await queueMessage(db, {
    organizationId, customerId: customer.id, kind: "card-failed", key: `link-${session.id}`,
    data: { ...baseData(origin, customer), amount: null, visitName: null, card: cardWords(customer), address: null, updateUrl: session.url },
  })
}
