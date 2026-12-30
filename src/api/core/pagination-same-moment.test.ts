// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { sql } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "./call"
import { apiDb, ctxFor, ORG, readKey } from "../test-helpers"
import { customersList } from "../v1/customers/handlers"

let db: TestDb
beforeAll(async () => {
  db = await apiDb()
})
afterAll(() => db.close())

/** Every page of the customers list, a few rows at a time, as an API client walks it. */
async function walk(limit: number): Promise<string[]> {
  const ids: string[] = []
  let cursor: string | undefined
  for (let page = 0; page < 200; page++) {
    const out = await callApi(ctxFor(db, readKey), customersList, { limit, ...(cursor ? { cursor } : {}) })
    ids.push(...out.data.map((c) => c.id))
    if (!out.next_cursor) break
    cursor = out.next_cursor
  }
  return ids
}

describe("a paged list whose rows were made at the same moment", () => {
  it("lists every row once: rows written together (one statement, so one database time, kept to the microsecond) are not skipped at a page's edge", async () => {
    // Postgres keeps created_at to the microsecond; a cursor is made from a JavaScript date, which keeps the millisecond.
    const at = sql`'2027-03-01T15:00:00.123456Z'::timestamptz`
    await db.insert(s.customer).values(["a", "b", "c", "d", "e"].map((n) => ({ id: `same-moment-${n}`, organizationId: ORG, firstName: `Same ${n}`, lastName: "Moment", createdAt: at })))
    // a row a little earlier inside the same millisecond
    await db.insert(s.customer).values({ id: "same-moment-z", organizationId: ORG, firstName: "Same z", lastName: "Moment", createdAt: sql`'2027-03-01T15:00:00.123100Z'::timestamptz` })
    const whole = await walk(100)
    const paged = await walk(2)
    expect(paged.filter((id) => id.startsWith("same-moment-")).sort()).toEqual(["same-moment-a", "same-moment-b", "same-moment-c", "same-moment-d", "same-moment-e", "same-moment-z"])
    expect(paged).toEqual(whole)
  })
})
