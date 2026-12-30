// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { conversationsList } from "@/api/v1/conversations/handlers"
import { invoicesRows } from "@/api/v1/invoices/rows"
import { apiDb, ctxFor, ORG, owner, tech } from "@/api/test-helpers"
import { receiveInboundText } from "@/lib/messaging/inbound-store"
import { loadShellData } from "./shell-data"

vi.mock("server-only", () => ({}))

// The admin's frame is read on every page and after every action, and every query is one round trip to the database. This counts them, so a list read for its
// length (or a read put back in a row of awaits) fails here before it is felt on a phone.

let db: TestDb
/** How many statements `run` sends to the database. */
async function queries<T>(run: () => Promise<T>): Promise<{ out: T; n: number }> {
  const spy = vi.spyOn(db.$client, "query")
  try {
    const out = await run()
    return { out, n: spy.mock.calls.length }
  } finally {
    spy.mockRestore()
  }
}

beforeAll(async () => {
  db = await apiDb()
  await db.update(s.customer).set({ phone: "+13035550142" }).where(eq(s.customer.id, "c100"))
  await db.insert(s.person).values({ id: "person_tech_s", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
  await db.update(s.visit).set({ personId: "person_tech_s" }).where(eq(s.visit.id, "p1-turn-on"))
  await receiveInboundText(db, { from: "+13035550142", body: "Can you come Tuesday?", sid: "SMshell1" }, new Date("2027-04-20T11:00:00Z"))
  await receiveInboundText(db, { from: "+17205550999", body: "Who is this?", sid: "SMshell2" }, new Date("2027-04-20T11:10:00Z"))
})
afterAll(() => db.close())

describe("what the admin's frame reads", () => {
  it("an admin: the numbers the lists give, in seven queries (eight with an unread unknown number)", async () => {
    const { out, n } = await queries(() => loadShellData(ctxFor(db, owner)))
    const inbox = await callApi(ctxFor(db, owner), conversationsList, { limit: 1 })
    const invoices = await callApi(ctxFor(db, owner), invoicesRows, { limit: 1 })
    expect(out.unread).toBe(inbox.unreadCount)
    expect(out.unread).toBe(2)
    expect(out.pastDue).toBe(invoices.totals.pastDue.count)
    expect(out.counts).toEqual({ requests: expect.any(Number), quotes: expect.any(Number) })
    expect(out.company.name.length).toBeGreaterThan(0)
    // requests, quotes, unread replies (+ who holds the unknown number), past due, settings (twice here, for the company and the towns; one round trip in a page), the texter's name
    expect(n).toBe(8)
  })

  it("costs far less than reading the two lists for their counts did", async () => {
    const before = await queries(async () => {
      await callApi(ctxFor(db, owner), conversationsList, { limit: 1 })
      await callApi(ctxFor(db, owner), invoicesRows, { limit: 1 })
    })
    const after = await queries(() => loadShellData(ctxFor(db, owner)))
    // the two calls alone, before the session, the rail counts, the company and the texter were added to them
    expect(before.n).toBeGreaterThan(after.n)
  })

  it("a tech: their own numbers, the scope read once", async () => {
    const { out, n } = await queries(() => loadShellData(ctxFor(db, { ...tech })))
    expect(out.counts.requests).toBe(0)
    // their customer's reply, never the unknown number's
    expect(out.unread).toBe(1)
    expect(out.texter).toBe("Tess")
    // the admin's reads less the requests count (7), plus one scope: people, then their visits, made jobs, quotes, made customers together (5)
    expect(n).toBe(12)
  })
})
