import "server-only"
import { loadCatalogue, type LoadDeps } from "@/lib/catalogue/load"
import { seasonTiming, type SeasonTiming } from "../season-windows"
import { readSettingsRow } from "./settings-row"

/**
 * The season dates and timing numbers an organization has saved, the real build's input to every Season Pass rule (`seasonTiming`): the service rows' bookable dates (Settings › Services), the
 * older `settings.windows` and `settings.seasonPass`. With no database or no row it reads the seed, so a page always renders.
 */
export async function loadSeasonTiming(organizationId?: string, deps: LoadDeps = {}): Promise<SeasonTiming> {
  const services = await loadCatalogue(organizationId, deps)
  try {
    const db = deps.database ? deps.database() : (await import("@/db")).db()
    const settings = await readSettingsRow(db, organizationId ?? null)
    return seasonTiming({ services, windows: settings?.windows, seasonPass: settings?.seasonPass })
  } catch (error) {
    console.warn("loadSeasonTiming: the settings could not be read, using the service dates and the defaults", error)
    return seasonTiming({ services })
  }
}
