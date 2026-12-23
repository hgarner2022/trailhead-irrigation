/**
 * The Season Pass timing reducer (Settings › Services, "Season Pass timing"): how many days before a visit's window opens a customer picks an exact day, and the turn-on's "Our recommended"
 * span of days. The season windows themselves are each service's bookable dates, edited on its row. Each edit is logged in words; a value the API would refuse is refused here and the field snaps back.
 */
import type { SeasonPassSettings } from "@/lib/admin/types"
import { DEFAULT_SEASON_PASS } from "@/lib/settings/defaults"
import { SEASON_PASS_WORDS, seasonPassOf, seasonPassProblem, type ShownSeasonPassField } from "@/lib/settings/season-windows"
import { monthDayWords } from "@/lib/services-window"
import { record, type Actor, type SettingsState } from "./settings-model"

export type SeasonPassField = ShownSeasonPassField
const show = (field: SeasonPassField, v: number | string) => (field === "exactWithinDays" ? `${v} days` : monthDayWords(String(v)))

export function setSeasonPass(state: SettingsState, field: SeasonPassField, raw: string | number | null, actor: Actor): SettingsState {
  const was = seasonPassOf(state.settings.seasonPass ?? DEFAULT_SEASON_PASS)
  let value: number | string
  if (field === "exactWithinDays") {
    const n = typeof raw === "string" ? (raw.trim() === "" ? NaN : Number(raw)) : raw
    if (typeof n !== "number") return state
    value = n
  } else {
    if (typeof raw !== "string" || raw.trim() === "") return state
    value = raw.trim()
  }
  const next = { ...was, [field]: value }
  if (seasonPassProblem(next)) return state
  if (was[field] === value) return state
  return record(state, actor, SEASON_PASS_WORDS[field], show(field, was[field]), show(field, value), { ...state.settings, seasonPass: next })
}
