// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG, owner, tech } from "@/api/test-helpers"
import { receiveInboundText } from "@/lib/messaging/inbound-store"

// The Messages drawer's server actions run the real `conversations.*` and `messages.send` handlers against a seeded database; only the session and the
// guard are mocked. The reads need no write scope and never refresh the page (the drawer polls them); the writes are a manager's and refresh it.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown, revalidated: 0 }))
vi.mock("next/cache", () => ({ revalidatePath: () => void (state.revalidated += 1) }))
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`) } }))
vi.mock("@/lib/auth/guard", () => ({
  requireAdmin: async (min = "tech") => {
    const p = state.principal as { role?: string }
    if (min !== "tech" && p.role === "tech") throw new Error("redirect:/admin/sign-in")
    return p
  },
}))
vi.mock("@/lib/admin/api-ctx", async () => {
  const { ctxFor } = await import("@/api/test-helpers")
  return { ctxFromSession: async () => ctxFor(state.db as never, state.principal as never) }
})
vi.mock("@/auth", () => ({ signOut: async () => undefined, auth: async () => null }))
vi.mock("@/lib/queue/drain-after", () => ({ drainAfter: () => undefined }))

import { getConversation, listConversations, markConversationRead, markConversationUnread, sendConversationText, unreadMessages } from "./messages-actions"

const PHONE = "+13035550142"
let db: TestDb
const alert = async () => (await db.select().from(s.adminAlert).where(and(eq(s.adminAlert.kind, "text-reply"), eq(s.adminAlert.key, "customer:c100"))))[0]

beforeAll(async () => {
  db = await apiDb()
  state.db = db
  await db.update(s.customer).set({ phone: PHONE, email: "andrea@example.com" }).where(eq(s.customer.id, "c100"))
  await db.insert(s.person).values({ id: "person_tech_m", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", truck: "Truck 9" })
  const [v] = await db.select().from(s.visit).where(eq(s.visit.id, "p1-turn-on"))
  await db.update(s.visit).set({ personId: "person_tech_m" }).where(eq(s.visit.id, "p1-turn-on"))
  expect(v!.customerId).toBe("c100")
  await receiveInboundText(db, { from: PHONE, body: "Can you come Tuesday instead?", sid: "SMm1" }, new Date("2027-04-20T11:00:00Z"))
})
afterAll(() => db.close())
beforeEach(() => {
  vi.stubEnv("TEXTS_PAUSED", "")
  vi.stubEnv("APP_URL", "https://trail.test")
  state.principal = owner
  state.revalidated = 0
})

describe("the Messages drawer's actions", () => {
  it("lists and reads a conversation without refreshing the page, and counts the unread ones", async () => {
    const list = await listConversations({})
    expect(list).toMatchObject({ ok: true, data: { unreadCount: 1, rows: [{ id: "customer:c100", unread: true, phone: PHONE }] } })
    expect(await unreadMessages()).toEqual({ ok: true, data: 1 })
    const got = await getConversation("customer:c100")
    expect(got).toMatchObject({ ok: true, data: { conversation: { unread: true }, messages: [{ direction: "in", body: "Can you come Tuesday instead?" }] } })
    expect(await listConversations({ q: "nobody" })).toMatchObject({ ok: true, data: { rows: [] } })
    expect(state.revalidated).toBe(0)
  })

  it("answers an unknown conversation in the API's words", async () => {
    expect(await getConversation("customer:nobody")).toMatchObject({ ok: false, message: expect.stringContaining("not found") })
  })

  // Under the tech-scope model (docs/ROLES.md) the API itself refuses marking to a tech and the action answers its words; it no longer redirects before the call.
  it("a tech reads their customer's thread with phone and street and cannot mark it read or unread", async () => {
    state.principal = tech
    const list = await listConversations({})
    expect(list).toMatchObject({ ok: true, data: { rows: [{ id: "customer:c100", phone: expect.any(String), street: expect.any(String) }] } })
    expect(await markConversationRead("customer:c100")).toEqual({ ok: false, message: "This is for an admin" })
    expect(await markConversationUnread("customer:c100")).toEqual({ ok: false, message: "This is for an admin" })
    // Sending is not asserted here: under the tech-scope model `messages.send` is open to a tech on their own customers (it was refused before), and the send would put a text in the thread the next tests read.
    state.principal = owner
  })

  it("Mark read clears the Home row and refreshes the page; Mark unread brings both back", async () => {
    expect(await alert()).toMatchObject({ resolvedAt: null })
    expect(await markConversationRead("customer:c100")).toEqual({ ok: true, data: undefined })
    expect((await alert())!.resolvedAt).not.toBeNull()
    expect(await unreadMessages()).toEqual({ ok: true, data: 0 })
    expect(state.revalidated).toBe(1)
    expect(await markConversationUnread("customer:c100")).toEqual({ ok: true, data: undefined })
    expect((await alert())!.resolvedAt).toBeNull()
    expect(await unreadMessages()).toEqual({ ok: true, data: 1 })
  })

  it("sends the free text as the signed-in person: it is in the thread with their first name and the conversation is read", async () => {
    expect(await sendConversationText("c100", "Ryan will text you when he is close.")).toEqual({ ok: true, data: undefined })
    const got = await getConversation("customer:c100")
    expect(got.ok && got.data.conversation.unread).toBe(false)
    const sent = got.ok ? got.data.messages.find((m) => m.direction === "out" && m.kind === "note") : undefined
    expect(sent).toMatchObject({ body: expect.stringContaining("Ryan will text you when he is close."), sender: expect.any(String) })
  })

  it("a tech may answer their customer's thread, as themselves; a customer who is not theirs is not found", async () => {
    state.principal = tech
    expect(await sendConversationText("c100", "hi from the truck")).toEqual({ ok: true, data: undefined })
    expect(await sendConversationText("c-nobody", "hi")).toEqual({ ok: false, message: "Customer not found" })
    const got = await getConversation("customer:c100")
    expect(got.ok && got.data.messages.find((m) => m.body.includes("hi from the truck"))).toMatchObject({ sender: "Tess" })
    state.principal = owner
  })

  it("refuses a customer who replied STOP in the existing words", async () => {
    await receiveInboundText(db, { from: PHONE, body: "STOP", sid: "SMm2" }, new Date("2027-04-21T11:00:00Z"))
    expect(await sendConversationText("c100", "hello")).toEqual({ ok: false, message: "This customer replied STOP, so no texts can go until they reply START." })
  })

})
