// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb, ORG } from "@/api/test-helpers"
import { sendMessageRow, marketingExtras, type SendDeps } from "./send"
import { customerOfUnsubscribeToken } from "./tokens"

// A marketing email carries the signed Unsubscribe link in its footer and the RFC 8058 headers; every other kind carries neither.

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("API_KEY_PEPPER", "test-pepper-for-unsubscribe")
  db = await apiDb()
})
afterAll(() => db.close())

const ORIGIN = "https://www.trailheadirrigation.com"
const renewal = { origin: ORIGIN, firstName: "Andrea", accountUrl: `${ORIGIN}/account`, signInUrl: `${ORIGIN}/account/sign-in`, season: 2028, town: "Erie", buyUrl: `${ORIGIN}/season-pass` }
const deps = () => ({ email: vi.fn(async () => ({ id: "re_1" })), sms: vi.fn(async () => ({ id: "SM1" })), smsConfigured: () => true }) as unknown as SendDeps & { email: ReturnType<typeof vi.fn> }

async function queued(customerId: string, kind: string, key: string, data: Record<string, unknown> | null) {
  const [r] = await db.insert(s.messageLog).values({ organizationId: ORG, customerId, kind, key, channel: "email", to: "x@example.com", subject: "S", body: "B", data, status: "queued" }).returning()
  return r!
}

describe("marketingExtras", () => {
  it("adds the link and the two headers to a marketing kind, and nothing to any other", () => {
    const out = marketingExtras("renewal", renewal, "c100")
    expect(String(out.data?.unsubscribeUrl)).toMatch(new RegExp(`^${ORIGIN}/unsubscribe\\?token=`))
    expect(customerOfUnsubscribeToken(new URL(String(out.data?.unsubscribeUrl)).searchParams.get("token"))).toBe("c100")
    expect(out.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click")
    expect(out.headers?.["List-Unsubscribe"]).toMatch(new RegExp(`^<${ORIGIN}/api/unsubscribe\\?token=.+>$`))
    expect(marketingExtras("receipt", renewal, "c100")).toEqual({ data: renewal })
    expect(marketingExtras("renewal", null, "c100")).toEqual({ data: null })
    expect(marketingExtras("renewal", { season: 2028 }, "c100")).toEqual({ data: { season: 2028 } })
  })
})

describe("a marketing email going out", () => {
  it("renders the Unsubscribe link into the footer and the plain text, and hands the sender the headers", async () => {
    await db.insert(s.consent).values({ organizationId: ORG, customerId: "c100", marketingOptIn: true, marketingChannels: ["email"], source: "booking", recordedAt: new Date("2027-01-01") })
    const d = deps()
    const r = await queued("c100", "renewal", "renewal-1", renewal)
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("sent")
    const sent = d.email.mock.calls[0]![0] as { html: string; text: string; headers: Record<string, string> }
    expect(sent.html).toContain(">Unsubscribe</a>")
    expect(sent.html).not.toContain("Reply to stop these emails")
    expect(sent.text).toMatch(/Unsubscribe: https:\/\/www\.trailheadirrigation\.com\/unsubscribe\?token=/)
    expect(sent.headers["List-Unsubscribe"]).toContain("/api/unsubscribe?token=")
    expect(sent.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click")
  })

  it("sends a receipt with no unsubscribe link and no list headers", async () => {
    const d = deps()
    const r = await queued("c100", "receipt", "receipt-1", { ...renewal, amount: 145, serviceName: "repair", address: "412 Ash St", paidOn: "2027-05-05", card: "Visa ending 4242", nextLine: "", receiptUrl: null })
    expect(await sendMessageRow(db, r.id, { deps: d })).toBe("sent")
    const sent = d.email.mock.calls[0]![0] as { html: string; headers?: unknown }
    expect(sent.html).not.toContain("Unsubscribe")
    expect(sent.headers).toBeUndefined()
  })
})
