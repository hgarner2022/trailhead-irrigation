import "server-only"
import type { Ctx } from "@/api/core/context"
import { countUnreadConversations } from "@/api/v1/conversations/unread"
import { countPastDueInvoices } from "@/api/v1/invoices/past-due"
import { isTech, loadVisibleScope } from "@/api/v1/visible"
import { railCounts } from "@/lib/admin/requests-quotes-data"
import { typedBy } from "@/lib/messaging/texter"
import { loadCompany } from "@/lib/settings/server/company"
import type { Company } from "@/lib/settings/company"

export interface ShellData {
  /** the rail's counts: requests nobody has opened (a tech has none) and quotes waiting for an answer */
  counts: { requests: number; quotes: number }
  /** conversations with an unread reply: the Messages icon's badge */
  unread: number
  /** invoices past due: the count beside Invoices */
  pastDue: number
  company: Company
  /** the first name a text typed here opens with, or null */
  texter: string | null
}

/**
 * Everything the admin's frame reads, for the signed-in person's context. It runs on every admin page and again after every server action, so it is small on
 * purpose: each number is a count (never a list read for its length), and the reads that do not depend on each other go out together. A tech's scope is read
 * once, before the two counts it narrows. A read that fails shows no count (or the seed's company, or no name) rather than stopping the page.
 */
export async function loadShellData(ctx: Ctx): Promise<ShellData> {
  const principal = ctx.principal
  const email = principal.kind === "person" ? principal.email : ""
  const tech = isTech(ctx)
  // the two counts below read the tech's scope; nobody else has one
  const scope = tech ? loadVisibleScope(ctx) : Promise.resolve(null)
  const [counts, unread, pastDue, company, texter] = await Promise.all([
    railCounts(ctx, { tech, email }),
    scope.then(() => countUnreadConversations(ctx)).catch(() => 0),
    scope.then(() => countPastDueInvoices(ctx)).catch(() => 0),
    loadCompany(ctx.db, ctx.organizationId),
    typedBy(ctx.db, ctx.organizationId, email).catch(() => null),
  ])
  return { counts, unread, pastDue, company, texter }
}
