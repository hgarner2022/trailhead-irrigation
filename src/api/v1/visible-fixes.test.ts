// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { billName } from "@/lib/money/bill-name"
import { cardLine, chargeLine } from "@/app/(account)/account/pass/_screens/pass-page-model"
import { callApi } from "../core/call"
import { adminKey, apiDb, ctxFor, ORG } from "../test-helpers"
import { customersArchive } from "./customers/standing"

// Fixes from the Dec 30 bug hunts that change what a screen says (kept for the owner's review).

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())

describe("visible fixes", () => {
  it("an invoice is named for the work, not the money already paid", () => {
    expect(billName([{ name: "Repair" }, { name: "Payments received" }])).toBe("repair")
  })

  it("names the card's own brand", () => {
    const pass = { cardLast4: "4444", cardBrand: "mastercard" } as Parameters<typeof cardLine>[0]
    expect(cardLine(pass)).toBe("Mastercard ending 4444")
    expect(chargeLine(pass)).toContain("Mastercard ending 4444")
  })

  it("does not archive a customer who holds a sent quote", async () => {
    await db.insert(s.customer).values({ id: "c_quoted", organizationId: ORG, firstName: "Quo", lastName: "Ted" })
    await db.insert(s.property).values({ id: "p_quoted", organizationId: ORG, customerId: "c_quoted", address: "1 A St", town: "Erie" })
    await db.insert(s.quote).values({ organizationId: ORG, number: "Q-2027-9001", customerId: "c_quoted", propertyId: "p_quoted", serviceName: "Drip system", sentOn: "2027-05-01", createdOn: "2027-05-01", createdBy: "test" })
    await expect(callApi(ctxFor(db, adminKey, "2027-05-07T20:00:00Z"), customersArchive, { id: "c_quoted" })).rejects.toMatchObject({ code: "conflict", message: expect.stringContaining("Drip system") })
  })
})
