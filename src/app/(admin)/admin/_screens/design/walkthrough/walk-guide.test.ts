import { describe, expect, it } from "vitest"
import { OFFICE_STEPS, TECH_STEPS, WHO, guideLine, stepsFor } from "./walk-guide"
import { resolveRoute } from "./data"
import { MESSAGES } from "@/emails/messages/catalog"

describe("the admin walkthrough guide", () => {
  it("covers the work in order: requests, quote, job, schedule, visit, invoice, payment", () => {
    const keys = OFFICE_STEPS.map((s) => s.key)
    const at = (k: string) => keys.indexOf(k)
    for (const [a, b] of [["requests", "quotes"], ["quotes", "jobs"], ["jobs", "schedule"], ["schedule", "visit"], ["visit", "invoice"], ["invoice", "payment"]] as const) expect(at(a)).toBeLessThan(at(b))
    expect(keys).toEqual(expect.arrayContaining(["customers", "messages", "empty", "settings"]))
  })

  it("every route step opens a real record", () => {
    for (const step of OFFICE_STEPS) {
      if (!("route" in step.to)) continue
      const r = step.to.route
      if (r.screen === "job" || r.screen === "customer") expect(resolveRoute(r).id).toBe(r.id)
    }
  })

  it("keeps one short sentence per step and none promises anything", () => {
    for (const s of [...OFFICE_STEPS, ...TECH_STEPS]) {
      expect(s.line.length).toBeLessThan(90)
      expect(s.line).not.toMatch(/\bwill\b|guarantee|free/i)
    }
  })

  it("the tech has the field screens and the tech's record pages", () => {
    expect(TECH_STEPS.map((s) => s.key)).toEqual(["day", "visit", "paid", "week", "talk", "job", "customer", "pastWindow", "nothingToday", "allDone", "nothingAhead", "notTheirs"])
  })

  it("the sentence follows who you are and the chosen step", () => {
    expect(guideLine("ryan", null)).toBe(WHO[0]!.line)
    expect(guideLine("tech", null)).toBe(WHO.find((w) => w.key === "tech")!.line)
    expect(guideLine("ryanField", null)).toBe(WHO.find((w) => w.key === "ryanField")!.line)
    expect(stepsFor("ryanField").map((s) => s.key)).toEqual(["day", "visit", "paid", "week", "talk"])
    expect(guideLine("ryan", "empty")).toBe(OFFICE_STEPS.find((s) => s.key === "empty")!.line)
    expect(stepsFor("tech")).toBe(TECH_STEPS)
  })

  it("Messages has something to show", () => {
    expect(MESSAGES.length).toBeGreaterThan(10)
  })
})
