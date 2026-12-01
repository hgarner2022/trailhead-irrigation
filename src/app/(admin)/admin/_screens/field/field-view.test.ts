import { describe, expect, it } from "vitest"
import { rowState, timeOf } from "./field-view"

describe("field view words", () => {
  it("reads the start of a window, sharing the am or pm", () => {
    expect(timeOf({ window: "10 am to 12 pm" })).toBe("10 am")
    expect(timeOf({ window: "9 to 11 am" })).toBe("9 am")
    expect(timeOf({ window: "Any time" })).toBe("Any time")
  })
  it("a row carries one state: the money word of a done stop, or Past its window", () => {
    expect(rowState({ done: true, money: "paid", moneyWord: "Paid, Venmo" }, false)).toEqual({ tone: "good", label: "Paid, Venmo" })
    expect(rowState({ done: false, money: "not-yet", moneyWord: "" }, true)).toEqual({ tone: "warn", label: "Past its window" })
    expect(rowState({ done: false, money: "not-yet", moneyWord: "" }, false)).toBeUndefined()
  })
})
