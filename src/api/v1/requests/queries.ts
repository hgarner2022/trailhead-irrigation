import "server-only"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import { requestStateOf } from "@/lib/quotes/rules"
import type { Ctx } from "../../core/context"
import { notFound } from "../../core/errors"
import { canSeeContact } from "../shared"
import type { RequestOutType } from "./schemas"

export type RequestRow = typeof s.request.$inferSelect

/** A request as the API shows it. The contact details go only to a key or person that may write. */
export function requestOut(ctx: Ctx, r: RequestRow): RequestOutType {
  const contact = canSeeContact(ctx)
  return {
    id: r.id, firstName: r.firstName, lastName: r.lastName, phone: contact ? r.phone : null, email: contact ? r.email : null, contact: r.contact,
    street: r.street, town: r.town, zip: r.zip, serviceKey: r.serviceKey, serviceName: r.serviceName, words: r.words, source: r.source,
    receivedAt: r.receivedAt.toISOString(), state: requestStateOf(r), archiveReason: r.archiveReason, becameQuoteId: r.becameQuoteId, becameJobId: r.becameJobId, customerId: r.customerId,
  }
}

/** One of the organization's requests; another organization's is not found. */
export async function loadRequest(ctx: Ctx, id: string): Promise<RequestRow> {
  const [row] = await ctx.db.select().from(s.request).where(and(eq(s.request.id, id), eq(s.request.organizationId, ctx.organizationId)))
  if (!row) throw notFound("Request")
  return row
}
