import { describe, expect, it } from "vitest"
import { cleanTemplate, MAX_ITEMS, MAX_LABEL, MAX_NOTE, templateProblem, templateWords } from "./rules"
import { templateOf } from "./template"

describe("cleanTemplate", () => {
  it("trims, drops blanks and duplicates, keeps the order", () => {
    expect(cleanTemplate(["  Run every zone ", "", "   ", "Run every zone", "Find the problem", "Find the problem "])).toEqual(["Run every zone", "Find the problem"])
  })
  it("keeps a repeated label that differs in case, which is a different item", () => {
    expect(cleanTemplate(["Run", "run"])).toEqual(["Run", "run"])
  })
})

describe("templateProblem", () => {
  it("allows 30 items of 80 characters and nothing more", () => {
    expect(templateProblem(Array.from({ length: MAX_ITEMS }, (_, i) => `${i}`.padEnd(MAX_LABEL, "x")))).toBeNull()
    expect(templateProblem(Array.from({ length: MAX_ITEMS + 1 }, (_, i) => `Step ${i}`))).toMatch(/at most 30/)
    expect(templateProblem(["x".repeat(MAX_LABEL + 1)])).toMatch(/at most 80/)
  })
  it("allows an empty list: no checklist", () => {
    expect(templateProblem([])).toBeNull()
  })
  it("has a note limit of 500", () => {
    expect(MAX_NOTE).toBe(500)
  })
})

describe("templateOf", () => {
  it("reads the saved list, even an empty one, else the default for the key and then the kind", () => {
    expect(templateOf({ key: "repair", kind: "repair", checklistTemplate: ["One"] })).toEqual(["One"])
    expect(templateOf({ key: "repair", kind: "repair", checklistTemplate: [] })).toEqual([])
    expect(templateOf({ key: "turn-on-6", kind: "turn-on", checklistTemplate: null }).length).toBe(5)
    expect(templateOf({ key: "consult", kind: "consult", checklistTemplate: null })).toEqual([])
  })
})

describe("templateWords", () => {
  it("is None for an empty list", () => {
    expect(templateWords([])).toBe("None")
    expect(templateWords(["A", "B"])).toBe("A · B")
  })
})
