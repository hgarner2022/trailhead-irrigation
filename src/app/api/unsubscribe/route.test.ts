// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { makeCtx } from "@/api/core/context"
import { apiDb, ORG } from "@/api/test-helpers"
import { unsubscribePostUrl, unsubscribeToken } from "@/lib/messaging/tokens"

// The RFC 8058 one-click address in a marketing email's List-Unsubscribe header: POST records the opt-out, GET never does.

let db: TestDb
let start = 0
vi.mock("@/lib/admin/api-ctx", () => ({
  ctxForUnsubscribe: async (customerId: string) => (db ? makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], unsubscribeCustomerId: customerId }, { now: new Date("2027-04-20T15:00:00Z") }) : null),
}))
const { GET, POST } = await import("./route")

beforeAll(async () => {
  vi.stubEnv("API_KEY_PEPPER", "test-pepper-for-unsubscribe")
  db = await apiDb()
  await db.insert(s.consent).values({ organizationId: ORG, customerId: "c100", marketingOptIn: true, marketingChannels: ["email"], source: "booking", recordedAt: new Date("2027-04-10") })
  start = (await rows()).length
})
afterAll(() => db.close())

const rows = () => db.select().from(s.consent).where(eq(s.consent.customerId, "c100"))
const url = () => unsubscribePostUrl("https://www.trailheadirrigation.com", "c100")

describe("/api/unsubscribe", () => {
  it("a GET sends the person to the page and records nothing", async () => {
    const res = await GET(new Request(url()))
    expect(res.status).toBe(303)
    expect(res.headers.get("location")).toBe(`https://www.trailheadirrigation.com/unsubscribe?token=${unsubscribeToken("c100")}`)
    expect(await rows()).toHaveLength(start)
  })

  it("a POST with a wrong or missing token is a 404 and records nothing", async () => {
    expect((await POST(new Request("https://www.trailheadirrigation.com/api/unsubscribe", { method: "POST", body: "List-Unsubscribe=One-Click" }))).status).toBe(404)
    expect((await POST(new Request(`${url()}x`, { method: "POST", body: "List-Unsubscribe=One-Click" }))).status).toBe(404)
    expect(await rows()).toHaveLength(start)
  })

  it("a POST with the signed token turns email marketing off once, and a second POST writes nothing", async () => {
    const res = await POST(new Request(url(), { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "List-Unsubscribe=One-Click" }))
    expect(res.status).toBe(200)
    const after = await rows()
    expect(after).toHaveLength(start + 1)
    expect(after.find((r) => r.note === "unsubscribe link")).toMatchObject({ marketingOptIn: false, marketingChannels: [], source: "account" })
    expect((await POST(new Request(url(), { method: "POST", body: "List-Unsubscribe=One-Click" }))).status).toBe(200)
    expect(await rows()).toHaveLength(start + 1)
  })
})
