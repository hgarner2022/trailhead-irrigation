import "server-only"
import * as s from "@/db/schema"
import type { Ctx } from "@/api/core/context"
import { readAppUrl } from "@/lib/env"
import { queueStaffMessage } from "@/lib/messaging/queue"

/** The alert kind on Home for a request nobody has acted on (the Home screens already name it "Quote request"). */
export const QUOTE_REQUEST = "quote-request"

/** The Home line, in the prototype's words: "New request from Rosa Delgado, Christmas lights, Louisville." */
export function requestMessage(r: { firstName: string; lastName: string | null; serviceName: string | null; town: string | null }): string {
  const name = [r.firstName, r.lastName].filter(Boolean).join(" ")
  return `New request from ${name}${r.serviceName ? `, ${r.serviceName}` : ""}${r.town ? `, ${r.town}` : ""}.`
}

/**
 * Tells the office a request came in (Hannah, Dec 8 2026: a Home row and an email, never a text): one Home row (`admin_alert`, kind `quote-request`, whose key is the
 * request's id) and one email to the owners and admins through the staff message path (none for a contact-form post, whose own email to Ryan is the one). Once per request.
 */
export async function alertRequest(ctx: Ctx, request: { id: string; source?: string; firstName: string; lastName: string | null; serviceName: string | null; town: string | null }): Promise<void> {
  const message = requestMessage(request)
  await ctx.db.insert(s.adminAlert).values({ organizationId: ctx.organizationId, kind: QUOTE_REQUEST, key: request.id, message }).onConflictDoNothing()
  // A contact-form post already emails Ryan its own message, so the office gets one email for it, not two.
  if (request.source === "contact-form") return
  await queueStaffMessage(ctx.db, ctx.organizationId, "admin-alert", `new-request:${request.id}`, {
    origin: readAppUrl(),
    title: message.replace(/\.$/, ""),
    detail: message,
    // the email opens the request's own page
    path: `/admin/requests/${encodeURIComponent(request.id)}`,
  })
}
