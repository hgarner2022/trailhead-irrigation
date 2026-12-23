import "server-only"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { bookingNoticeOf, closedDatesOf, jobberCalendarOf } from "../scheduling"

/** The company's closed days, the notice a customer's booking needs and how often a Jobber calendar is read again, as saved over the seed; `settings` is the whole row, for a caller that reads more of it. */
export async function loadSchedulingRules(db: Database, organizationId: string) {
  const [org] = await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, organizationId))
  return { settings: org?.settings, closed: closedDatesOf(org?.settings), notice: bookingNoticeOf(org?.settings), jobber: jobberCalendarOf(org?.settings) }
}
