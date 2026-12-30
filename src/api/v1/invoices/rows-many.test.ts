// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { ORG, adminKey, apiDb, ctxFor, passJobOf } from "../../test-helpers"
import { invoicesRows } from "./rows"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

describe("the Invoices list once there are more invoices than one read takes", () => {
  it("keeps the newest invoices: the one sent today is listed and counted as unpaid, however many old paid ones there are", async () => {
    const job = await passJobOf(db, "p1")
    const now = new Date("2027-06-01T18:00:00Z")
    const old = Array.from({ length: 2000 }, (_, i) => ({
      id: `inv_old_${i}`, organizationId: ORG, jobId: job.id, customerId: job.customerId, number: `OLD-${String(i).padStart(4, "0")}`, lines: [], amount: 100, total: 100,
      sentOn: "2026-06-01", dueOn: "2026-06-15", paidOn: "2026-06-10", createdAt: sql`'2026-06-01T12:00:00Z'::timestamptz + (${i} * interval '1 second')`,
    }))
    for (let i = 0; i < old.length; i += 500) await db.insert(s.invoice).values(old.slice(i, i + 500))
    await db.insert(s.invoice).values({ id: "inv_today", organizationId: ORG, jobId: job.id, customerId: job.customerId, number: "NEW-0001", lines: [], amount: 145, total: 145, sentOn: "2027-06-01", dueOn: "2027-06-15", createdAt: now })
    const out = await callApi(ctxFor(db, adminKey, now.toISOString()), invoicesRows, { limit: 25, search: "NEW-0001" })
    expect(out.data.map((r) => r.id)).toEqual(["inv_today"])
    expect(out.totals.unpaid.total).toBeGreaterThanOrEqual(145)
    expect(out.totals.sentThisMonth).toMatchObject({ total: 145, count: 1 })
  })
})
