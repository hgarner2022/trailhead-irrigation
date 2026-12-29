import "server-only"
import { cache } from "react"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"

type Settings = (typeof s.organization.$inferSelect)["settings"]

/**
 * An organization's saved settings (`organization.settings`), or undefined when there is no such row: the ONE read every settings loader here takes its part from
 * (the company, the season dates, the booking limits, the cut-off, the service area, the scheduling rules). With no organization id it reads the first organization
 * (one business today), as those loaders always did.
 *
 * Read once per server render for each database and organization (React `cache()`): a page that asks for six parts of the settings makes one round trip. The
 * database handed in is part of the key and is the one read, so a test's or a handler's own database is never bypassed; outside a render (a server action, a
 * route handler, a cron, a test) nothing is remembered and every call reads again, so a save is always read back fresh.
 */
export const readSettingsRow = cache(async (db: Database, organizationId: string | null): Promise<Settings | undefined> => {
  const query = db.select({ settings: s.organization.settings }).from(s.organization)
  const [org] = organizationId ? await query.where(eq(s.organization.id, organizationId)) : await query.limit(1)
  return org?.settings
})
