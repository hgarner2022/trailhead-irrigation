import { describe, expect, it } from "vitest"
import { byId } from "./field-fixture"
import { fieldPlan, settledWords } from "./field-pay"

describe("Paid? in the field", () => {
  // no visit of the sample day is a Season Pass any more (Dec 4 2026: the office has no pass for Christopher Bishop), so the stop is made one here
  it("offers a Season Pass with a card the card as agreed, the cash ways held back", () => {
    const plan = fieldPlan({ ...byId("f2"), isPass: true })
    expect(plan.options.map((o) => o.label)).toEqual(["Charge the card as agreed"])
    expect(plan.anotherWay.map((o) => o.value)).toEqual(["check", "venmo", "cash"])
    expect(plan.initial).toBe("card")
  })

  it("offers a customer with no card the cash ways, an invoice and Pay later", () => {
    expect(fieldPlan(byId("f3")).options.map((o) => o.value)).toEqual(["check", "venmo", "cash", "invoice", "later"])
  })

  it("drops the card after a decline", () => {
    const plan = fieldPlan(byId("f2"), true)
    expect(plan.options.some((o) => o.value === "card")).toBe(false)
    expect(plan.initial).toBe("check")
  })

  it("says what happened in the panel's words", () => {
    expect(settledWords("venmo", "Amy")).toEqual({ title: "Paid, Venmo", line: "Receipt emailed to Amy." })
    expect(settledWords("card", "Amy")?.title).toBe("Paid, card")
    expect(settledWords("invoice", "Amy")).toEqual({ title: "Invoice sent", line: "A pay link went to Amy." })
    expect(settledWords("later", "Amy")).toBeNull()
  })
})
