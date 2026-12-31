import { describe, expect, it } from "vitest"
import type { Pass } from "@/lib/admin/types"
import { currentPasses, earlierPasses } from "./current"

const pass = (id: string, season: number, propertyId?: string, status: Pass["status"] = "active") => ({ id, season, status, ...(propertyId ? { propertyId } : {}) }) as Pass
const ids = (passes: Pass[]) => passes.map((p) => p.id)

describe("one Season Pass per home: which are current and which are earlier", () => {
  it("one home reads as before: the newest pass is current, whatever its state, and older ones are earlier", () => {
    const all = [pass("a26", 2026), pass("a27", 2027), pass("a28", 2028, undefined, "cancelled")]
    expect(ids(currentPasses(all))).toEqual(["a28"])
    expect(ids(currentPasses(all, { activeFirst: true }))).toEqual(["a27"])
    expect(ids(earlierPasses(all, currentPasses(all)))).toEqual(["a27", "a26"])
  })
  it("two homes each have a current pass, the first home's first, and each home's own older season is earlier", () => {
    const all = [pass("b28", 2028, "b"), pass("a27", 2027, "a"), pass("b27", 2027, "b"), pass("a26", 2026, "a")]
    const current = currentPasses(all, { homes: ["a", "b"] })
    expect(ids(current)).toEqual(["a27", "b28"])
    expect(ids(earlierPasses(all, current))).toEqual(["b27", "a26"])
  })
  it("a customer who moved: the canceled pass at the old house is not current", () => {
    const all = [pass("old", 2027, "a", "cancelled"), pass("new", 2027, "b"), pass("older", 2026, "a")]
    const current = currentPasses(all, { homes: ["a", "b"] })
    expect(ids(current)).toEqual(["new"])
    expect(ids(earlierPasses(all, current))).toEqual(["older"])
  })
  it("a pending pass is none, and no pass is none", () => {
    expect(currentPasses([pass("p", 2027, "a", "pending")])).toEqual([])
    expect(earlierPasses([], [])).toEqual([])
  })
})
