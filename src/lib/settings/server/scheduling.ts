import "server-only"
import type { Database } from "@/db/types"
import { bookingNoticeOf, closedDatesOf, jobberCalendarOf, startEveryOf } from "../scheduling"
import { readSettingsRow } from "./settings-row"

/** The company's closed days, the notice a customer's booking needs, how often a Jobber calendar is read again and each kind's start-time step, as saved over the seed; `settings` is the whole row, for a caller that reads more of it. */
export async function loadSchedulingRules(db: Database, organizationId: string) {
  const settings = await readSettingsRow(db, organizationId)
  return { settings, closed: closedDatesOf(settings), notice: bookingNoticeOf(settings), jobber: jobberCalendarOf(settings), startEvery: startEveryOf(settings) }
}
