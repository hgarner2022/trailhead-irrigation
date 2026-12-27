import { describe, expect, it } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, ServiceItem } from "@/lib/admin/types"
import { SERVICE_LIST } from "@/lib/services"
import { newServiceKey } from "../(shell)/settings-save"
import type { Actor, SettingsState } from "./settings-model"
import { addService, dropNewService, isNew, listOrder, offeredChoices, offeredOf, setOffered, summaryLine } from "./settings-offered"
import { groupServices } from "./settings-services"
import { pendingLines } from "./settings-tabs/change-words"

const actor: Actor = { who: "Hannah", at: "2026-12-26T12:00:00Z" }
const state = (): SettingsState => ({ settings: { ...(snapshot as AdminData).settings }, changes: [], keys: [], services: SERVICE_LIST.map((s) => ({ ...s })) as ServiceItem[] })
const groupOf = (s: SettingsState, key: string) => groupServices(s.services).find((g) => g.rows.some((r) => r.key === key))!
const flags = (s: SettingsState, key: string) => {
  const { active, bookable, quoteOnly } = s.services.find((r) => r.key === key)!
  return { active: active ?? true, bookable: bookable ?? true, quoteOnly }
}

describe("where a service is offered", () => {
  it("reads the three flags as one choice, every combination", () => {
    expect(offeredOf({ active: true, bookable: true, quoteOnly: false })).toBe("book")
    expect(offeredOf({ active: true, bookable: false, quoteOnly: true })).toBe("quote")
    expect(offeredOf({ active: true, bookable: false, quoteOnly: false })).toBe("office")
    // an old row with both on reads as the booking form reads it: a quote
    expect(offeredOf({ active: true, bookable: true, quoteOnly: true })).toBe("quote")
    for (const bookable of [true, false]) for (const quoteOnly of [true, false]) expect(offeredOf({ active: false, bookable, quoteOnly })).toBe("none")
  })
  it("writes each choice as the old Online select and Active box did, to every band", () => {
    let s = setOffered(state(), groupOf(state(), "turn-on-8"), "office", actor)
    for (const key of ["turn-on-8", "turn-on-12", "turn-on-16"]) expect(flags(s, key)).toEqual({ active: true, bookable: false, quoteOnly: false })
    s = setOffered(s, groupOf(s, "turn-on-8"), "quote", actor)
    expect(flags(s, "turn-on-12")).toEqual({ active: true, bookable: false, quoteOnly: true })
    s = setOffered(s, groupOf(s, "turn-on-8"), "none", actor)
    expect(flags(s, "turn-on-16").active).toBe(false)
    s = setOffered(s, groupOf(s, "turn-on-8"), "book", actor)
    expect(flags(s, "turn-on-8")).toEqual({ active: true, bookable: true, quoteOnly: false })
    expect(offeredOf(s.services.find((r) => r.key === "turn-on-8")!)).toBe("book")
  })
  it("the closed line is the price in words, the length and the dates", () => {
    expect(summaryLine(groupOf(state(), "turn-on-8"))).toMatch(/^\$145 up to 8 zones, then \$10 a zone · 1 hr to 2 hr/)
    expect(summaryLine(groupOf(state(), "repair"))).toMatch(/^\$145 an hour/)
    expect(summaryLine(groupOf(state(), "install"))).toMatch(/^Quoted/)
  })
})

describe("the list's order", () => {
  it("leads with repair, turn-on, blowout and inspection, then the rest by name, a service being added last", () => {
    const groups = listOrder(groupServices(addService(state(), actor).services))
    const names = groups.map((g) => g.name)
    expect(names.slice(0, 4).map((n) => n.split(/[ ,]/)[0])).toEqual(["Sprinkler", "Spring", "Fall", "Mid-season"])
    const rest = names.slice(4, -1)
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b)))
    expect(groups.at(-1)!.rows.every(isNew)).toBe(true)
  })
})

describe("adding a service", () => {
  it("adds an office-only service of kind other with no id, which only the office or nobody may be offered", () => {
    const s = addService(state(), actor)
    const made = s.services.at(-1)!
    expect(made).toMatchObject({ name: "New service", kind: "other", active: true, bookable: false, quoteOnly: false, slotMinutes: 60 })
    expect(isNew(made)).toBe(true)
    expect(made.id).toBeUndefined()
    expect(offeredChoices(groupOf(s, made.key), s.services)).toEqual(["office", "none"])
    expect(offeredChoices(groupOf(s, "repair"), s.services)).toEqual(["book", "quote", "office", "none"])
    expect(addService(s, actor).services.at(-1)!.key).not.toBe(made.key)
  })
  it("dropping it again leaves nothing to save, and a saved service is never dropped here", () => {
    const before = state()
    const s = addService(before, actor)
    const back = dropNewService(s, groupOf(s, s.services.at(-1)!.key), actor)
    expect(back.services).toHaveLength(before.services.length)
    expect(pendingLines(back.changes)).toEqual([])
    const saved = { ...before, services: before.services.map((r) => ({ ...r, id: `svc_${r.key}` })) }
    expect(dropNewService(saved, groupOf(saved, "repair"), actor)).toBe(saved)
  })
  it("makes a key from the name that is free and never ends in a number (New job folds those into one service)", () => {
    expect(newServiceKey("Drip check", new Set())).toBe("drip-check")
    expect(newServiceKey("Drip check", new Set(["drip-check"]))).toBe("drip-check-aa")
    expect(newServiceKey("Zone 2", new Set())).toBe("zone-2-x")
    expect(newServiceKey("!!", new Set())).toBe("service")
    expect(newServiceKey("Árbol & Co. Tree Care, the long name that goes on", new Set())).toMatch(/^[a-z0-9-]{2,40}$/)
  })
})
