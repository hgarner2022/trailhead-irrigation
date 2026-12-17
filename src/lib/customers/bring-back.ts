import "server-only"
import { and, eq, isNotNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { recordEvent } from "@/lib/events/record"

/**
 * New work brings an archived customer back (the customer page's own words: "New work brings them back"): every writer that makes a job
 * calls this beside the insert. It clears the archive date and says so on the customer's story; a customer who is not archived is left
 * alone, in one update, so two writers at once bring them back once. Answers whether it brought them back.
 */
export async function bringBackForNewWork(db: Database, input: { organizationId: string; customerId: string; who: string; now: Date }): Promise<boolean> {
  const [row] = await db
    .update(s.customer)
    .set({ archivedAt: null, updatedAt: input.now })
    .where(and(eq(s.customer.id, input.customerId), eq(s.customer.organizationId, input.organizationId), isNotNull(s.customer.archivedAt)))
    .returning({ id: s.customer.id })
  if (!row) return false
  await recordEvent(db, { organizationId: input.organizationId, about: "customer", aboutId: input.customerId, customerId: input.customerId, kind: "customer.edited", detail: { archived: false, newWork: true }, who: input.who, at: input.now })
  return true
}
