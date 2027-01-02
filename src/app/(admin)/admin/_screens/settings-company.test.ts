import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, ServiceItem } from "@/lib/admin/types"
import { companyOf } from "@/lib/settings/company"
import { setCompany } from "./settings-company"
import { SAMPLE_KEYS, type SettingsState } from "./settings-model"
import { changeWords } from "./settings-tabs/change-words"
import { settingsProblems } from "../(shell)/settings-save"

const state: SettingsState = { settings: (snapshot as AdminData).settings, changes: [], keys: SAMPLE_KEYS, services: SERVICE_LIST.map((s) => ({ ...s })) as ServiceItem[] }
const actor = { who: "Hannah", at: "2026-12-18T19:00:00Z" }

describe("Company settings", () => {
  it("reads the seed when nothing is saved", () => {
    expect(companyOf(state.settings.company)).toMatchObject({ name: "Trailhead Lawn & Irrigation", phoneDisplay: "(970) 692-7270", email: "ryan@trailheadirrigation.com", addressLine: "137 Morgan Circle North, Erie, CO 80516" })
  })
  it("stores a phone as +1 and ten digits and logs it in Jobber's label, printed", () => {
    const next = setCompany(state, "phone", "303-555-0199", actor)
    expect(next.settings.company?.phone).toBe("+13035550199")
    expect(next.changes[0]).toMatchObject({ field: "Phone number", from: "(970) 692-7270", to: "(303) 555-0199" })
    expect(companyOf(next.settings.company).phoneDisplay).toBe("(303) 555-0199")
  })
  it("stores the website whole with https, logs it as Jobber's Website URL, and refuses what is not a web address", () => {
    expect(companyOf(state.settings.company).website).toBe("https://www.trailheadirrigation.com")
    const next = setCompany(state, "website", " Example.com/ ", actor)
    expect(next.settings.company?.website).toBe("https://example.com")
    expect(next.changes[0]).toMatchObject({ field: "Website URL", from: "www.trailheadirrigation.com", to: "example.com" })
    expect(setCompany(state, "website", "http://shop.example.com/sprinklers/", actor).settings.company?.website).toBe("http://shop.example.com/sprinklers")
    expect(setCompany(state, "website", "www.trailheadirrigation.com", actor)).toBe(state)
    for (const bad of ["", "trailhead", "two words.com", "ftp://example.com", "https://me:secret@example.com", "mailto:ryan@example.com"]) expect(setCompany(state, "website", bad, actor)).toBe(state)
  })
  it("cleans the email and the state, and changes nothing for the same value", () => {
    expect(setCompany(state, "email", " Office@Example.com ", actor).settings.company?.email).toBe("office@example.com")
    expect(setCompany(state, "state", "co", actor)).toBe(state)
    expect(setCompany(state, "city", "Erie", actor)).toBe(state)
  })
  it("refuses a value the API would refuse, so the field snaps back", () => {
    for (const [field, value] of [["phone", "555-0199"], ["email", "office@"], ["name", "  "], ["zip", "8051"], ["state", "Colorado"]] as const) expect(setCompany(state, field, value, actor)).toBe(state)
  })
  it("words the API's log fields and checks a saved company before Save", () => {
    expect(changeWords({ id: "c1", who: "api", at: actor.at, field: "company.zip", from: "80516", to: "80026" }).field).toBe("Zip code")
    const bad = { ...state.settings, company: { ...companyOf(), email: "office@" } }
    expect(settingsProblems(bad).some((p) => p.startsWith("Email address:"))).toBe(true)
    expect(settingsProblems(state.settings).some((p) => p.startsWith("Email address:"))).toBe(false)
  })
})
