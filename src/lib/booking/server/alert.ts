import "server-only"
import * as s from "@/db/schema"
import type { Ctx } from "@/api/core/context"
import { readAppUrl } from "@/lib/env"
import { queueStaffMessage } from "@/lib/messaging/queue"
import { formatPhone } from "@/lib/format/contact"
import { clock12 } from "@/lib/booking/day-time"
import { CUSTOMER_CHANGED } from "@/lib/portal/alerts"
import { shortDay } from "@/lib/portal/words"

export interface BookedAlert {
  visitId: string
  jobId: string
  firstName: string
  lastName: string | null
  service: string
  town: string
  day: string
  start: string
  emailDiffers: boolean
  /** An anonymous booking whose email is on file at an address that is not. */
  matchedByEmail?: boolean
  /** What the person who booked typed. Said only when their email differs from the one on file: the names above are then the customer on file, and this is the only place the office can read who booked. */
  given?: { firstName: string; lastName: string; email: string; phone: string }
}

/** The Home line for a booking made on the website: "Andrea Reyes booked Spring turn-on, Tue, May 5, 9:30 am, Erie." */
export function bookedMessage(b: Pick<BookedAlert, "firstName" | "lastName" | "service" | "town" | "day" | "start" | "emailDiffers" | "matchedByEmail" | "given">): string {
  const name = [b.firstName, b.lastName].filter(Boolean).join(" ")
  const given = b.emailDiffers && b.given ? ` ${[[b.given.firstName, b.given.lastName].filter(Boolean).join(" "), b.given.email, formatPhone(b.given.phone)].filter(Boolean).join(", ")}.` : ""
  return `${name} booked ${b.service}, ${shortDay(b.day)}, ${clock12(b.start)}, ${b.town}.${b.emailDiffers ? ` Email differs from the one on file.${given}` : ""}${b.matchedByEmail ? " Email matches a customer on file; the address is new." : ""}`
}

/**
 * Tells the office a booking came in from the website: one Home row (`admin_alert`, kind `customer-changed`, whose key names the visit so the row opens it) and one email to the owner and
 * admins through the staff message path, the way a new Season Pass does. Once per visit.
 */
export async function alertBooked(ctx: Ctx, b: BookedAlert): Promise<void> {
  const message = bookedMessage(b)
  const key = `${b.visitId}:booked:${ctx.now.toISOString()}`
  await ctx.db.insert(s.adminAlert).values({ organizationId: ctx.organizationId, kind: CUSTOMER_CHANGED, key, jobId: b.jobId, message }).onConflictDoNothing()
  await queueStaffMessage(ctx.db, ctx.organizationId, "admin-alert", `new-booking:${b.visitId}`, {
    origin: readAppUrl(),
    title: `${[b.firstName, b.lastName].filter(Boolean).join(" ")} booked ${b.service}`,
    detail: message,
    path: `/admin/schedule?visit=${encodeURIComponent(b.visitId)}`,
  })
}

