import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, ServiceItem } from "@/lib/admin/types"
import { serviceAreaOf, zipsOfTown } from "@/lib/settings/service-area"
import { setTownZips } from "./settings-service-area"
import { SAMPLE_KEYS, type SettingsState } from "./settings-model"
import { changeWords } from "./settings-tabs/change-words"
import { settingsProblems } from "../(shell)/settings-save"

const state: SettingsState = { settings: (snapshot as AdminData).settings, changes: [], keys: SAMPLE_KEYS, services: SERVICE_LIST.map((s) => ({ ...s })) as ServiceItem[] }
const actor = { who: "Hannah", at: "2026-12-18T19:00:00Z" }

describe("Service area", () => {
  it("adds a ZIP code to a town and logs it as the town's zip code", () => {
    const next = setTownZips(state, "Erie", "80516, 80514", actor)
    expect(zipsOfTown(serviceAreaOf(next.settings.serviceArea), "Erie")).toEqual(["80514", "80516"])
    expect(next.changes[0]).toMatchObject({ field: "Erie zip code", from: "80516", to: "80514, 80516" })
  })
  it("changes nothing for the same list, and refuses what the API would refuse, so the box snaps back", () => {
    expect(setTownZips(state, "Longmont", "80504 80501 80503", actor)).toBe(state)
    expect(setTownZips(state, "Erie", "8051", actor)).toBe(state)
    expect(setTownZips(state, "Erie", "80516, 80501", actor)).toBe(state)
  })
  it("words the API's log fields and checks a saved area before Save", () => {
    expect(changeWords({ id: "c1", who: "api", at: actor.at, field: "serviceArea.Erie", from: "80516", to: "80514, 80516" }).field).toBe("Erie zip code")
    expect(settingsProblems({ ...state.settings, serviceArea: { zips: {} } })).toContain("That value is not valid")
    expect(settingsProblems({ ...state.settings, serviceArea: serviceAreaOf() }).includes("That value is not valid")).toBe(false)
  })
})
