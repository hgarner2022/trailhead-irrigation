// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { receiveInboundText } from "@/lib/messaging/inbound-store"
import { callApi } from "../../core/call"
import { apiDb, ctxFor, ORG, owner, readKey, tech } from "../../test-helpers"
import { loadVisibleScope } from "../visible"
import { conversationsList, conversationsMarkRead } from "./handlers"
import { countUnreadConversations } from "./unread"

// The top bar's badge is a count of its own (`countUnreadConversations`), so this holds it to the inbox: whatever `conversations.list` says is unread, for an
// admin, a key and a tech, the badge says the same number.

const ANDREA = "+13035550142"
const BOB = "+13035550333"
const UNKNOWN = "+17205550999"
const UNKNOWN_2 = "+17205550888"
let db: TestDb
let sid = 0
const inbound = (from: string, body: string, at: string) => receiveInboundText(db, { from, body, sid: `SMu${sid++}` }, new Date(at))

/** The inbox's own number and the badge's, each as this caller. */
async function both(p: Parameters<typeof ctxFor>[1]) {
  const list = await callApi(ctxFor(db, p), conversationsList, { unread: true, limit: 100 })
  expect(list.data.length).toBe(list.unreadCount)
  const ctx = ctxFor(db, p)
  await loadVisibleScope(ctx)
  return { list: list.unreadCount, badge: await countUnreadConversations(ctx) }
}
const agree = async (p: Parameters<typeof ctxFor>[1], n: number) => expect(await both(p)).toEqual({ list: n, badge: n })

beforeAll(async () => {
  db = await apiDb()
  await db.update(s.customer).set({ phone: ANDREA }).where(eq(s.customer.id, "c100"))
  await db.insert(s.customer).values({ id: "c-bob", organizationId: ORG, firstName: "Bob", lastName: "Brown", phone: BOB })
  await db.insert(s.person).values({ id: "person_tech_u", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
  // the tech has had a visit with Andrea (c100), never with Bob
  await db.update(s.visit).set({ personId: "person_tech_u" }).where(eq(s.visit.id, "p1-turn-on"))
  await db.insert(s.organization).values({ id: "org-other-unread", name: "Other", termsVersion: "1", settings: { windows: [], bufferPercentEarly: 0, bufferPercentLate: 0, fallTownOrder: [], springTownOrder: [], messages: [] } })
  await db.insert(s.inboundMessage).values({ organizationId: "org-other-unread", fromPhone: ANDREA, body: "another business", twilioSid: "SMother-unread" })
})
afterAll(() => db.close())

describe("the unread badge equals the inbox's unread count", () => {
  it("is zero with nothing unread", async () => {
    await agree(owner, 0)
    await agree(tech, 0)
  })

  it("counts a conversation once however many replies are unread, for an admin, a key and a tech", async () => {
    await inbound(ANDREA, "Can you come Tuesday?", "2027-04-20T11:00:00Z")
    await inbound(ANDREA, "Or Wednesday.", "2027-04-20T11:05:00Z")
    await agree(owner, 1)
    await agree(readKey, 1)
    await agree(tech, 1)
  })

  it("counts unknown numbers for the office and never for a tech; another customer's is not a tech's", async () => {
    await inbound(UNKNOWN, "Is this the sprinkler guy?", "2027-04-20T12:00:00Z")
    await inbound(UNKNOWN_2, "Wrong number?", "2027-04-20T12:10:00Z")
    await inbound(BOB, "Bob here.", "2027-04-20T12:20:00Z")
    await agree(owner, 4)
    await agree(tech, 1)
  })

  it("a reply stored with no customer joins the customer who now holds its number", async () => {
    // an unknown number that a customer is later given: its thread becomes that customer's
    await db.insert(s.customer).values({ id: "c-late", organizationId: ORG, firstName: "Late", lastName: "Comer", phone: UNKNOWN })
    await agree(owner, 4)
    // and a second stray row from Andrea's number stored with no customer is still Andrea's one conversation
    await db.insert(s.inboundMessage).values({ organizationId: ORG, fromPhone: ANDREA, body: "stored unlinked", twilioSid: "SMunlinked" })
    await agree(owner, 4)
    await agree(tech, 1)
  })

  it("follows Mark read", async () => {
    await callApi(ctxFor(db, owner), conversationsMarkRead, { id: "customer:c100" })
    await agree(owner, 3)
    await agree(tech, 0)
    await callApi(ctxFor(db, owner), conversationsMarkRead, { id: `phone:${UNKNOWN_2}` })
    await agree(owner, 2)
  })

  it("a tech whose scope was never loaded counts nothing (fail closed)", async () => {
    await inbound(ANDREA, "Still there?", "2027-04-21T09:00:00Z")
    expect(await countUnreadConversations(ctxFor(db, { ...tech }))).toBe(0)
    await agree(tech, 1)
  })
})
