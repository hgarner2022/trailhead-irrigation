/**
 * The "Changes online" reducer (Settings › Services): how many whole days before a visit's day the customer may no longer change or cancel it online (`settings.changeOnline.closedDays`,
 * read by every reader of the cut-off through `cutoffDaysOf` / `loadCutoffDays`). 1, the default, closes the day before. The edit is logged in words; a number the API would refuse is refused
 * here and the field snaps back.
 */
import { CHANGE_ONLINE_WORDS, DEFAULT_CHANGE_ONLINE, closedDaysWords, cutoffDaysOf, cutoffDaysProblem } from "@/lib/portal/change-day"
import { record, type Actor, type SettingsState } from "./settings-model"

export function setClosedDays(state: SettingsState, raw: string | number | null, actor: Actor): SettingsState {
  const was = cutoffDaysOf({ changeOnline: state.settings.changeOnline ?? DEFAULT_CHANGE_ONLINE })
  const n = typeof raw === "string" ? (raw.trim() === "" ? NaN : Number(raw)) : raw
  if (typeof n !== "number" || cutoffDaysProblem(n) || n === was) return state
  return record(state, actor, CHANGE_ONLINE_WORDS.closedDays, closedDaysWords(was), closedDaysWords(n), { ...state.settings, changeOnline: { closedDays: n } })
}
