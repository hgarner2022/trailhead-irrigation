import { describe, expect, it } from "vitest"
import { rankTeam, teamCounts } from "./team-model"

const row = (id: string, done: number, total: number, late = 0, me = false) => ({ id, name: id, done, total, late, ...(me ? { me } : {}) })

describe("the team on Home", () => {
  it("puts the signed-in person first, then the late, then the least done", () => {
    expect(rankTeam([row("a", 5, 5), row("b", 0, 5), row("me", 3, 5, 0, true), row("c", 2, 5, 2), row("d", 1, 5, 1)]).map((t) => t.id)).toEqual(["me", "c", "d", "b", "a"])
  })
  it("counts the whole business as the sum of its people, so the top card and the rows agree", () => {
    expect(teamCounts([row("me", 1, 5, 0, true), row("a", 0, 5, 1)])).toEqual({ total: 10, done: 1, late: 1 })
  })
})
