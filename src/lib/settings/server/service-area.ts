import "server-only"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { DEFAULT_SERVICE_AREA_DETAILS, serviceAreaOf, type ServiceArea } from "../service-area"
import { reviewCountOf, DEFAULT_REVIEW_COUNT } from "../reviews"

async function settingsRow(db: Database | undefined, organizationId: string | undefined) {
  const database = db ?? (await import("@/db")).db()
  const query = database.select({ settings: s.organization.settings }).from(s.organization)
  const [org] = organizationId ? await query.where(eq(s.organization.id, organizationId)) : await query.limit(1)
  return org?.settings
}

/**
 * The service area as the organization saved it (Settings, Service area; `settings.serviceArea`), the one read every server reader takes it from: the booking and checkout handlers'
 * ZIP checks, `public.checkAddress`, the booking actions and the customer layouts that hand it to the screens. With no organization id it reads the first organization (one business
 * today), and with no database or no row it reads the seed, so a check and a page always answer.
 */
export async function loadServiceArea(db?: Database, organizationId?: string): Promise<ServiceArea> {
  try {
    return serviceAreaOf((await settingsRow(db, organizationId))?.serviceArea)
  } catch (error) {
    console.warn("loadServiceArea: the settings could not be read, using the defaults", error)
    return DEFAULT_SERVICE_AREA_DETAILS
  }
}

/** The Google review count as the organization saved it (`settings.reviewCount`), else the seed; with no database it reads the seed. For the marketing build's review schema. */
export async function loadReviewCount(db?: Database, organizationId?: string): Promise<number> {
  try {
    return reviewCountOf(await settingsRow(db, organizationId))
  } catch (error) {
    console.warn("loadReviewCount: the settings could not be read, using the default", error)
    return DEFAULT_REVIEW_COUNT
  }
}
