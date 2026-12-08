import { describe, expect, it } from "vitest"
import { visitBar } from "../visit-bar-model"
import { visitFooter } from "../visit-collect-model"
import { footerConfirms } from "../design/confirm-copy"
import { fieldActions, HAS_PAYMENT } from "./field-actions"
import { fieldBar } from "./field-bar"
import { confirmFactsOf, factsOfStop } from "./field-facts"
import { byId, TODAY } from "./field-fixture"
import type { FieldStop } from "./field-model"

const barOf = (stop: FieldStop, started: boolean) => {
  const facts = factsOfStop(stop, TODAY)
  return fieldBar(visitBar(facts, visitFooter(facts, "all"), "all", TODAY), started)
}

describe("the field's bar is the office's visitBar", () => {
  it("leads with On my way before the visit starts, Mark complete and Move waiting in More, Cancel in the menu's reach", () => {
    const bar = barOf(byId("f2"), false)
    expect(bar.primary).toBe("on-my-way")
    expect(bar.secondary).toEqual(["not-done"])
    expect(bar.more).toEqual(expect.arrayContaining(["mark-done", "move", "edit"]))
    expect(bar.destructive).toBe("cancel")
  })

  it("is the office's own once started, and Send a message lives in the contact row, not in More", () => {
    const bar = barOf(byId("f2"), true)
    expect(bar.primary).toBe("mark-done")
    // Not complete is the one visible quiet secondary; Move (said "Move or reassign" on the phone) is under More with the rest (Dec 2 2026)
    expect(bar.secondary).toEqual(["not-done"])
    expect(bar.more).toContain("move")
    expect(bar.more).not.toContain("text")
  })

  it("offers Undo complete on a done visit with no payment row, and Refund (not Undo) once it is paid", () => {
    const unpaid = barOf({ ...byId("f2"), done: true, money: "owed", moneyWord: "$115 unpaid" }, true)
    expect(unpaid.primary).toBe("collect")
    expect(unpaid.more).toContain("undo-done")
    const paid = barOf({ ...byId("f2"), done: true, money: "paid", moneyWord: "Paid, Venmo" }, true)
    expect(paid.more).toContain("refund")
    expect(paid.more).not.toContain("undo-done")
  })
})

describe("what the walk's actions answer", () => {
  const hooks = (stop: FieldStop) => {
    const seen: Partial<FieldStop>[] = []
    let dropped = false
    return { seen, dropped: () => dropped, actions: fieldActions({ stop, update: (o) => seen.push(o), drop: () => (dropped = true), log: () => undefined }) }
  }

  it("refuses to cancel a job holding a payment in the office's words, and cancels one that holds none", async () => {
    const paid = hooks({ ...byId("f2"), money: "paid" })
    expect(await paid.actions.cancel("f2")).toEqual({ ok: false, message: HAS_PAYMENT })
    expect(paid.dropped()).toBe(false)
    const open = hooks(byId("f2"))
    expect((await open.actions.cancel("f2")).ok).toBe(true)
    expect(open.dropped()).toBe(true)
  })

  it("refuses Undo complete once a payment exists, and undoes it before", async () => {
    expect((await hooks({ ...byId("f2"), money: "paid" }).actions.undoDone("f2")).ok).toBe(false)
    const open = hooks({ ...byId("f2"), done: true, money: "owed" })
    expect((await open.actions.undoDone("f2")).ok).toBe(true)
    expect(open.seen[0]).toMatchObject({ done: false })
  })

  it("marks done and nothing else, and a refund puts the visit back to unpaid", async () => {
    const h = hooks(byId("f2"))
    await h.actions.markDone("f2")
    expect(h.seen[0]).toMatchObject({ done: true, money: "owed", moneyWord: "$115 unpaid" })
    await h.actions.refundPayment("p")
    expect(h.seen[1]).toMatchObject({ money: "owed" })
  })
})

describe("the money the office reads for a stop", () => {
  it("is the stop's price, canceled lines left out, and an unpriced visit asks for the amount", () => {
    const facts = factsOfStop({ ...byId("f3"), done: true, money: "owed", price: 0 }, TODAY)
    expect(facts.price).toBe(0)
    expect(visitFooter(facts, "all").plan?.needsAmount).toBe(true)
  })

  it("names the signed-in person in On my way", () => {
    const stop = byId("f2")
    const facts = confirmFactsOf(stop, factsOfStop(stop, TODAY), "Aaron")
    expect(footerConfirms(facts)["On my way"]!.message).toContain("Aaron is on the way to 206 Coal Creek Dr")
    expect(footerConfirms({ ...facts, who: undefined })["On my way"]!.message).toContain("Ryan is on the way")
  })
})

describe("Not complete, then Later", () => {
  it("takes the visit off My day and the week and leaves it on Unscheduled with its reason; Undo puts it back", async () => {
    const { myDay, myWeek, unscheduledStops } = await import("./field-model")
    const { STOPS } = await import("./field-fixture")
    let stops = STOPS
    const actions = fieldActions({ stop: byId("f2"), update: (o) => (stops = stops.map((s) => (s.id === "f2" ? { ...s, ...o } : s))), drop: () => undefined, log: () => undefined })
    expect(myDay(stops, TODAY).rows.map((r) => r.id)).toContain("f2")
    await actions.markNotDone("f2", "could-not-get-in", undefined)
    expect(myDay(stops, TODAY).rows.map((r) => r.id)).not.toContain("f2")
    expect(myWeek(stops, TODAY).flatMap((d) => d.rows).map((r) => r.id)).not.toContain("f2")
    expect(unscheduledStops(stops).map((s) => [s.id, s.notDone])).toEqual([["f2", "Not complete, Could not get in"]])
    await actions.putBack("f2", { day: TODAY, personId: null, startTime: null })
    expect(myDay(stops, TODAY).rows.map((r) => r.id)).toContain("f2")
    expect(unscheduledStops(stops)).toEqual([])
  })

  it("a new day picked after Not complete puts the visit on that day, no longer Unscheduled", async () => {
    const { myWeek, unscheduledStops } = await import("./field-model")
    const { STOPS } = await import("./field-fixture")
    let stops = STOPS.map((s) => (s.id === "f2" ? { ...s, notDone: "Not complete, No water on" } : s))
    const actions = fieldActions({ stop: stops.find((s) => s.id === "f2")!, update: (o) => (stops = stops.map((s) => (s.id === "f2" ? { ...s, ...o } : s))), drop: () => undefined, log: () => undefined })
    await actions.move("f2", "2026-11-13", "09:00", { notify: true })
    expect(unscheduledStops(stops)).toEqual([])
    expect(myWeek(stops, TODAY)[0]!.rows.map((r) => r.id)).toContain("f2")
    expect(stops.find((s) => s.id === "f2")!.window).toBe("9 am")
  })
})
