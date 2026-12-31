// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import { testDb, type TestDb } from "@/db/test-db"
import * as s from "@/db/schema"
import { findPerson } from "./people"
import { CUSTOMER, ORG, seedAuth } from "./test-seed"

const HANNAH = "hannah@example.com"
const TECH = "tech@example.com"
const GONE = "gone@example.com"

let db: TestDb
let customerId: string
beforeAll(async () => {
  db = await testDb()
  ;({ customerId } = await seedAuth(db))
  // People with no admin_user row: the person table is the one source of who may sign in.
  await db.insert(s.person).values([
    { organizationId: ORG, name: "Hannah Garner", initials: "HG", email: HANNAH, role: "admin" },
    { organizationId: ORG, name: "Sam Tech", initials: "ST", email: TECH, role: "tech" },
    { organizationId: ORG, name: "Gone Owner", initials: "GO", email: GONE, role: "admin", active: false },
    { organizationId: ORG, name: "No Email", initials: "NE", email: null, role: "admin" },
    // The customer's email on a person who has left: the person row no longer counts.
    { organizationId: ORG, name: "Andrea Was Staff", initials: "AW", email: CUSTOMER, role: "admin", active: false },
  ])
})
afterAll(() => db.close())

describe("findPerson reads the person table", () => {
  it("classifies a person with an email by their role, whatever the case typed", async () => {
    expect(await findPerson(db, HANNAH)).toEqual({ organizationId: ORG, classification: { kind: "admin", role: "admin" } })
    expect((await findPerson(db, "Hannah@Example.com"))?.classification).toEqual({ kind: "admin", role: "admin" })
    expect((await findPerson(db, TECH))?.classification).toEqual({ kind: "admin", role: "tech" })
  })
  it("treats an inactive person as a stranger", async () => {
    expect(await findPerson(db, GONE)).toBeNull()
  })
  it("never signs an inactive staff email in as staff: it falls through to the customer on file", async () => {
    expect((await findPerson(db, CUSTOMER))?.classification).toEqual({ kind: "customer", customerId })
  })
  it("never matches a person with no email", async () => {
    expect(await findPerson(db, "")).toBeNull()
    expect(await findPerson(db, "null")).toBeNull()
  })
  it("still finds a customer on file and refuses a stranger", async () => {
    expect((await findPerson(db, CUSTOMER))?.classification).toEqual({ kind: "customer", customerId })
    expect(await findPerson(db, "stranger@example.com")).toBeNull()
  })
  it("two customer records with one email: the same record every time, the one that was there first", async () => {
    const email = "twice@example.com"
    await db.insert(s.customer).values([
      { id: "c-twice-new", organizationId: ORG, firstName: "New", lastName: "Twice", email, createdAt: new Date("2027-03-02T00:00:00Z") },
      { id: "c-twice-old", organizationId: ORG, firstName: "Old", lastName: "Twice", email: "Twice@Example.com", createdAt: new Date("2027-03-01T00:00:00Z") },
    ])
    const found = async () => (await findPerson(db, email))?.classification
    expect(await found()).toEqual({ kind: "customer", customerId: "c-twice-old" })
    await db.update(s.customer).set({ firstName: "Edited" }).where(eq(s.customer.id, "c-twice-old"))
    expect(await found()).toEqual({ kind: "customer", customerId: "c-twice-old" })
  })
})
