/**
 * The Service area entry's reducer (see settings-model.ts for the shape): the ZIP codes Trailhead serves, each town's in one box. An edit replaces that town's ZIP codes and is logged
 * as "Erie zip code"; a box the API would refuse (anything but five-digit ZIP codes, a ZIP another town holds, no ZIP left at all) is refused here and the box snaps back.
 */
import type { Town } from "@/lib/admin/types"
import { serviceAreaOf, withTownZips, zipFieldWords, zipListWords, zipsOfTown } from "@/lib/settings/service-area"
import { record, type Actor, type SettingsState } from "./settings-model"

export function setTownZips(state: SettingsState, town: Town, raw: string, actor: Actor): SettingsState {
  const was = serviceAreaOf(state.settings.serviceArea)
  const next = withTownZips(was, town, raw)
  if (!next) return state
  const now = serviceAreaOf(next)
  return record(state, actor, zipFieldWords(town), zipListWords(zipsOfTown(was, town)), zipListWords(zipsOfTown(now, town)), { ...state.settings, serviceArea: { zips: { ...now.zips } } })
}
