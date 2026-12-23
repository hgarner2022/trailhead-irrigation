import "server-only"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { readAppUrl } from "@/lib/env"
import { mountainDayOf } from "@/lib/portal/change-day"
import { dayBeforeKey } from "@/lib/portal/window-told"
import { addDays } from "@/lib/admin/calendar"
import { baseData, loadVisitFacts } from "./data"
import { queueMessage } from "./queue"

/** The UTC hour `/api/cron/customer-hour` starts in (vercel.json; `told.test.ts` holds the two together). */
export const CUSTOMER_HOUR_UTC = 15

/**
 * The day-before message of a visit the customer was just told is tomorrow (their own booking or pick, or an office action that tells them), when today's customer-hour run has already started (it reads tomorrow's visits once a day, so it would never see this one).
 * The key is the run's own (`dayBeforeKey`), so the two can never both send it: a run that starts late in its hour finds the row. Any other day, or before the hour, does nothing: the run has it.
 */
export async function dayBeforeIfRunPassed(db: Database, visitId: string, now: Date): Promise<boolean> {
  const today = mountainDayOf(now)
  if (now < new Date(`${today}T${CUSTOMER_HOUR_UTC}:00:00Z`)) return false
  const [row] = await db.select({ visit: s.visit, customer: s.customer }).from(s.visit).innerJoin(s.customer, eq(s.customer.id, s.visit.customerId)).where(eq(s.visit.id, visitId))
  if (!row || row.visit.status !== "scheduled" || row.visit.scheduledOn !== addDays(today, 1)) return false
  const origin = readAppUrl()
  const facts = await loadVisitFacts(db, visitId, origin, undefined, { told: true })
  if (!facts) return false
  return queueMessage(db, { organizationId: row.visit.organizationId, customerId: row.customer.id, visitId, kind: "day-before", key: dayBeforeKey(visitId, row.visit.scheduledOn), data: { ...baseData(origin, row.customer), visit: facts } })
}
