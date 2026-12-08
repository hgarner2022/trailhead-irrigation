import "server-only"
import * as s from "@/db/schema"
import type { Ctx } from "@/api/core/context"
import { readAppUrl } from "@/lib/env"
import { queueStaffMessage } from "@/lib/messaging/queue"
import type { QuoteRow } from "./queries"

/** The alert kind on Home for a quote a customer decided. */
export const QUOTE_DECIDED = "quote-decided"

const dollars = (n: number) => `$${n.toLocaleString("en-US")}`

/** The Home line: "Andrea Dalton approved quote Q-2027-0007, $1,200." */
export const decidedMessage = (name: string, quote: Pick<QuoteRow, "number" | "total">, outcome: "approved" | "declined") => `${name} ${outcome} quote ${quote.number}, ${dollars(quote.total)}.`

/**
 * Tells the office a customer decided a quote (Hannah, Dec 8 2026: a Home row and an email, never a text): one Home row (`admin_alert`, kind `quote-decided`, whose key is the quote's
 * id and whose job is the one the approval made) and one email to the owners and admins through the staff message path. Once per quote. A decision the office made itself raises nothing.
 */
export async function alertDecided(ctx: Ctx, quote: Pick<QuoteRow, "id" | "number" | "total">, name: string, outcome: "approved" | "declined", jobId: string | null): Promise<void> {
  const message = decidedMessage(name, quote, outcome)
  await ctx.db.insert(s.adminAlert).values({ organizationId: ctx.organizationId, kind: QUOTE_DECIDED, key: quote.id, jobId, message }).onConflictDoNothing()
  await queueStaffMessage(ctx.db, ctx.organizationId, "admin-alert", `quote-${outcome}:${quote.id}`, {
    origin: readAppUrl(),
    title: message.replace(/\.$/, ""),
    detail: message,
    path: jobId ? `/admin/jobs?job=${encodeURIComponent(jobId)}` : "/admin",
  })
}
