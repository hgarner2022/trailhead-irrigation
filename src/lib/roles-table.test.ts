import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { ROLE_TABLE } from "./roles-table"

describe("the roles table", () => {
  it("lets a tech do every action; only the schedule view, Reports and Settings differ", () => {
    const noForTech = ROLE_TABLE.filter((r) => r.tech.startsWith("No")).map((r) => r.what)
    expect(noForTech).toEqual(["Reports and revenue", "Settings, People and roles, API keys"])
    expect(ROLE_TABLE.some((r) => /your call/i.test(r.tech))).toBe(false)
  })
  it("is the same table as docs/ROLES.md", () => {
    const doc = readFileSync("docs/ROLES.md", "utf8")
    for (const r of ROLE_TABLE) expect(doc).toContain(`| ${r.what} | ${r.admin} | ${r.tech} |`)
  })
})
