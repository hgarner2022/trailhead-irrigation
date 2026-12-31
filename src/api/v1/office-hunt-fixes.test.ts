// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../core/call"
import { adminKey, apiDb, ctxFor, ORG, writeKey } from "../test-helpers"
import { paymentsRecord } from "./payments/handlers"
import { passesSell } from "./passes/sell"
import { peopleUpdate } from "./people/handlers"
import { scheduleTimeOffRequests } from "./schedule/time-off"
import { settingsUpdate } from "./settings/handlers"
import { visitsMarkClosed } from "./visits/money"
import { visitsCreate } from "./visits/office"

// Office bugs from the Dec 31 bug bash, each as it was found.

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())
const NOW = "2027-05-07T20:00:00Z"
const as = () => ctxFor(db, adminKey, NOW)

describe("office bugs, Dec 31", () => {
  it("money taken for an unpriced taxable visit pays it, sales tax included", async () => {
    await callApi(as(), settingsUpdate, { section: "billing", value: { dueDays: 14, collectsSalesTax: true, salesTaxPercent: 8 } } as never)
    const v = await callApi(ctxFor(db, writeKey, NOW), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-07", price: 0, confirm: true })
    await db.update(s.lineItem).set({ taxable: true, unitPrice: 0 }).where(eq(s.lineItem.visitId, v.id))
    await callApi(as(), visitsMarkClosed, { id: v.id })
    await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 200, method: "cash" })
    const [line] = await db.select().from(s.lineItem).where(eq(s.lineItem.visitId, v.id))
    const total = line!.quantity * line!.unitPrice
    expect(total + Math.round(total * 0.08)).toBe(200)
    await callApi(as(), settingsUpdate, { section: "billing", value: { dueDays: 14, collectsSalesTax: false, salesTaxPercent: 8 } } as never)
  })

  it("a refused Season Pass sale leaves the yard's zones as they were", async () => {
    const sale = { customerId: "c100", inspection: false, days: {}, paysBy: "card-link" as const, termsAccepted: true as const, email: "pass.holder@example.com" }
    // the fixture customer already holds this season's pass
    const before = (await db.select().from(s.property).where(eq(s.property.customerId, "c100")))[0]!.zones
    await expect(callApi(as(), passesSell, { ...sale, zones: 14 })).rejects.toMatchObject({ code: "unprocessable" })
    expect((await db.select().from(s.property).where(eq(s.property.customerId, "c100")))[0]!.zones).toBe(before)
  })

  it("the only admin who signs in cannot clear their email or stop being an admin", async () => {
    await db.update(s.person).set({ email: null }).where(eq(s.person.organizationId, ORG))
    await db.insert(s.person).values({ id: "person_only", organizationId: ORG, name: "Only Admin", initials: "OA", email: "only.admin@example.com", role: "admin" })
    await db.insert(s.person).values({ id: "person_quiet", organizationId: ORG, name: "No Email", initials: "NE", role: "admin" })
    await expect(callApi(as(), peopleUpdate, { id: "person_only", email: null })).rejects.toThrow("Keep at least one admin.")
    await expect(callApi(as(), peopleUpdate, { id: "person_only", role: "tech" })).rejects.toThrow("Keep at least one admin.")
  })

  it("a time off request nobody answered before its days passed can still be opened", async () => {
    await db.insert(s.timeOff).values({ organizationId: ORG, personId: "person_only", fromDay: "2027-04-01", toDay: "2027-04-01", createdBy: "x", status: "pending", requestId: "tor_old" })
    const out = await callApi(as(), scheduleTimeOffRequests, { from: "2027-05-07" })
    expect(out.data.map((r) => r.id)).toContain("tor_old")
    expect((await db.select().from(s.timeOff).where(and(eq(s.timeOff.requestId, "tor_old"), eq(s.timeOff.status, "pending")))).length).toBe(1)
  })
})
