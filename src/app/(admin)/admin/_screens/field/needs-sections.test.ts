import { describe, expect, it } from "vitest"
import type { Attention } from "@/lib/admin/types"
import { needSections } from "./needs-sections"

const row = (kind: Attention["kind"], since: string): Attention => ({ kind, key: kind, message: kind, since })
const rows = [row("owed", "2026-11-11T10:00:00Z"), row("not-closed", "2026-11-12T10:00:00Z"), row("quote-request", "2026-11-12T11:00:00Z"), row("new-pass", "2026-11-12T12:00:00Z"), row("charge-failed", "2026-11-10T10:00:00Z")]

describe("needSections", () => {
  it("puts each kind in its section, oldest first, and leaves out a row for information only", () => {
    const out = needSections(rows, "admin")
    expect(out.map((g) => g.section)).toEqual(["Visits", "Customers", "Money"])
    expect(out[2]!.rows.map((r) => r.kind)).toEqual(["charge-failed", "owed"])
    expect(out.flatMap((g) => g.rows).some((r) => r.kind === "new-pass")).toBe(false)
  })
  it("gives a tech no Money section", () => {
    expect(needSections(rows, "tech").map((g) => g.section)).toEqual(["Visits", "Customers"])
  })
})
