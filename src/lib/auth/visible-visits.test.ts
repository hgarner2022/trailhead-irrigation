import { describe, expect, it } from "vitest"
import { EMPTY_SCOPE, isTechPrincipal, scopeOfVisits, sees, seesRow } from "./visible-visits"

const scope = scopeOfVisits([{ id: "v1", jobId: "j1", customerId: "c1", propertyId: "p1" }])

describe("what a tech sees", () => {
  it("is only a person with the tech role", () => {
    const person = { kind: "person", id: "u", email: "t@example.com", organizationId: "o", type: "admin" } as const
    expect(isTechPrincipal({ ...person, role: "tech" })).toBe(true)
    expect(isTechPrincipal({ ...person, role: "admin" })).toBe(false)
    expect(isTechPrincipal({ ...person, role: "owner" })).toBe(false)
    expect(isTechPrincipal({ ...person, role: "manager" })).toBe(false)
    expect(isTechPrincipal({ kind: "api-key", id: "k", organizationId: "o", scopes: ["read"] })).toBe(false)
  })
  it("sees their visit and its job, customer and property, nothing else; a null scope sees everything", () => {
    expect([sees(scope, "visit", "v1"), sees(scope, "job", "j1"), sees(scope, "customer", "c1"), sees(scope, "property", "p1")]).toEqual([true, true, true, true])
    expect([sees(scope, "visit", "v2"), sees(scope, "job", "j2"), sees(scope, "customer", "c2"), sees(scope, "visit", null)]).toEqual([false, false, false, false])
    expect(sees(null, "visit", "anything")).toBe(true)
    expect(sees(EMPTY_SCOPE, "visit", "v1")).toBe(false)
  })
  it("sees a row on their visit, or on their job with no visit named, never a colleague's visit of the same job", () => {
    expect(seesRow(scope, { visitId: "v1", jobId: "j1" })).toBe(true)
    expect(seesRow(scope, { visitId: null, jobId: "j1" })).toBe(true)
    expect(seesRow(scope, { visitId: "v9", jobId: "j1" })).toBe(false)
    expect(seesRow(scope, { customerId: "c1" })).toBe(false)
    expect(seesRow(scope, { customerId: "c1" }, true)).toBe(true)
    expect(seesRow(null, { visitId: "v9" })).toBe(true)
  })
})
