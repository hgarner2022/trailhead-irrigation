import "server-only"
import { and, eq, inArray, or, sql } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { atomically } from "@/db/atomic"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { byPrincipal, idInput } from "../shared"
import { deleteBlocked } from "@/lib/customers/deletable"
import { getCustomerRow } from "./handlers"

// Delete customer (the owner, Dec 17 2026: "Merge and delete: I think we just need delete for now"). The reviewed page offers it only for a customer
// with nothing yet (`customer-page-actions.ts`, `untouched`; the dialog: "Nothing has happened for this customer: no jobs, no messages, no payments.").
// Money is a record, a job is canceled and never deleted, consent is append-only: so a customer is deleted only when deleting loses no record.
// The rule is `deleteBlocked`, read again here at the moment of deletion, whatever the screen showed; and the foreign keys of every record table
// (job, visit, quote, charge, invoice, photo, consent, message_log, inbound_message all reference the customer or its property) make a record
// added in between fail the whole delete, so it rolls back and nothing is lost.

/** The one sentence the API answers when the customer has anything on them. Built from the reviewed dialog's own words (`deleteCustomerCopy`). */
export const DELETE_REFUSAL = "Only a customer with nothing yet can be deleted: no jobs, no messages, no payments. Archive the customer instead."

/** A foreign key stopped the delete: a record was added to the customer while it ran (Postgres code 23503). */
const isForeignKey = (error: unknown): boolean => {
  for (let e: unknown = error, depth = 0; e && depth < 4; e = (e as { cause?: unknown }).cause, depth++) if ((e as { code?: string }).code === "23503") return true
  return false
}

export const customersDelete = defineHandler({
  name: "customers.delete",
  tech: "deny",
  method: "DELETE",
  path: "/customers/{id}",
  scope: "write",
  summary:
    "Delete a customer who has nothing yet: no job of any state, visit, quote, payment, invoice, photo, message, consent row, request or card. Their properties and their own story go with them, and the Settings change log keeps one line with their name and who deleted them. Refused for a customer with anything on them (archive them instead). Cannot be undone.",
  input: idInput,
  output: z.object({ id: idInput.shape.id, deleted: z.literal(true) }),
  async run(ctx, { id }) {
    const org = ctx.organizationId
    const row = await getCustomerRow(ctx, id)
    if (await deleteBlocked(ctx.db, org, id)) throw new ApiError("conflict", DELETE_REFUSAL)
    const props = (await ctx.db.select({ id: s.property.id }).from(s.property).where(and(eq(s.property.customerId, id), eq(s.property.organizationId, org)))).map((p) => p.id)
    const name = [row.firstName, row.lastName].filter(Boolean).join(" ")
    const story = or(eq(s.event.customerId, id), and(eq(s.event.about, "customer"), eq(s.event.aboutId, id)), ...(props.length ? [and(eq(s.event.about, "property"), inArray(s.event.aboutId, props))] : []))
    try {
      // One unit, foreign-key order. The first statement locks the customer's row, so a second press waits for the first and then finds nothing:
      // its change-log line is written only while the customer is still there, so one deletion is one line.
      await atomically(ctx.db, (d) => [
        d.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.id, id), eq(s.customer.organizationId, org))).for("update"),
        d.insert(s.settingsChange).select(
          d
            .select({
              id: sql<string>`${crypto.randomUUID()}`.as("id"),
              organizationId: s.customer.organizationId,
              byEmail: sql<string>`${byPrincipal(ctx)}`.as("by_email"),
              field: sql<string>`${name}`.as("field"),
              fromValue: sql<string>`${"Customer"}`.as("from_value"),
              toValue: sql<string>`${"Deleted"}`.as("to_value"),
              at: sql<Date>`${ctx.now.toISOString()}::timestamptz`.as("at"),
              createdAt: sql<Date>`now()`.as("created_at"),
              updatedAt: sql<Date>`now()`.as("updated_at"),
            })
            .from(s.customer)
            .where(and(eq(s.customer.id, id), eq(s.customer.organizationId, org))),
        ),
        // the customer's own story (added, edited, a note): it was about nobody else, and the change log keeps the one line that they were here
        d.delete(s.event).where(and(eq(s.event.organizationId, org), story)),
        // a sign-in made with their email points at nobody now; who a caller is, is read from the email on every request (`personPrincipal`)
        d.update(s.authUser).set({ customerId: null }).where(and(eq(s.authUser.organizationId, org), eq(s.authUser.customerId, id))),
        ...(props.length ? [d.delete(s.queueItem).where(and(eq(s.queueItem.organizationId, org), eq(s.queueItem.kind, "geocode"), eq(s.queueItem.status, "pending"), inArray(s.queueItem.key, props)))] : []),
        d.delete(s.property).where(and(eq(s.property.customerId, id), eq(s.property.organizationId, org))),
        d.delete(s.customer).where(and(eq(s.customer.id, id), eq(s.customer.organizationId, org))),
      ])
    } catch (error) {
      if (isForeignKey(error)) throw new ApiError("conflict", DELETE_REFUSAL)
      throw error
    }
    return { id, deleted: true as const }
  },
})
