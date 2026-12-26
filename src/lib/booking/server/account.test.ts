// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, customerPerson, owner, passJobOf } from "@/api/test-helpers"
import type { PersonPrincipal } from "@/lib/auth/types"

vi.mock("server-only", () => ({}))
import { loadAccountOnFile } from "./account"

let db: TestDb
let customerId = ""
const EMAIL = "andrea.onfile@example.com"
beforeAll(async () => {
  db = await apiDb()
  const job = await passJobOf(db, "p3")
  customerId = job.customerId
  await db.update(s.property).set({ address: "9876 Testable Way", town: "Erie", zones: 9, controller: "Rachio 3", mustBeHome: true, gateCode: "4242#", accessNote: "Back gate", contactName: "Sam Neighbour", notes: "Valve box by the oak" }).where(eq(s.property.id, job.propertyId))
  await db.update(s.customer).set({ firstName: "Andrea", lastName: "Dalton", email: EMAIL, phone: "+13035550142", cardLast4: "9911", stripePaymentMethodId: "pm_x" }).where(eq(s.customer.id, customerId))
})
afterAll(() => db.close())

const as = (principal: PersonPrincipal | null) => ({ database: () => db, getSession: async () => principal })

describe("loadAccountOnFile: what the booking page may fill in", () => {
  it("answers nothing to an anonymous visitor, and reads nothing for them", async () => {
    const database = vi.fn(() => db)
    expect(await loadAccountOnFile({ database, getSession: async () => null })).toBeNull()
    expect(database).not.toHaveBeenCalled()
  })
  it("answers a signed-in customer their own property and contact, without the gate code, access note, on-site contact, office notes or card", async () => {
    const a = await loadAccountOnFile(as(customerPerson(customerId, EMAIL)))
    expect(a).toMatchObject({ firstName: "Andrea", lastName: "Dalton", email: EMAIL, phone: "(303) 555-0142" })
    expect(a!.properties.find((p) => p.place.line1 === "9876 Testable Way")).toMatchObject({ town: "Erie", zones: 9, controller: "Rachio 3", mustBeHome: true })
    expect(JSON.stringify(a)).not.toMatch(/4242#|Back gate|Neighbour|Valve box|9911|pm_x/)
  })
  it("answers another customer only their own", async () => {
    const [other] = (await db.select().from(s.customer)).filter((c) => c.id !== customerId)
    const a = await loadAccountOnFile(as(customerPerson(other!.id, other!.email ?? "x@example.com")))
    expect(JSON.stringify(a)).not.toMatch(/9876 Testable Way|andrea\.onfile/)
  })
  it("answers nothing to staff with no customer record, and the customer's own to staff whose email is also a customer's", async () => {
    expect(await loadAccountOnFile(as({ ...owner, email: "nobody@example.com" }))).toBeNull()
    expect(await loadAccountOnFile(as(owner))).toBeNull()
    expect((await loadAccountOnFile(as({ ...owner, email: EMAIL })))?.email).toBe(EMAIL)
  })
  it("answers nothing when the session cannot be read", async () => {
    expect(await loadAccountOnFile({ database: () => db, getSession: async () => { throw new Error("no store") } })).toBeNull()
  })
})
