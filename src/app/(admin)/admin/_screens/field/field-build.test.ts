import { describe, expect, it } from "vitest"
import { receiptLine } from "@/lib/money/collect"
import { fieldBar } from "./field-bar"
import { needRowsFor } from "./field-app-lists"
import { stopLine } from "./field-view"
import { STOPS, TODAY } from "./field-fixture"

describe("the Dec 2 2026 field build, pure parts", () => {
  it("names the stop in one line for a thread's header", () => {
    expect(stopLine({ day: TODAY, window: "10 am to 12 pm", street: "206 Coal Creek Dr" }, TODAY)).toBe("Today, 10 am to 12 pm, 206 Coal Creek Dr")
    expect(stopLine({ day: "2026-11-13", window: "Any time", street: "418 Aspen Ct" }, TODAY)).toBe("Friday, November 13, any time, 418 Aspen Ct")
  })

  it("says the receipt went by the customer's own channel", () => {
    expect(receiptLine("Christopher", "text")).toBe("Receipt texted to Christopher.")
    expect(receiptLine("Amy")).toBe("Receipt emailed to Amy.")
  })

  it("keeps Not done as the one visible secondary and puts Move under More once the visit started", () => {
    const bar = fieldBar({ primary: "mark-done", secondary: ["move", "not-done"], more: ["edit", "text", "on-my-way"], destructive: "cancel" }, true)
    expect(bar.secondary).toEqual(["not-done"])
    expect(bar.more).toEqual(["move", "edit"])
  })

  it("puts a tech's Not done in Ryan's list and not in a tech's own", () => {
    const stops = STOPS.map((s) => (s.id === "f2" ? { ...s, notDone: "Not done, No water on" } : s))
    expect(needRowsFor("admin", stops, TODAY).some((r) => r.message.includes("206 Coal Creek Dr: No water on"))).toBe(true)
    expect(needRowsFor("tech", stops, TODAY).some((r) => r.kind === "unplaced")).toBe(false)
  })
})
