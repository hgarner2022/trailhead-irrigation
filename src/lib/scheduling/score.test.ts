import { describe, expect, it } from "vitest"
import { DAY_COST, DRIVE_COST, EARLY_COST, REPAIR_DAY_COST, scoreSlot, startIndexOf } from "./score"

describe("the one score (design 2.2)", () => {
  it("holds the constants of the design", () => {
    expect([DAY_COST, DRIVE_COST, EARLY_COST, REPAIR_DAY_COST]).toEqual([6, 1, 0.01, 20])
  })
  it("is six minutes of driving per open day later, and a minute is a minute", () => {
    expect(scoreSlot({ openDayIndex: 0, addedMinutes: 0, startIndex: 0 })).toBe(0)
    expect(scoreSlot({ openDayIndex: 2, addedMinutes: 4, startIndex: 0 })).toBe(16)
  })
  it("a repair weighs soonness at twenty", () => {
    expect(scoreSlot({ openDayIndex: 1, addedMinutes: 3, startIndex: 0, repair: true })).toBe(23)
  })
  it("the start only breaks a tie: 0.01 a half hour", () => {
    expect(scoreSlot({ openDayIndex: 0, addedMinutes: 5, startIndex: 4 })).toBe(5.04)
    expect(scoreSlot({ openDayIndex: 0, addedMinutes: 5, startIndex: 0 })).toBeLessThan(scoreSlot({ openDayIndex: 0, addedMinutes: 5, startIndex: 1 }))
  })
  it("the Wednesday 5:00 pm of the Longmont illustration beats Monday's empty day", () => {
    expect(scoreSlot({ openDayIndex: 2, addedMinutes: 3, startIndex: 0 })).toBe(15)
    expect(scoreSlot({ openDayIndex: 0, addedMinutes: 30, startIndex: 0 })).toBe(30)
  })
  it("counts half hours from the person's first hour", () => {
    expect(startIndexOf("12:00", "12:00")).toBe(0)
    expect(startIndexOf("14:30", "12:00")).toBe(5)
    expect(startIndexOf("08:00", "09:00")).toBe(0)
  })
})
