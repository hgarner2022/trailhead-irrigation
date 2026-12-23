// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq, like } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb } from "@/api/test-helpers"
import { drain, enqueue } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { feedDown, forgetFeed, refreshStaleFeeds, syncPersonFeed } from "./index"

// Every name resolves to a public address: tests never ask the real DNS.
vi.mock("node:dns/promises", async (original) => ({ ...(await original<typeof import("node:dns/promises")>()), lookup: async () => [{ address: "93.184.215.14", family: 4 }] }))

// When a person's Jobber calendar is read again, and what happens when it cannot be.
const RYAN = "person_truck-1"
const LINK = "https://calendar.example.com/private-abc123.ics"
const cal = (day: string) => `BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:a\nDTSTART;VALUE=DATE:${day}\nSUMMARY:Blocked\nEND:VEVENT\nEND:VCALENDAR`
const answers = (body: string, status = 200) => vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch
const breaks = () => vi.fn(async () => { throw new Error(`getaddrinfo ENOTFOUND ${LINK}`) }) as unknown as typeof fetch
const at = (hhmm: string, day = "2027-05-01") => new Date(`${day}T${hhmm}:00Z`)

let db: TestDb
let person: { id: string; organizationId: string; calendarFeedUrl: string | null }
const rows = async () => (await db.select().from(s.jobberVisit).where(like(s.jobberVisit.id, `feed:${RYAN}:%`))).map((r) => r.id)
const run = async () => (await db.select().from(s.syncRun).where(eq(s.syncRun.id, `feed:${RYAN}`)))[0]
const refresh = (fetch: typeof globalThis.fetch, now: Date, refreshMinutes = 30) => refreshStaleFeeds(db, [person], { refreshMinutes, now, fetch })

beforeAll(async () => {
  db = await apiDb()
  await db.update(s.person).set({ calendarFeedUrl: LINK }).where(eq(s.person.id, RYAN))
  const [p] = await db.select().from(s.person).where(eq(s.person.id, RYAN))
  person = p!
})
beforeEach(async () => {
  await db.delete(s.syncRun).where(eq(s.syncRun.kind, "feed"))
  await db.delete(s.jobberVisit).where(like(s.jobberVisit.id, `feed:${RYAN}:%`))
  await db.delete(s.queueItem)
})
afterAll(() => {
  vi.unstubAllGlobals()
  return db.close()
})

describe("refreshStaleFeeds", () => {
  it("reads a calendar never read, leaves one read inside the saved minutes alone, and reads it again after", async () => {
    await refresh(answers(cal("20270503")), at("10:00"))
    expect(await rows()).toEqual([`feed:${RYAN}:a:2027-05-03`])
    const fresh = answers(cal("20270504"))
    await refresh(fresh, at("10:29"))
    expect(fresh).not.toHaveBeenCalled()
    await refresh(fresh, at("10:30"))
    expect(await rows()).toEqual([`feed:${RYAN}:a:2027-05-04`])
  })
  it("never throws: a calendar that does not answer keeps the last good copy, and is not tried again for two minutes", async () => {
    await refresh(answers(cal("20270503")), at("10:00"))
    const down = breaks()
    await refresh(down, at("11:00"))
    await refresh(down, at("11:01"))
    expect(down).toHaveBeenCalledTimes(1)
    expect(await rows()).toHaveLength(1)
    expect(await run()).toMatchObject({ status: "failed", finishedAt: at("10:00") })
    await refresh(down, at("11:03"))
    expect(down).toHaveBeenCalledTimes(2)
  })
  it("two offers at once read it once", async () => {
    const f = answers(cal("20270503"))
    await Promise.all([refresh(f, at("10:00")), refresh(f, at("10:00"))])
    expect(f).toHaveBeenCalledTimes(1)
  })
  it("asks nothing for a person with no link", async () => {
    const f = answers(cal("20270503"))
    await refreshStaleFeeds(db, [{ ...person, calendarFeedUrl: null }], { refreshMinutes: 30, now: at("10:00"), fetch: f })
    expect(f).not.toHaveBeenCalled()
  })
})

describe("a calendar that cannot be read", () => {
  it("never puts the link in an error", async () => {
    const error = await syncPersonFeed(db, person, { fetch: breaks(), now: at("10:00") }).catch((e: Error) => e)
    expect(error).toBeInstanceOf(Error)
    expect(String(error)).not.toContain("private-abc123")
    expect(JSON.stringify(await run())).not.toContain("private-abc123")
  })
  it("is down when it never worked or last worked the saved hours ago", async () => {
    expect(await feedDown(db, RYAN, 24, at("10:00"))).toBe(true)
    await syncPersonFeed(db, person, { fetch: answers(cal("20270503")), now: at("10:00") })
    expect(await feedDown(db, RYAN, 24, at("09:59", "2027-05-02"))).toBe(false)
    expect(await feedDown(db, RYAN, 24, at("10:00", "2027-05-02"))).toBe(true)
  })
  it("the scheduled read is quiet inside the day, fails the task (Home's row) after it, and a read that works closes the row", async () => {
    const task = () => db.select().from(s.queueItem).where(eq(s.queueItem.kind, "jobber-feed-sync"))
    await syncPersonFeed(db, person, { fetch: answers(cal("20270503")), now: new Date(Date.now() - 3_600_000) })
    vi.stubGlobal("fetch", breaks())
    await enqueue(db, person.organizationId, "jobber-feed-sync", `${RYAN}:1`, { personId: RYAN })
    await drain(db, handlers)
    expect((await task())[0]).toMatchObject({ status: "done", lastError: null })
    await db.update(s.syncRun).set({ finishedAt: new Date(Date.now() - 25 * 3_600_000) }).where(eq(s.syncRun.id, `feed:${RYAN}`))
    await enqueue(db, person.organizationId, "jobber-feed-sync", `${RYAN}:2`, { personId: RYAN })
    await drain(db, handlers)
    expect((await task()).find((t) => t.key === `${RYAN}:2`)).toMatchObject({ status: "pending", lastError: "calendar feed did not answer" })
    await syncPersonFeed(db, person, { fetch: answers(cal("20270503")) })
    expect((await task()).every((t) => t.status === "done" && t.lastError === null)).toBe(true)
  })
  it("taking the link away takes its busy time with it", async () => {
    await syncPersonFeed(db, person, { fetch: answers(cal("20270503")), now: at("10:00") })
    await forgetFeed(db, { ...person, calendarFeedUrl: null })
    expect(await rows()).toEqual([])
    expect(await run()).toBeUndefined()
  })
})
