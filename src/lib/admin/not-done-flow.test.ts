import { describe, expect, it } from "vitest"
import { EMPTY_NOT_DONE, NOT_DONE_WORDS, moveEffect, notDoneEffects, notDoneReady, notDoneRows, notDoneTag, unscheduledOrder } from "./not-done-flow"

describe("Not complete, one flow for both doors", () => {
  it("preselects nothing and keeps the primary off until a reason is chosen", () => {
    expect(EMPTY_NOT_DONE.reason).toBe("")
    expect(notDoneReady(EMPTY_NOT_DONE)).toBe(false)
    expect(notDoneReady({ reason: "no-water", note: "" })).toBe(true)
  })
  it("Something else asks for what happened", () => {
    expect(notDoneReady({ reason: "other", note: "  " })).toBe(false)
    expect(notDoneReady({ reason: "other", note: "Dog loose" })).toBe(true)
  })
  it("the title and the primary are different words, and the reasons are the visit panel's own", () => {
    expect(NOT_DONE_WORDS.title).not.toBe(NOT_DONE_WORDS.primary)
    expect(notDoneRows().map((r) => r.label)).toEqual(["Could not get in", "No water on", "Customer asked to wait", "Something else"])
  })
  it("not complete, then Pick a new day: the reason is written and the move follows, texted or not", () => {
    expect(notDoneEffects({ reason: "could-not-get-in", note: "" }, { next: "pick-day" }, false)).toEqual([{ kind: "mark", reason: "could-not-get-in" }])
    expect(moveEffect(true)).toEqual({ kind: "move", notify: true })
    expect(moveEffect(false)).toEqual({ kind: "move", notify: false })
  })
  it("not complete, then Later: first on Unscheduled, labelled with the reason", () => {
    expect(notDoneEffects({ reason: "could-not-get-in", note: "" }, { next: "later" }, false)).toEqual([
      { kind: "mark", reason: "could-not-get-in" },
      { kind: "unscheduled-first", label: "Not complete, Could not get in" },
    ])
    const rows = unscheduledOrder([{ id: "a" }, { id: "b", notDone: true }, { id: "c" }])
    expect(rows.map((r) => r.id)).toEqual(["b", "a", "c"])
  })
  it("a Season Pass visit not complete returns to the pass's visit list with the reason", () => {
    expect(notDoneEffects({ reason: "other", note: "Dog loose" }, { next: "later" }, true)).toEqual([
      { kind: "mark", reason: "other", note: "Dog loose" },
      { kind: "pass-list", label: notDoneTag("other") },
    ])
  })
  it("nothing happens before a reason is chosen", () => {
    expect(notDoneEffects(EMPTY_NOT_DONE, { next: "later" }, false)).toEqual([])
  })
})
