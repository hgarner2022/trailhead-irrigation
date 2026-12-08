import "server-only"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import { loadCatalogue, type LoadDeps } from "@/lib/catalogue/load"
import { seasonTiming, type SeasonTiming } from "../season-windows"

/**
 * The season dates and timing numbers an organization has saved, the real build's input to every Season Pass rule (`seasonTiming`): the service rows' bookable dates (Settings › Services), the
 * older `settings.windows` and `settings.seasonPass`. With no database or no row it reads the seed, so a page always renders.
 */
export async function loadSeasonTiming(organizationId?: string, deps: LoadDeps = {}): Promise<SeasonTiming> {
  const services = await loadCatalogue(organizationId, deps)
  try {
    const db = deps.database ? deps.database() : (await import("@/db")).db()
    const [org] = organizationId ? await db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, organizationId)) : await db.select({ settings: s.organization.settings }).from(s.organization).limit(1)
    return seasonTiming({ services, windows: org?.settings.windows, seasonPass: org?.settings.seasonPass })
  } catch (error) {
    console.warn("loadSeasonTiming: the settings could not be read, using the service dates and the defaults", error)
    return seasonTiming({ services })
  }
}
