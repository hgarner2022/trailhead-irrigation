import "server-only"
import type { Database } from "@/db/types"
import { DEFAULT_CUTOFF_DAYS, cutoffDaysOf } from "@/lib/portal/change-day"
import { readSettingsRow } from "./settings-row"

/**
 * How many whole days before a visit the customer may no longer change it online (`settings.changeOnline.closedDays`, Settings › Services, "Changes online"), the one read every
 * server reader of the cut-off takes it from (`withinCutoff`, `changeFor`, `cutoffWords`, `lastChangeDay`, `placementProblems`). An organization that never saved it, or a row that
 * cannot be found, reads the default (1: the day before the visit is closed).
 */
export async function loadCutoffDays(db: Database, organizationId: string): Promise<number> {
  const settings = await readSettingsRow(db, organizationId)
  return settings ? cutoffDaysOf(settings) : DEFAULT_CUTOFF_DAYS
}
