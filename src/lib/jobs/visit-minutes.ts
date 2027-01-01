import "server-only"
import { sql } from "drizzle-orm"
import type { Database } from "@/db/types"

/**
 * A visit's length is a stored fact: every reader of a booked day (the offer rule, the race guard, the calendar, the day's fill) takes `visit.duration_minutes`
 * and only guesses by kind when it is empty. A Season Pass visit is made before its line, so this gives each visit of the job that has no length yet the minutes
 * of the service its own line was sold as (a 12 zone turn-on is 90 minutes, not the kind's 60). A length somebody set is never changed.
 */
export async function stampVisitMinutes(db: Database, organizationId: string, jobId: string): Promise<void> {
  await db.execute(sql`
    update visit v set duration_minutes = found.minutes
    from (
      select l.visit_id, max(sv.slot_minutes) as minutes
      from line_item l join service sv on sv.id = l.service_id
      where l.job_id = ${jobId} and l.organization_id = ${organizationId} and l.visit_id is not null and l.cancelled_at is null
      group by l.visit_id
    ) found
    where v.id = found.visit_id and v.organization_id = ${organizationId} and v.duration_minutes is null
  `)
}
