import { describe, expect, it } from "vitest"
import { needsOf } from "./field-needs"
import { FINISHED, LATE_NOW, NOW, PAST_WINDOW, STOPS, TODAY } from "./field-fixture"
import { minutesAt } from "./field-model"

describe("needs action in the field", () => {
  it("is empty on a day with nothing late or unpaid", () => {
    expect(needsOf(STOPS, minutesAt(NOW), TODAY)).toEqual([])
  })
  it("says late, in the office's words, for a visit past its window", () => {
    const rows = needsOf(PAST_WINDOW, minutesAt(LATE_NOW), TODAY)
    expect(rows.map((r) => r.kind)).toEqual(["not-closed"])
    expect(rows[0]!.message).toBe("Christopher's fall blowout on Nov 12 is late")
    expect(rows[0]!.visitId).toBeTruthy()
  })
  it("says done and unpaid for a finished visit with money to come", () => {
    const rows = needsOf(FINISHED, minutesAt(NOW), TODAY)
    expect(rows.some((r) => /is done, \$\d+ unpaid$/.test(r.message) || r.kind === "charge-not-pressed")).toBe(true)
  })
})
