import { describe, expect, it } from "vitest"
import { customerHeader } from "./customer-page-actions"
import { NO_DELETE, type FooterPlan } from "./job-fixtures"
import { LINE_REFUSALS, changeLines, lineTotalsOf, linesRule, linesTotal, techPlan, visitPagePlan, withoutUnbuilt, type PageLine } from "./record-page-model"

const labels = (p: FooterPlan) => [p.primary, ...(p.secondary ?? []), ...(p.more ?? []), p.destructive].filter(Boolean).map((a) => a!.label)

describe("the lines rule (lines.add, lines.update, lines.cancel)", () => {
  it("lets a manager change the lines of an open one-off that owes or is unpriced", () => {
    expect(linesRule({ isPass: false, canceled: false, total: 145, owed: 145 })).toEqual({ editable: true })
    expect(linesRule({ isPass: false, canceled: false, total: 0, owed: 0 })).toEqual({ editable: true })
  })
  it("refuses in the API's own words: canceled, a Season Pass, paid in full", () => {
    expect(linesRule({ isPass: false, canceled: true, total: 145, owed: 145 }).why).toBe(LINE_REFUSALS.canceled)
    expect(linesRule({ isPass: true, canceled: false, total: 260, owed: 260 }).why).toBe(LINE_REFUSALS.pass)
    expect(linesRule({ isPass: false, canceled: false, total: 145, owed: 0 }).why).toBe(LINE_REFUSALS.paid)
  })
  it("gives a technician the list and no words", () => {
    expect(linesRule({ readOnly: true, isPass: false, canceled: false, total: 145, owed: 145 })).toEqual({ editable: false })
  })
})

describe("changing lines", () => {
  const lines: PageLine[] = [{ id: "a", name: "Repair", quantity: 1, unitPrice: 145 }]
  it("adds, edits and cancels; a canceled line stays and counts for nothing", () => {
    let l = changeLines(lines, { type: "add", line: { name: "Valve", quantity: 1, unitPrice: 85 } })
    expect(linesTotal(l)).toBe(230)
    l = changeLines(l, { type: "update", id: "a", quantity: 2, unitPrice: 145 })
    expect(linesTotal(l)).toBe(375)
    l = changeLines(l, { type: "cancel", id: "line-2" })
    expect(l).toHaveLength(2)
    expect(linesTotal(l)).toBe(290)
    expect(changeLines(l, { type: "update", id: "line-2", quantity: 3, unitPrice: 1 })).toEqual(l)
  })
  it("reads Total, Paid and Unpaid, and Quote later when nothing is priced", () => {
    expect(lineTotalsOf(lines, 45)).toEqual([["Total", "$145", "strong"], ["Paid", "$45"], ["Unpaid", "$100", "alert"]])
    expect(lineTotalsOf([{ id: "q", name: "Install", quantity: 1, unitPrice: 0 }], 0)[0]).toEqual(["Total", "Quote later", "strong"])
  })
})

describe("the visit's buttons on the job page", () => {
  const today = "2026-11-18"
  it("is the shipped visit bar: ahead is Move, today is Mark done with Move and Not done, done and unpaid is Collect payment", () => {
    expect(visitPagePlan({ work: "scheduled", day: "2026-11-24", today, access: "all" }).primary?.label).toBe("Move")
    const now = visitPagePlan({ work: "scheduled", day: today, today, access: "all" })
    expect(now.primary?.label).toBe("Mark done")
    expect(now.secondary?.map((a) => a.label)).toEqual(["Move", "Not done"])
    expect(labels(now)).toContain("On my way")
    expect(visitPagePlan({ work: "done", day: today, today, access: "all", collect: true }).primary?.label).toBe("Collect payment")
    expect(visitPagePlan({ work: "needs-a-day", today, access: "all" }).primary?.label).toBe("Schedule")
  })
  it("never offers Open job on the job's own page", () => {
    expect(labels(visitPagePlan({ work: "done", day: today, today, access: "all" }))).not.toContain("")
  })
  it("gives a technician Mark done and On my way on the day, and nothing that edits, refunds or cancels", () => {
    const tech = visitPagePlan({ work: "scheduled", day: today, today, access: "collect" })
    expect(labels(tech)).toEqual(["Mark done", "On my way"])
    expect(labels(techPlan({ primary: { label: "Move" }, secondary: [{ label: "Mark done" }, { label: "Send a message" }], more: [{ label: "Refund $145" }, { label: "Collect payment" }], destructive: { label: "Cancel job" } }))).toEqual(["Mark done", "Collect payment"])
  })
})

describe("the unbuilt switch", () => {
  const plan: FooterPlan = { primary: { label: "Schedule" }, more: [{ label: "Edit" }, { label: "Delete job" }, { label: NO_DELETE, disabled: true }, { label: "New quote" }], destructive: { label: "Cancel job" } }
  it("takes Delete job and New quote out of a job's footer by default, and keeps them when asked", () => {
    expect(labels(withoutUnbuilt(plan))).toEqual(["Schedule", "Edit", "Cancel job"])
    expect(labels(withoutUnbuilt(plan, true))).toEqual(labels(plan))
  })
  it("gives the customer page New job, Send a message, Call, Edit, Send card link by default; Merge, Archive, Delete, New quote and Collect payment only when unbuilt", () => {
    const facts = { id: "c-1", telHref: "tel:+19705550123", unpaid: true, hasPass: true, archived: false, untouched: true }
    const shipped = customerHeader(facts)!
    const all = (h: typeof shipped) => [h.primary, ...h.secondary, ...h.more, h.destructive].filter(Boolean).map((a) => a!.label)
    expect(all(shipped)).toEqual(["New job", "Send a message", "Call", "Edit", "Send card link"])
    expect(all(customerHeader({ ...facts, unbuilt: true })!)).toEqual(["New job", "Send a message", "Collect payment", "Edit", "New quote", "Send card link", "Call", "Merge", "Archive customer", "Delete customer"])
    expect(customerHeader({ ...facts, readOnly: true })).toBeNull()
  })
})
