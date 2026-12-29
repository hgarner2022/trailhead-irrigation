// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { ABANDONED_MS, withIdempotency } from "./idempotency"

let db: TestDb
beforeAll(async () => { db = await apiDb() })
afterAll(() => db.close())

const T0 = new Date("2027-03-01T12:00:00Z")
/** A claim left by a run that died: a row with no response, made at `at`. */
const dead = (key: string, at: Date) => db.insert(s.idempotency).values({ organizationId: ORG, key, principalId: "p1", requestHash: "h1", at })
const rowsOf = (key: string) => db.select().from(s.idempotency).where(eq(s.idempotency.key, key))

describe("a claim whose run died", () => {
  it("still reads as running inside five minutes", async () => {
    await dead("dead-young", T0)
    const soon = new Date(T0.getTime() + ABANDONED_MS - 1000)
    await expect(withIdempotency(db, ORG, "p1", "dead-young", "h1", async () => "ran", false, soon)).rejects.toMatchObject({ code: "conflict", message: "Another request with this Idempotency-Key is running" })
  })

  it("is removed after five minutes: the retry runs, its answer is kept, and the next call replays it", async () => {
    await dead("dead-old", T0)
    const later = new Date(T0.getTime() + ABANDONED_MS)
    let runs = 0
    const run = async () => { runs++; return { n: 1 } }
    expect(await withIdempotency(db, ORG, "p1", "dead-old", "h1", run, false, later)).toEqual({ n: 1 })
    expect(await withIdempotency(db, ORG, "p1", "dead-old", "h1", run, false, later)).toEqual({ n: 1 })
    expect(runs).toBe(1)
    expect(await rowsOf("dead-old")).toHaveLength(1)
  })

  it("never removes a row that holds an answer, however old", async () => {
    await db.insert(s.idempotency).values({ organizationId: ORG, key: "answered", principalId: "p1", requestHash: "h1", response: { n: 9 }, at: T0 })
    const muchLater = new Date(T0.getTime() + 10 * ABANDONED_MS)
    expect(await withIdempotency(db, ORG, "p1", "answered", "h1", async () => ({ n: 0 }), false, muchLater)).toEqual({ n: 9 })
    await expect(withIdempotency(db, ORG, "p1", "answered", "other", async () => ({ n: 0 }), false, muchLater)).rejects.toMatchObject({ code: "conflict" })
  })
})
