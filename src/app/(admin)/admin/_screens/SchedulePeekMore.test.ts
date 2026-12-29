import { describe, expect, it } from "vitest"
import { peekMoreBar } from "./SchedulePeekMore"

describe("peekMoreBar", () => {
  it("puts everything the peek does not already draw under More, and keeps the cancel", () => {
    const bar = peekMoreBar({ primary: "mark-done", secondary: ["move", "not-done"], more: ["edit", "text", "on-my-way"], destructive: "cancel" })
    expect(bar).toEqual({ secondary: [], more: ["not-done", "text", "on-my-way"], destructive: "cancel" })
  })
  it("a visit ahead: Send a text and the cancel", () => {
    expect(peekMoreBar({ primary: "move", secondary: ["edit"], more: ["text"], destructive: "cancel" })).toEqual({ secondary: [], more: ["text"], destructive: "cancel" })
  })
  it("a complete visit: its money actions, no cancel", () => {
    expect(peekMoreBar({ primary: "collect", secondary: ["open-job"], more: ["text", "undo-done"] })).toEqual({ secondary: [], more: ["collect", "text", "undo-done"], destructive: undefined })
  })
  it("nothing left over for a canceled visit", () => {
    expect(peekMoreBar({ secondary: [], more: [] }).more).toEqual([])
  })
})
