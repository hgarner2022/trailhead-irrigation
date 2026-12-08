import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import { checklistFor } from "@/lib/checklists"
import { addItem, checklistOf, moveItem, removeItem, renameItem, setChecklist } from "./settings-checklist"
import { SAMPLE_KEYS, type SettingsState } from "./settings-model"
import { groupServices } from "./settings-services"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, ServiceItem } from "@/lib/admin/types"

const state: SettingsState = { settings: (snapshot as AdminData).settings, changes: [], keys: SAMPLE_KEYS, services: SERVICE_LIST.map((s) => ({ ...s })) as ServiceItem[] }
const actor = { who: "Hannah", at: "2026-12-01T19:00:00Z" }
const group = (name: string) => groupServices(state.services).find((g) => g.name === name)!

describe("the default templates", () => {
  it("every zone band of a service shares one list and a service with no template has none", () => {
    const turnOn = SERVICE_LIST.filter((s) => s.kind === "turn-on").map((s) => s.checklist)
    expect(turnOn).toHaveLength(3)
    expect(new Set(turnOn.map((c) => c!.join("|"))).size).toBe(1)
    expect(turnOn[0]).toHaveLength(5)
    expect(SERVICE_LIST.find((s) => s.key === "repair-large")!.checklist).toEqual([])
    expect(SERVICE_LIST.find((s) => s.key === "consult")!.checklist).toEqual([])
    expect(checklistFor({ key: "repair", kind: "repair" })).not.toEqual(checklistFor({ key: "repair-large", kind: "repair" }))
  })

  it("no template mentions a price", () => {
    for (const s of SERVICE_LIST) for (const label of s.checklist ?? []) expect(label).not.toMatch(/\$|\d{2,}/)
  })
})

describe("list moves", () => {
  it("add, rename, move and remove return new lists", () => {
    const a = ["one", "two", "three"]
    expect(addItem(a, "four")).toEqual(["one", "two", "three", "four"])
    expect(renameItem(a, 1, "2")).toEqual(["one", "2", "three"])
    expect(moveItem(a, 2, -1)).toEqual(["one", "three", "two"])
    expect(moveItem(a, 0, -1)).toEqual(a)
    expect(removeItem(a, 0)).toEqual(["two", "three"])
    expect(a).toEqual(["one", "two", "three"])
  })
})

describe("setChecklist", () => {
  it("writes every band row and logs once in the service's name", () => {
    const g = group("Spring turn-on & system check")
    const next = setChecklist(state, g, [...checklistOf(g), "  Check the rain sensor "], actor)
    expect(next.services.filter((s) => s.kind === "turn-on").every((s) => s.checklist!.at(-1) === "Check the rain sensor")).toBe(true)
    expect(next.changes).toHaveLength(1)
    expect(next.changes[0]).toMatchObject({ field: "Spring turn-on & system check checklist", who: "Hannah" })
    expect(next.changes[0]).toMatchObject({ from: "5 items", to: "6 items" })
  })

  it("logs a rename and a reorder, and nothing for an unchanged list", () => {
    const g = group("Sprinkler repair visit")
    const items = [...checklistOf(g)]
    expect(setChecklist(state, g, items, actor)).toBe(state)
    expect(setChecklist(state, g, moveItem(items, 0, 1), actor).changes).toHaveLength(1)
    expect(setChecklist(state, g, renameItem(items, 0, "Walk every zone"), actor).changes).toHaveLength(1)
  })

  it("drops blanks and duplicates, can empty a list, and refuses too long a label or list", () => {
    const g = group("Sprinkler repair visit")
    expect(checklistOf(group("Sprinkler repair visit")).length).toBe(5)
    expect(setChecklist(state, g, ["a", " ", "a", "b"], actor).services.find((s) => s.key === "repair")!.checklist).toEqual(["a", "b"])
    const empty = setChecklist(state, g, [], actor)
    expect(empty.services.find((s) => s.key === "repair")!.checklist).toEqual([])
    expect(empty.changes[0]!.to).toBe("None")
    expect(setChecklist(state, g, ["x".repeat(81)], actor)).toBe(state)
    expect(setChecklist(state, g, Array.from({ length: 31 }, (_, i) => `item ${i}`), actor)).toBe(state)
  })

  it("leaves a past visit's copy alone: the items a visit holds are its own array", async () => {
    const { checklistItems } = await import("@/components/blocks/Checklist")
    const copy = checklistItems(checklistOf(group("Sprinkler repair visit")), 2)
    setChecklist(state, group("Sprinkler repair visit"), ["only this"], actor)
    expect(copy).toHaveLength(5)
    expect(copy[0]!.label).toBe("Run every zone")
  })
})
