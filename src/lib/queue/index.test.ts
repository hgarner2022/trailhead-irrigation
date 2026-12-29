// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { claimNext, drain, enqueue, MAX_ATTEMPTS } from "./index"

let db: TestDb
beforeAll(async () => { db = await apiDb() })
afterAll(() => db.close())
// Every item here is due long before the clocks these tests hand the queue (2027), whatever the real date is: enqueueing with the default `new Date()` would make it due only from the day the suite runs.
const LONG_AGO = new Date("2026-01-01T00:00:00Z")
const item = (key: string) => db.select().from(s.queueItem).where(eq(s.queueItem.key, key)).then((r) => r[0]!)

describe("queue", () => {
  it("ignores a second item with the same kind and key", async () => {
    expect(await enqueue(db, ORG, "geocode", "p-dup", {}, LONG_AGO)).toBe(true)
    expect(await enqueue(db, ORG, "geocode", "p-dup", {}, LONG_AGO)).toBe(false)
  })
  it("claims an item once and not before it is due", async () => {
    await enqueue(db, ORG, "geocode", "p-later", {}, new Date("2030-01-01T00:00:00Z"))
    const first = await claimNext(db, ["geocode"], new Date("2027-01-01T00:00:00Z"))
    expect(first?.key).toBe("p-dup")
    expect(await claimNext(db, ["geocode"], new Date("2027-01-01T00:00:00Z"))).toBeUndefined()
    expect(await claimNext(db, ["geocode"], new Date("2031-01-01T00:00:00Z"))).toMatchObject({ key: "p-later" })
  })
  it("retries a throwing handler with a delay and fails it after the last attempt", async () => {
    await enqueue(db, ORG, "message", "msg-1", {}, LONG_AGO)
    let clock = new Date("2027-02-01T00:00:00Z")
    for (let i = 1; i <= MAX_ATTEMPTS; i++) {
      expect(await drain(db, { message: async () => { throw new Error("boom") } }, () => clock)).toEqual({ done: 0, failed: 1 })
      clock = new Date(clock.getTime() + 24 * 3600_000)
    }
    expect(await item("msg-1")).toMatchObject({ status: "failed", attempts: MAX_ATTEMPTS, lastError: "boom" })
  })
  it("takes one batch by default, and with a time budget goes on until nothing is due", async () => {
    const clock = () => new Date("2027-03-01T00:00:00Z")
    for (let i = 0; i < 5; i++) await enqueue(db, ORG, "pass-onboard", `batch-${i}`, {}, LONG_AGO)
    const ran: string[] = []
    const h = { "pass-onboard": async (_: unknown, q: { key: string }) => { ran.push(q.key) } }
    expect(await drain(db, h, clock, 2)).toEqual({ done: 2, failed: 0 })
    expect(await drain(db, h, clock, 2, 30_000)).toEqual({ done: 3, failed: 0 })
    expect(ran).toHaveLength(5)
    expect(await drain(db, h, clock, 2, 30_000)).toEqual({ done: 0, failed: 0 })
  })
  it("stops at the budget: the clock is read before each item, so the rest wait for the next run", async () => {
    const clock = () => new Date("2027-03-02T00:00:00Z")
    for (let i = 0; i < 3; i++) await enqueue(db, ORG, "pass-cancel", `slow-${i}`, {}, LONG_AGO)
    const slow = { "pass-cancel": () => new Promise<void>((done) => setTimeout(done, 30)) }
    expect(await drain(db, slow, clock, 50, 10)).toEqual({ done: 1, failed: 0 })
    expect(await drain(db, slow, clock, 50, 10_000)).toEqual({ done: 2, failed: 0 })
  })
  it("a failing item is tried once in a budgeted run, never round and round", async () => {
    const clock = () => new Date("2027-03-03T00:00:00Z")
    await enqueue(db, ORG, "booking-onboard", "bad-1", {}, LONG_AGO)
    expect(await drain(db, { "booking-onboard": async () => { throw new Error("boom") } }, clock, 50, 5_000)).toEqual({ done: 0, failed: 1 })
  })
  it("marks a successful item done", async () => {
    await enqueue(db, ORG, "renewal-email", "renew-1", {})
    expect(await drain(db, { "renewal-email": async () => {} })).toEqual({ done: 1, failed: 0 })
    expect(await item("renew-1")).toMatchObject({ status: "done" })
  })
})
