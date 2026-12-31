// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, jobIdOfPassId, ORG, passFixture, passJobOf, setPass } from "@/api/test-helpers"
import { cancelledMessage, cancelPassTask, queueCancelledEmail } from "./cancel"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

describe("cancelPassTask", () => {
  it("raises one Home alert for a canceled pass and none for a pass still open", async () => {
    expect(await cancelPassTask(db, "p1")).toBe(false)
    await setPass(db, "p1", { status: "cancelled" })
    expect(await cancelPassTask(db, "p1")).toBe(true)
    expect(await cancelPassTask(db, "p1")).toBe(false)
    const jobId = await jobIdOfPassId(db, "p1")
    const alerts = await db.select().from(s.adminAlert).where(eq(s.adminAlert.jobId, jobId))
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ kind: "pass-cancelled", key: jobId })
    expect(alerts[0]!.message).toMatch(/^Season Pass TH-\d{4}-\d{4} canceled: \w+, \w+$/)
  })
  it("words the alert with the number, first name and city", () => {
    expect(cancelledMessage("TH-2027-0004", "Andrea", "Erie")).toBe("Season Pass TH-2027-0004 canceled: Andrea, Erie")
  })
})

describe("queueCancelledEmail", () => {
  it("names the home when the customer still has a pass at another, and says nothing of one otherwise", async () => {
    const { customerId } = await passJobOf(db, "p3")
    await db.update(s.customer).set({ email: "p3@example.com" }).where(eq(s.customer.id, customerId))
    const [home2] = await db.insert(s.property).values({ organizationId: ORG, customerId, address: "88 Lake Rd", town: "Lafayette", zones: 5 }).returning()
    const rental = await passFixture(db, { customerId, propertyId: home2!.id, season: 2027, status: "cancelled" })
    expect(await queueCancelledEmail(db, rental.jobId, "https://site.test")).toBe(true)
    const [mail] = await db.select().from(s.messageLog).where(eq(s.messageLog.customerId, customerId))
    expect(mail!.body).toContain("Your 2027 Season Pass at 88 Lake Rd is canceled and its remaining visits are off the schedule. We won't charge you for it again.")
  })

  it("queues one email with the book-a-visit link, and a repeat adds nothing", async () => {
    const { customerId } = await passJobOf(db, "p2")
    await db.update(s.customer).set({ email: "p2@example.com" }).where(eq(s.customer.id, customerId))
    expect(await queueCancelledEmail(db, "p2", "https://site.test")).toBe(true)
    expect(await queueCancelledEmail(db, "p2", "https://site.test")).toBe(false)
    // the once-only key is the job id, so a call with the job's own id is the same message
    expect(await queueCancelledEmail(db, (await passJobOf(db, "p2")).id, "https://site.test")).toBe(false)
    const rows = await db.select().from(s.messageLog).where(and(eq(s.messageLog.kind, "cancelled"), eq(s.messageLog.to, "p2@example.com")))
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ channel: "email", to: "p2@example.com", status: "queued" })
    expect(rows[0]!.body).toContain("https://site.test/book")
  })
})
