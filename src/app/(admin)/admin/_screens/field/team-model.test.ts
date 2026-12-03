import { describe, expect, it } from "vitest"
import { rankTeam, teamSummary } from "./team-model"

const row = (id: string, done: number, total: number, late = 0) => ({ id, name: id, done, total, late })

describe("the team on Home", () => {
  it("ranks the late first, then the least done", () => {
    expect(rankTeam([row("a", 5, 5), row("b", 0, 5), row("c", 2, 5, 2), row("d", 1, 5, 1)]).map((t) => t.id)).toEqual(["c", "d", "b", "a"])
  })
  it("says it in one line however many people there are", () => {
    expect(teamSummary([row("a", 1, 5, 1)], { done: 1, total: 5 })).toBe("2 people, 2 of 10 complete, 1 late")
    const many = Array.from({ length: 25 }, (_, i) => row(`p${i}`, 1, 4))
    expect(teamSummary(many, { done: 0, total: 3 })).toBe("26 people, 25 of 103 complete")
  })
})
