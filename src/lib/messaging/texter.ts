import "server-only"
import { and, eq, sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { customerFacingFirstName } from "@/lib/portal/words"

// The first name a text opens with ("Hey, this is Ryan with ..."), as a customer reads it: none for a label such as "Second truck" or a person who has left.

const firstName = async (db: Database, organizationId: string, who: ReturnType<typeof eq>) => {
  const [p] = await db.select({ name: s.person.name }).from(s.person).where(and(eq(s.person.organizationId, organizationId), eq(s.person.active, true), who)).limit(1)
  return customerFacingFirstName(p?.name)
}

/** The person who typed a text, from the email it is recorded under (`message_log.sent_by`); null for the system, an API key or an email nobody in Settings › People has. */
export const typedBy = async (db: Database, organizationId: string, sentBy: string | null | undefined): Promise<string | null> =>
  sentBy?.includes("@") ? firstName(db, organizationId, sql`lower(${s.person.email}) = ${sentBy.toLowerCase()}`) : null

/** The person on a visit, from `visit.person_id` (read before a cancel clears it). */
export const personOn = async (db: Database, organizationId: string, personId: string | null | undefined): Promise<string | null> =>
  personId ? firstName(db, organizationId, eq(s.person.id, personId)) : null

/** `typedBy` for the admin's layout: a failed read names nobody rather than stopping the page (the server still opens the text itself). */
export async function loadTexter(organizationId: string, email: string): Promise<string | null> {
  try {
    return await typedBy((await import("@/db")).db(), organizationId, email)
  } catch {
    return null
  }
}
