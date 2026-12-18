import { describe, expect, it } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { settingsProblems } from "../(shell)/settings-save"
import { changeWords } from "./settings-tabs/change-words"
import { changeOnlineWords } from "./settings-tabs/Services"
import { setClosedDays } from "./settings-change-online"
import type { Actor, SettingsState } from "./settings-model"

const actor: Actor = { who: "Hannah", at: "2026-12-18T12:00:00Z" }
const state = (): SettingsState => ({ settings: { ...(snapshot as AdminData).settings }, changes: [], keys: [], services: [] })

describe("setClosedDays", () => {
  it("reads one closed day when nothing is saved, changes it and logs it in words", () => {
    expect(state().settings.changeOnline).toBeUndefined()
    const next = setClosedDays(state(), 2, actor)
    expect(next.settings.changeOnline).toEqual({ closedDays: 2 })
    expect(next.changes).toMatchObject([{ field: "Closed days before the visit", from: "1 day", to: "2 days", who: "Hannah" }])
    expect(setClosedDays(next, "1", actor).changes.at(-1)).toMatchObject({ from: "2 days", to: "1 day" })
  })
  it("refuses a number that is not whole, below 1 or above 14, and one that did not change", () => {
    const s = state()
    for (const n of [0, 15, 1.5, "", null, "two"]) expect(setClosedDays(s, n, actor)).toBe(s)
    expect(setClosedDays(s, 1, actor)).toBe(s)
    expect(setClosedDays(s, "14", actor).settings.changeOnline).toEqual({ closedDays: 14 })
  })
  it("words the API's logged key the way the reducer words it", () => {
    expect(changeWords({ id: "1", at: "", who: "", field: "changeOnline.closedDays", from: "1 day", to: "2 days" })).toMatchObject({ field: "Closed days before the visit", from: "1 day", to: "2 days" })
  })
  it("Save refuses a number the API would refuse, said the same way", () => {
    const settings = (snapshot as AdminData).settings
    expect(settingsProblems({ ...settings, changeOnline: { closedDays: 2 } })).not.toContain("Closed days before the visit is a whole number from 1 to 14.")
    expect(settingsProblems({ ...settings, changeOnline: { closedDays: 20 } })).toContain("Closed days before the visit is a whole number from 1 to 14.")
  })
  it("the row's line says the last minute in the visit panel's words", () => {
    expect(changeOnlineWords(1)).toBe("Customer can change online until 11:59 pm, 2 days before the visit")
    expect(changeOnlineWords(2)).toBe("Customer can change online until 11:59 pm, 3 days before the visit")
  })
})
