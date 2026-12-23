import { describe, expect, it } from "vitest"
import { DEFAULT_SEASON_PASS } from "@/lib/settings/defaults"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { changeWords } from "./settings-tabs/change-words"
import { setSeasonPass } from "./settings-season"
import type { Actor, SettingsState } from "./settings-model"

const actor: Actor = { who: "Hannah", at: "2026-12-01T12:00:00Z" }
const state = (): SettingsState => ({ settings: { ...(snapshot as AdminData).settings }, changes: [], keys: [], services: [] })

describe("setSeasonPass", () => {
  it("reads the defaults when nothing is saved, changes the days and logs it in words", () => {
    expect(state().settings.seasonPass).toBeUndefined()
    const next = setSeasonPass(state(), "exactWithinDays", 21, actor)
    expect(next.settings.seasonPass).toMatchObject({ ...DEFAULT_SEASON_PASS, exactWithinDays: 21 })
    expect(next.changes).toMatchObject([{ field: "Season Pass picks a day when a visit is within", from: "14 days", to: "21 days", who: "Hannah" }])
  })
  it("refuses days that are not whole, below 1 or above 60, and a value that did not change", () => {
    const s = state()
    for (const n of [0, 61, 1.5, ""]) expect(setSeasonPass(s, "exactWithinDays", n, actor)).toBe(s)
    expect(setSeasonPass(s, "exactWithinDays", 14, actor)).toBe(s)
    expect(setSeasonPass(s, "exactWithinDays", "60", actor).settings.seasonPass!.exactWithinDays).toBe(60)
  })
  it("moves the recommended span and refuses an end that is not after the start, or no day", () => {
    const next = setSeasonPass(state(), "recommendedTo", "05-20", actor)
    expect(next.changes[0]).toMatchObject({ field: "Turn-on recommended to", from: "May 15", to: "May 20" })
    const s = state()
    expect(setSeasonPass(s, "recommendedFrom", "05-15", actor)).toBe(s)
    expect(setSeasonPass(s, "recommendedTo", "04-30", actor)).toBe(s)
    expect(setSeasonPass(s, "recommendedTo", null, actor)).toBe(s)
    expect(setSeasonPass(s, "recommendedTo", "06-31", actor)).toBe(s)
  })
  it("words the API's logged key the way the reducer words it", () => {
    expect(changeWords({ id: "1", at: "", who: "", field: "seasonPass.exactWithinDays", from: "14 days", to: "21 days" }).field).toBe("Season Pass picks a day when a visit is within")
  })
})
