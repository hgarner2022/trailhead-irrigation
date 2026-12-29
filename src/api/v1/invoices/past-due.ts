import "server-only"
import { and, eq, isNull, lt, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { today } from "../shared"
import { inScope } from "../visible"

/**
 * `invoiceListStatus(...) === "past-due"` (`src/lib/money/words.ts`) as a `where`: not canceled, not paid, and the day after its due day has come.
 * The Invoices list decides row by row with that function; this is the same rule for a count, and `past-due.test.ts` holds the two equal.
 */
export const pastDueOn = (day: string) => and(isNull(s.invoice.cancelledAt), isNull(s.invoice.paidOn), lt(s.invoice.dueOn, day))

/**
 * How many invoices are past due, as the caller may see them (a tech: their own jobs'): the count of the Invoices list's Past due tile (`invoices.rows` `totals.pastDue.count`),
 * read with one count where the list reads every invoice. The caller loads a tech's scope first (`loadVisibleScope`, as `callApi` does before a handler); a tech whose scope was never loaded counts nothing.
 */
export async function countPastDueInvoices(ctx: Ctx): Promise<number> {
  const [row] = await ctx.db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.invoice)
    .where(and(eq(s.invoice.organizationId, ctx.organizationId), inScope(ctx, s.invoice.jobId, "job"), pastDueOn(today(ctx))))
  return row?.n ?? 0
}
