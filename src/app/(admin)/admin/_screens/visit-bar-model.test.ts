import { describe, expect, it } from "vitest"
import type { Visit } from "@/lib/admin/types"
import type { VisitFacts } from "./visit-panel-model"
import type { VisitFooterPlan } from "./visit-collect-model"
import { visitBar, withoutTextsForOthers } from "./visit-bar-model"

const TODAY = "2026-11-12"
const noPlan: VisitFooterPlan = { primary: null, unpaid: 0, canUndo: false }
const facts = (work: string, over: Partial<Visit> = {}): Pick<VisitFacts, "visit" | "states"> =>
  ({ visit: { id: "v", jobId: "j", scheduledOn: "2026-11-12", ...over } as Visit, states: { work } as VisitFacts["states"] })

describe("visitBar", () => {
  it("has no second On my way once the visit is Active: Mark complete leads", () => {
    const active = { visit: { id: "v", jobId: "j", scheduledOn: TODAY } as Visit, states: { work: "scheduled", active: true } as VisitFacts["states"] }
    expect(visitBar(active, noPlan, "all", TODAY)).toEqual({ primary: "mark-done", secondary: ["move", "not-done"], more: ["edit", "text"], destructive: "cancel" })
  })

  it("leads with Schedule for a visit with no day, Edit beside it, Send a text under More and Cancel visit at the far right", () => {
    expect(visitBar(facts("needs-a-day", { scheduledOn: undefined }), noPlan, "all", TODAY)).toEqual({ primary: "place", secondary: ["edit"], more: ["text"], destructive: "cancel" })
    expect(visitBar(facts("not-done", { scheduledOn: undefined }), noPlan, "all", TODAY).primary).toBe("place")
  })

  it("leads with Move before its day and does not offer Mark complete at all, for a tech too", () => {
    const ahead = facts("scheduled", { scheduledOn: "2026-11-20" })
    expect(visitBar(ahead, noPlan, "all", TODAY)).toEqual({ primary: "move", secondary: ["edit"], more: ["text"], destructive: "cancel" })
    expect(visitBar(ahead, noPlan, "collect", TODAY)).toEqual(visitBar(ahead, noPlan, "all", TODAY))
  })

  it("leads with Mark complete on its day or after, with Move and Not complete beside it and On my way only today", () => {
    expect(visitBar(facts("scheduled"), noPlan, "all", TODAY)).toEqual({ primary: "mark-done", secondary: ["move", "not-done"], more: ["edit", "text", "on-my-way"], destructive: "cancel" })
    expect(visitBar(facts("scheduled", { scheduledOn: "2026-11-10" }), noPlan, "all", TODAY).more).toEqual(["edit", "text"])
  })

  it("leads with Collect for a complete and unpaid visit; Undo complete and Refund go under More", () => {
    const plan: VisitFooterPlan = { primary: "collect", unpaid: 145, canUndo: true, refund: { paymentId: "p", left: 145, method: "check" } }
    expect(visitBar(facts("done"), plan, "all", TODAY)).toEqual({ primary: "collect", secondary: ["open-job"], more: ["text", "undo-done", "refund"] })
  })

  it("leads with Open job for a done and paid visit, with no destructive button", () => {
    const bar = visitBar(facts("done"), noPlan, "all", TODAY)
    expect(bar).toEqual({ primary: "open-job", secondary: [], more: ["text"] })
  })

  it("gives a tech the same bar as an admin (Dec 1 2026: a tech does every action an admin does)", () => {
    for (const f of [facts("scheduled"), facts("scheduled", { scheduledOn: "2026-11-20" }), facts("done"), facts("needs-a-day", { scheduledOn: undefined })]) {
      const plan: VisitFooterPlan = { primary: "collect", unpaid: 145, canUndo: true }
      expect(visitBar(f, plan, "collect", TODAY)).toEqual(visitBar(f, plan, "all", TODAY))
    }
  })

  it("leaves Send a text and On my way out for a tech on a customer who is not on one of their own visits, and changes nothing else", () => {
    const bar = visitBar(facts("scheduled"), noPlan, "collect", TODAY)
    const without = withoutTextsForOthers(bar, true)
    expect(without).toEqual({ ...bar, more: bar.more.filter((m) => m !== "text" && m !== "on-my-way") })
    expect(without.more).not.toContain("text")
    expect(without.more).not.toContain("on-my-way")
    expect(withoutTextsForOthers(bar, false)).toEqual(bar)
  })

  it("draws nothing for a canceled visit or a reader", () => {
    expect(visitBar(facts("cancelled"), noPlan, "all", TODAY)).toEqual({ secondary: [], more: [] })
    expect(visitBar(facts("scheduled"), noPlan, "none", TODAY)).toEqual({ secondary: [], more: [] })
  })
})
