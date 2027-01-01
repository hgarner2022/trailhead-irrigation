import "server-only"
import { and, eq, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Ctx } from "@/api/core/context"
import { countUnreadConversations } from "@/api/v1/conversations/unread"
import { countPastDueInvoices } from "@/api/v1/invoices/past-due"
import { isTech, loadVisibleScope } from "@/api/v1/visible"
import { railCounts } from "@/lib/admin/requests-quotes-data"
import { customerFacingFirstName } from "@/lib/portal/words"
import { personPhotoUrl } from "@/lib/photos/rules"
import { loadCompany } from "@/lib/settings/server/company"
import { loadServiceArea } from "@/lib/settings/server/service-area"
import type { ServiceArea } from "@/lib/settings/service-area"
import type { Company } from "@/lib/settings/company"

export interface ShellData {
  /** the rail's counts: requests nobody has opened (a tech has none) and quotes waiting for an answer */
  counts: { requests: number; quotes: number }
  /** conversations with an unread reply: the Messages icon's badge */
  unread: number
  /** invoices past due: the count beside Invoices */
  pastDue: number
  company: Company
  /** the towns and ZIP codes served, for the address box */
  area: ServiceArea
  /** the first name a text typed here opens with, or null */
  texter: string | null
  /** the signed-in person's own row, for the account menu and its Profile row; null when their email is nobody's */
  me: { name: string; initials: string; photo: string | null } | null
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
  // one read of the person's own row gives the account menu their name and the message boxes the first name a text opens with
  const [counts, unread, pastDue, company, area, me] = await Promise.all([
    railCounts(ctx, { tech, email }),
    scope.then(() => countUnreadConversations(ctx)).catch(() => 0),
    scope.then(() => countPastDueInvoices(ctx)).catch(() => 0),
    loadCompany(ctx.db, ctx.organizationId),
    loadServiceArea(ctx.db, ctx.organizationId),
    ctx.db
      .select({ id: s.person.id, name: s.person.name, initials: s.person.initials, photoKey: s.person.photoKey })
      .from(s.person)
      .where(and(eq(s.person.organizationId, ctx.organizationId), sql`lower(${s.person.email}) = ${email.toLowerCase()}`, eq(s.person.active, true)))
      .then((rows) => (rows[0] ? { name: rows[0].name, initials: rows[0].initials, photo: personPhotoUrl(rows[0].id, rows[0].photoKey) } : null))
      .catch(() => null),
  ])
  return { counts, unread, pastDue, company, area, texter: customerFacingFirstName(me?.name), me }
}
