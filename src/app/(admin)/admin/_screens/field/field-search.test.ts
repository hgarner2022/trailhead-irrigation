import { describe, expect, it } from "vitest"
import { matches, NEW_CUSTOMER_ID, searchField } from "./field-search"
import { STOPS } from "./field-fixture"
import { CUSTOMERS } from "./field-app-fixture"

const JOBS = [{ id: "j2", title: "Nick Larson", line: "Repair", extra: "880 Main St, Broomfield" }, { id: "j3", title: "Amy Reyes", line: "Fall blowout" }]
const data = { customers: CUSTOMERS, jobs: JOBS, stops: STOPS }

describe("field search", () => {
  it("matches every word, in any order, and a phone number by its digits", () => {
    expect(matches("Amy Reyes (303) 555-0101", "reyes amy")).toBe(true)
    expect(matches("Amy Reyes (303) 555-0101", "303 555 0101")).toBe(true)
    expect(matches("Amy Reyes", "zzz")).toBe(false)
  })
  it("finds a customer, a job and a day by name, street or number", () => {
    const hits = searchField(data, "nick")
    expect([...new Set(hits.map((h) => h.kind))]).toEqual(["customer", "job", "visit"])
    expect(hits.at(-1)?.title).toBe("New customer")
    expect(searchField(data, "coal creek").some((h) => h.kind === "visit")).toBe(true)
    expect(searchField(data, "555-0105").find((h) => h.kind === "customer")?.title).toBe("Paul Ortiz")
  })
  it("always ends with New customer, so a tech can add one", () => {
    const hits = searchField(data, "nobody at all")
    expect(hits).toHaveLength(1)
    expect(hits[0]).toMatchObject({ id: NEW_CUSTOMER_ID, title: "New customer", detail: "Add customer" })
  })
  it("reads only what it is given: a tech's own customers", () => {
    expect(searchField({ ...data, customers: [] }, "amy").some((h) => h.kind === "customer" && h.id === "c1")).toBe(false)
  })
})
