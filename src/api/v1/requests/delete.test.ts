// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "../../core/call"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, ctxFor, owner } from "../../test-helpers"
import { quotesCreate, quotesSend, quotesUpdateLines } from "../quotes/handlers"
import { quotesDelete } from "../quotes/delete"
import { requestsDelete } from "./delete"
import { requestsCreate, requestsSendQuote } from "./handlers"

const { reachable } = vi.hoisted(() => ({ reachable: vi.fn() }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
const NOW = "2027-05-07T20:00:00Z"
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())
beforeEach(() => {
  resetPublicRate()
  reachable.mockResolvedValue(true)
})

const staff = () => ctxFor(db, owner, NOW)
let n = 0
const newRequest = async () => {
  n++
  return (await callApi(staff(), requestsCreate, { firstName: "Spam", lastName: `Sender${n}`, email: `spam${n}@example.com`, contact: "both", street: `${n} Spruce Ct`, town: "Louisville", zip: "80027", serviceName: "Christmas lights", words: "x", source: "contact-form" })).id
}
const requestRow = async (id: string) => (await db.select().from(s.request).where(eq(s.request.id, id)))[0]
const quoteRow = async (id: string) => (await db.select().from(s.quote).where(eq(s.quote.id, id)))[0]

describe("requests.delete", () => {
  it("deletes a request that became nothing, with one change-log line", async () => {
    const id = await newRequest()
    await callApi(staff(), requestsDelete, { id })
    expect(await requestRow(id)).toBeUndefined()
    const lines = await db.select().from(s.settingsChange).where(eq(s.settingsChange.field, `Spam Sender${n} request`))
    expect(lines).toHaveLength(1)
  })

  it("keeps a request that became a quote", async () => {
    const id = await newRequest()
    await callApi(staff(), requestsSendQuote, { id })
    await expect(callApi(staff(), requestsDelete, { id })).rejects.toThrow("Made into a quote")
    expect(await requestRow(id)).toBeDefined()
  })
})

describe("quotes.delete", () => {
  it("deletes an unsent quote and puts its request back on the list", async () => {
    const id = await newRequest()
    const quote = await callApi(staff(), requestsSendQuote, { id })
    await callApi(staff(), quotesDelete, { id: quote.id })
    expect(await quoteRow(quote.id)).toBeUndefined()
    expect((await requestRow(id))!.becameQuoteId).toBeNull()
  })

  it("keeps a quote the customer was sent", async () => {
    const q = await callApi(staff(), quotesCreate, { customerId: "c100", serviceName: "Christmas lights" })
    await callApi(staff(), quotesUpdateLines, { id: q.id, lines: [{ name: "Lights", quantity: 1, unitPrice: 100, taxable: false }] })
    await callApi(staff(), quotesSend, { id: q.id, tell: false })
    await expect(callApi(staff(), quotesDelete, { id: q.id })).rejects.toThrow("Sent to the customer")
    expect(await quoteRow(q.id)).toBeDefined()
  })
})
