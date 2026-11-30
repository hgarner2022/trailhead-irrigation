import "server-only"
import { asc, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { catalogueOf, DEFAULT_CATALOGUE } from "./rows"
import type { ServiceDef } from "@/lib/services"
import { passVisitsFrom, type SeasonPassVisit } from "@/lib/season-pass"

export interface LoadDeps {
  database?: () => Database
}

async function database(deps: LoadDeps): Promise<Database> {
  return deps.database ? deps.database() : (await import("@/db")).db()
}

/** Trailhead's organization: the oldest, and today the only one (as `ctxForCheckout` reads it). */
async function firstOrganization(db: Database): Promise<string | null> {
  const [org] = await db.select({ id: s.organization.id }).from(s.organization).orderBy(asc(s.organization.createdAt)).limit(1)
  return org?.id ?? null
}

/**
 * The service catalogue as Settings > Services holds it: the organization's active `service` rows as `ServiceDef`s, read once per render (a
 * marketing page revalidates daily). With no organization given it reads Trailhead's. When the database cannot be read (a build with no
 * DATABASE_URL, an outage) or holds no rows, it answers the defaults, so a page always renders with the prices it had before.
 */
export async function loadCatalogue(organizationId?: string, deps: LoadDeps = {}): Promise<ServiceDef[]> {
  try {
    const db = await database(deps)
    const org = organizationId ?? (await firstOrganization(db))
    if (!org) return [...DEFAULT_CATALOGUE]
    const rows = await db.select().from(s.service).where(eq(s.service.organizationId, org)).orderBy(asc(s.service.key))
    return catalogueOf(rows)
  } catch (error) {
    console.warn("loadCatalogue: the service rows could not be read, using the defaults", error)
    return [...DEFAULT_CATALOGUE]
  }
}

/** The Season Pass's three visits priced from the same rows (`passVisitsFrom`): what the checkout shows and what every pass sale writes as its lines. */
export async function loadPassVisits(organizationId?: string, deps: LoadDeps = {}): Promise<readonly SeasonPassVisit[]> {
  return passVisitsFrom(await loadCatalogue(organizationId, deps))
}
