// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { today } from "@/api/v1/shared"
import { requestsCreate } from "@/api/v1/requests/handlers"
import { quotesCreate } from "@/api/v1/quotes/handlers"
import { visitsCreate } from "@/api/v1/visits/office"
import { visitsMarkClosed } from "@/api/v1/visits/money"
import { invoicesSend } from "@/api/v1/invoices/handlers"
import { apiDb, ctxFor, ORG, owner } from "@/api/test-helpers"

// The browser tab of every live record page is the record's own, from the server too: a fixed "Job" came back over the record's name after each action.
const state = vi.hoisted(() => ({ db: null as unknown }))
vi.mock("@/lib/auth/guard", () => ({ requireAdmin: async () => (await import("@/api/test-helpers")).owner }))
vi.mock("@/lib/admin/api-ctx", async () => {
  const helpers = await import("@/api/test-helpers")
  return { ctxFromSession: async () => helpers.ctxFor(state.db as never, helpers.owner) }
})

import * as job from "./jobs/[id]/page"
import * as invoice from "./invoices/[id]/page"
import * as customer from "./customers/[id]/page"
import * as quote from "./quotes/[id]/page"
import * as request from "./requests/[id]/page"

let db: TestDb
let customerId: string
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  state.db = db = await apiDb()
  const [c] = await db.insert(s.customer).values({ organizationId: ORG, firstName: "Nora", lastName: "Pell", email: "nora@example.com", phone: "+13035550188" }).returning()
  customerId = c!.id
  await db.insert(s.property).values({ organizationId: ORG, customerId, address: "14 Aspen Way", town: "Erie" })
})
afterAll(() => {
  vi.unstubAllEnvs()
  return db.close()
})

const tab = async (page: { generateMetadata: (p: { params: Promise<{ id: string }> }) => Promise<{ title?: unknown }> }, id: string) => (await page.generateMetadata({ params: Promise.resolve({ id }) })).title

describe("a live record page's tab", () => {
  it("a job and its invoice", async () => {
    const made = await callApi(ctxFor(db, owner), visitsCreate, { customerId, serviceKey: "repair", price: 145 })
    expect(await tab(job, made.jobId)).toEqual({ absolute: "Sprinkler repair for Nora Pell · Trailhead admin" })
    await db.update(s.visit).set({ status: "scheduled", scheduledOn: today(ctxFor(db, owner)) }).where(eq(s.visit.id, made.id))
    await callApi(ctxFor(db, owner), visitsMarkClosed, { id: made.id })
    const sent = await callApi(ctxFor(db, owner), invoicesSend, { jobId: made.jobId })
    expect(await tab(invoice, sent.id)).toEqual({ absolute: `${sent.number} · Sprinkler repair for Nora Pell · Trailhead admin` })
  })
  it("a customer and a quote", async () => {
    expect(await tab(customer, customerId)).toEqual({ absolute: "Nora Pell · Customer · Trailhead admin" })
    const q = await callApi(ctxFor(db, owner), quotesCreate, { customerId, serviceName: "Christmas lights" })
    expect(await tab(quote, q.id)).toEqual({ absolute: `${q.number} · Christmas lights for Nora Pell · Trailhead admin` })
  })
  it("a request", async () => {
    const r = await callApi(ctxFor(db, owner), requestsCreate, { firstName: "Rosa", lastName: "Delgado", email: "rosa@example.com", phone: "3035550199", contact: "both", street: "200 Spruce Ct", town: "Louisville", zip: "80027", serviceName: "Christmas lights", words: "The roofline.", source: "contact-form" })
    expect(await tab(request, r.id)).toEqual({ absolute: "Request from Rosa Delgado · Christmas lights · Trailhead admin" })
  })
  it("keeps the plain word for a record that is not there", async () => {
    expect(await tab(job, "nope")).toBe("Job")
    expect(await tab(quote, "nope")).toBe("Quote")
    expect(await tab(customer, "nope")).toBe("Customer")
  })
})
