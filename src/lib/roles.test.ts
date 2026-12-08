import { describe, expect, it } from "vitest"
import { isAdminRole, normalizeRole, schedulePeopleFor } from "./roles"

const people = [{ id: "a", role: "owner" }, { id: "b", role: "admin" }, { id: "c", role: "tech" }, { id: "d", role: "tech" }]

describe("roles", () => {
  it("reads owner and manager as admin", () => {
    expect(["owner", "admin", "manager", "tech", "x", null].map(normalizeRole)).toEqual(["admin", "admin", "admin", "tech", "tech", "tech"])
    expect(isAdminRole("owner")).toBe(true)
  })
  it("lets an admin open everyone's schedule and a tech only their own", () => {
    expect(schedulePeopleFor(people[0]!, people)).toHaveLength(4)
    expect(schedulePeopleFor(people[1]!, people)).toHaveLength(4)
    expect(schedulePeopleFor(people[2]!, people).map((p) => p.id)).toEqual(["c"])
  })
})
