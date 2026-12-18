// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { stubStripe } from "@/lib/stripe/test-stripe"
import { callApi } from "../../core/call"
import { adminKey, apiDb, ctxFor, readKey, writeKey } from "../../test-helpers"
import { customersCreate } from "./handlers"
import { customersSendCardUpdateLink } from "./card-link"

// Send card link for any customer: a repair customer with no pass (and no card, or a failed one) gets the same Stripe setup page and the same email a pass holder does.

const { getStripe } = vi.hoisted(() => ({ getStripe: vi.fn() }))
vi.mock("@/lib/stripe/client", async (original) => ({ ...(await original<typeof import("@/lib/stripe/client")>()), getStripe }))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())

let stripe: ReturnType<typeof stubStripe>
beforeEach(() => {
  stripe = stubStripe()
  getStripe.mockReturnValue(stripe.stripe)
})

const newCustomer = (email: string | undefined) => callApi(ctxFor(db, writeKey), customersCreate, { firstName: "Robin", lastName: "Hale", ...(email ? { email } : {}), phone: "9705550142", property: { address: "12 Pine St", town: "Erie" } })
const links = (customerId: string) => db.select().from(s.messageLog).where(and(eq(s.messageLog.customerId, customerId), eq(s.messageLog.kind, "card-failed")))

describe("customers.sendCardUpdateLink", () => {
  it("emails a customer with no pass the same card link the pass path sends, naming the customer on the setup session", async () => {
    const c = await newCustomer("robin.hale@example.com")
    await callApi(ctxFor(db, writeKey), customersSendCardUpdateLink, { id: c.id })
    const params = stripe.calls.sessionCreate.mock.calls[0]![0] as Record<string, unknown>
    expect(params).toMatchObject({ mode: "setup", customer: "cus_new_1", metadata: { purpose: "card-update", customerId: c.id } })
    expect((params.metadata as Record<string, string>).passId).toBeUndefined()
    const rows = await links(c.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ channel: "email", to: "robin.hale@example.com" })
    expect(rows[0]!.subject).toBe("Update the card in your Trailhead account")
    expect(rows[0]!.data).toMatchObject({ visitName: null, amount: null, updateUrl: "https://checkout.stripe.test/c/pay" })
    // each press is its own link
    await callApi(ctxFor(db, writeKey), customersSendCardUpdateLink, { id: c.id })
    expect(await links(c.id)).toHaveLength(2)
  })

  it("refuses a customer with no email, a missing customer and a read-only key", async () => {
    const c = await newCustomer(undefined)
    await expect(callApi(ctxFor(db, adminKey), customersSendCardUpdateLink, { id: c.id })).rejects.toMatchObject({ code: "unprocessable", message: "This customer has no email address" })
    await expect(callApi(ctxFor(db, adminKey), customersSendCardUpdateLink, { id: "no-such-customer" })).rejects.toMatchObject({ code: "not_found" })
    await expect(callApi(ctxFor(db, readKey), customersSendCardUpdateLink, { id: c.id })).rejects.toMatchObject({ code: "forbidden" })
    expect(stripe.calls.sessionCreate).not.toHaveBeenCalled()
  })
})
