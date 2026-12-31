// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { raiseReplyAlert, markConversationRead } from "@/lib/messaging/conversations"
import { callApi } from "../core/call"
import { adminKey, apiDb, ctxFor, ORG, tech, writeKey } from "../test-helpers"
import { visitsCreate } from "./visits/office"
import { visitsMarkClosed } from "./visits/money"
import { paymentsRecord, paymentsRefund } from "./payments/handlers"
import { peopleDeactivate, peopleUpdateMe } from "./people/handlers"

// Small data fixes from the Dec 30 bug hunts, each as the report found it.

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
})
afterAll(() => db.close())
const as = () => ctxFor(db, adminKey, "2027-05-07T20:00:00Z")

describe("small data fixes", () => {
  it("takes no money on a canceled visit", async () => {
    const v = await callApi(ctxFor(db, writeKey, "2027-05-07T20:00:00Z"), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-10", price: 145, confirm: true })
    await db.update(s.visit).set({ status: "cancelled" }).where(eq(s.visit.id, v.id))
    await expect(callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 100, method: "cash" })).rejects.toMatchObject({ code: "unprocessable" })
  })

  it("two hand refunds at the same moment never return more than was paid", async () => {
    const v = await callApi(ctxFor(db, writeKey, "2027-05-07T20:00:00Z"), visitsCreate, { customerId: "c100", kind: "repair", scheduledOn: "2027-05-11", price: 145, confirm: true })
    await callApi(as(), visitsMarkClosed, { id: v.id })
    const paid = await callApi(as(), paymentsRecord, { jobId: v.jobId, visitId: v.id, amount: 145, method: "check" })
    await Promise.allSettled([callApi(as(), paymentsRefund, { paymentId: paid.id, amount: 100 }), callApi(as(), paymentsRefund, { paymentId: paid.id, amount: 90 })])
    const rows = await db.select().from(s.charge).where(eq(s.charge.refundsPaymentId, paid.id))
    expect(-rows.reduce((t, r) => t + r.amount, 0)).toBeLessThanOrEqual(145)
  })

  it("a text thread read once the number is a customer's clears the unknown number's Home row", async () => {
    await db.update(s.customer).set({ phone: "+13035550188" }).where(eq(s.customer.id, "c100"))
    await raiseReplyAlert(db, ORG, "phone:+13035550188", "303 texted: hi", new Date())
    await markConversationRead(db, ORG, { customerId: "c100" }, "owner@example.com", new Date())
    const [row] = await db.select().from(s.adminAlert).where(and(eq(s.adminAlert.kind, "text-reply"), eq(s.adminAlert.key, "phone:+13035550188")))
    expect(row!.resolvedAt).not.toBeNull()
  })

  it("a removed person's waiting request leaves Home", async () => {
    await db.insert(s.person).values({ id: "person_gone", organizationId: ORG, name: "Old Name", initials: "ON", email: "gone.soon@example.com", role: "tech" })
    await db.insert(s.timeOff).values({ organizationId: ORG, personId: "person_gone", fromDay: "2027-06-01", toDay: "2027-06-01", createdBy: "x", status: "pending", requestId: "tor_x" })
    await db.insert(s.adminAlert).values({ organizationId: ORG, kind: "time-off-request", key: "tor_x", message: "asks" })
    await callApi(as(), peopleDeactivate, { id: "person_gone" })
    expect((await db.select().from(s.adminAlert).where(eq(s.adminAlert.key, "tor_x")))[0]!.resolvedAt).not.toBeNull()
  })

  it("a name changed on Profile changes the initials with it", async () => {
    await db.insert(s.person).values({ id: "person_me", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech" })
    expect((await callApi(ctxFor(db, tech, "2027-05-07T20:00:00Z"), peopleUpdateMe, { name: "Nora Park" })).initials).toBe("NP")
  })
})
