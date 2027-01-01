import { describe, expect, it } from "vitest"
import type { Attention } from "./types"
import { needsView } from "./needs-groups"

const NOW = "2027-11-02T16:00:00Z"
const row = (kind: Attention["kind"], since: string, over: Partial<Attention> = {}): Attention => ({ kind, key: `${kind}-${since}`, message: kind, since, ...over })

describe("needsView", () => {
  it("makes one line per kind of work, the most urgent first, the longest waiting first inside it", () => {
    const view = needsView([row("card-expiring", "2027-11-01T10:00:00Z"), row("owed", "2027-10-20T10:00:00Z"), row("charge-failed", "2027-10-30T10:00:00Z"), row("charge-failed", "2027-10-28T10:00:00Z")], NOW)
    expect(view.groups.map((g) => [g.label, g.rows.length])).toEqual([["Card failed", 2], ["Complete, unpaid", 1], ["Card expiring", 1]])
    expect(view.groups[0]!.rows.map((r) => r.since)).toEqual(["2027-10-28T10:00:00Z", "2027-10-30T10:00:00Z"])
  })

  it("adds the dollars up only when every row of the kind carries them", () => {
    const view = needsView([row("owed", "2027-10-20T10:00:00Z", { amount: 95 }), row("owed", "2027-10-21T10:00:00Z", { amount: 115 }), row("overdue", "2027-10-20T10:00:00Z", { amount: 145 }), row("overdue", "2027-10-21T10:00:00Z")], NOW)
    expect(view.groups.map((g) => [g.id, g.total])).toEqual([["past-due", null], ["unpaid", 210]])
  })

  it("keeps news out of the work: a new pass and a customer's own change are updates, newest first, for fourteen days", () => {
    const view = needsView([row("new-pass", "2027-10-30T10:00:00Z"), row("customer-changed", "2027-11-01T10:00:00Z"), row("new-pass", "2027-10-01T10:00:00Z"), row("not-closed", "2027-10-30T10:00:00Z")], NOW, "2027-10-31T00:00:00Z")
    expect(view.groups.map((g) => g.id)).toEqual(["late"])
    expect(view.updates.map((r) => r.since)).toEqual(["2027-11-01T10:00:00Z", "2027-10-30T10:00:00Z"])
    expect(view.fresh).toBe(1)
  })

  it("leaves a row that is one cause as a row of its own", () => {
    const view = needsView([row("texts-paused", "2027-11-01T10:00:00Z"), row("jobs-failed", "2027-11-01T11:00:00Z")], NOW)
    expect(view.groups).toEqual([])
    expect(view.single.map((r) => r.kind)).toEqual(["texts-paused", "jobs-failed"])
  })
})
