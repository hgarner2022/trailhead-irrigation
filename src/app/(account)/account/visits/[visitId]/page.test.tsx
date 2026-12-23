// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { apiDb, ctxFor, customerPerson, owner, writeKey } from "@/api/test-helpers"
import { callApi } from "@/api/core/call"
import { customersCreate } from "@/api/v1/customers/handlers"
import { jobsCancel } from "@/api/v1/jobs/cancel"
import { visitsCreate } from "@/api/v1/visits/office"
import type { TestDb } from "@/db/test-db"
import { signVisitLink } from "@/lib/messaging/tokens"

// Who a visit's page opens as: the link in a text against whoever is signed in on that phone. Real handlers on a seeded database; only the session is pretend.
const state = vi.hoisted(() => ({ db: null as unknown, principal: null as unknown }))
vi.mock("@/db", () => ({ db: () => state.db }))
vi.mock("@/auth", () => ({ auth: async () => (state.principal ? { principal: state.principal } : null), signOut: async () => undefined }))
vi.mock("next/navigation", () => ({
  redirect: (to: string) => { throw new Error(`redirect:${to}`) },
  notFound: () => { throw new Error("not-found") },
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }),
  usePathname: () => "/account",
}))

import VisitPage from "./page"
import { photoContexts } from "@/app/api/photos/contexts"

let db: TestDb
let dana: string
let eve: string
let visitId: string
let jobId: string
const LINK_ONLY = "See your Trailhead account"
const office = () => ctxFor(db, writeKey, new Date().toISOString())
const page = async (id: string, t?: string) => renderToStaticMarkup(await VisitPage({ params: Promise.resolve({ visitId: id }), searchParams: Promise.resolve(t ? { t } : {}) }))
const book = (customerId: string) => callApi(office(), visitsCreate, { customerId, kind: "repair", scheduledOn: new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10), price: 145, confirm: true })

beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  db = await apiDb()
  state.db = db
  const make = async (firstName: string, address: string) => (await callApi(office(), customersCreate, { firstName, lastName: "Tester", email: `${firstName.toLowerCase()}@example.com`, property: { address, town: "Erie" } })).id
  dana = await make("Dana", "12 Cottonwood Way")
  eve = await make("Eve", "99 Pine Ct")
  const v = await book(dana)
  visitId = v.id
  jobId = v.jobId
})
afterAll(() => db.close())
beforeEach(() => { state.principal = null })

describe("a text's link to a visit", () => {
  it("opens the visit with no session", async () => {
    const html = await page(visitId, signVisitLink(visitId, dana))
    expect(html).toContain("12 Cottonwood Way")
    expect(html).toContain(LINK_ONLY)
  })
  it("opens the visit when the phone is signed in as another customer, or as staff who are no customer", async () => {
    for (const who of [customerPerson(eve, "eve@example.com"), owner]) {
      state.principal = who
      const html = await page(visitId, signVisitLink(visitId, dana))
      expect(html).toContain("12 Cottonwood Way")
      expect(html).toContain(LINK_ONLY)
      expect(html).not.toContain("99 Pine Ct")
    }
  })
  it("keeps the whole account for the visit's own customer", async () => {
    state.principal = customerPerson(dana, "dana@example.com")
    const html = await page(visitId, signVisitLink(visitId, dana))
    expect(html).toContain("12 Cottonwood Way")
    expect(html).not.toContain(LINK_ONLY)
  })
  it("counts for nothing when it is wrong, expired or another visit's: the session decides, or sign-in", async () => {
    const other = await book(eve)
    const bad = ["junk", signVisitLink(visitId, dana, new Date(Date.now() - 31 * 86_400_000)), signVisitLink(other.id, eve), signVisitLink(visitId, eve)]
    for (const t of bad) {
      state.principal = null
      await expect(page(visitId, t)).rejects.toThrow("redirect:/account/sign-in")
      state.principal = customerPerson(eve, "eve@example.com")
      await expect(page(visitId, t)).rejects.toThrow("not-found")
      state.principal = customerPerson(dana, "dana@example.com")
      expect(await page(visitId, t)).toContain("12 Cottonwood Way")
    }
  })
  it("reads photos by the same rule: a good link wins over the session, a bad one falls back to it", async () => {
    state.principal = customerPerson(eve, "eve@example.com")
    const good = await photoContexts(visitId, signVisitLink(visitId, dana))
    expect(good.map((c) => c.principal)).toEqual([expect.objectContaining({ customerId: dana, onlyVisitId: visitId })])
    const bad = await photoContexts(visitId, "junk")
    expect(bad.length).toBeGreaterThan(0)
    for (const c of bad) expect(c.principal).toMatchObject({ customerId: eve })
    state.principal = null
    expect(await photoContexts(visitId, "junk")).toEqual([])
  })
  it("still opens once the office has canceled the job, signed in as somebody else or not at all", async () => {
    await callApi(office(), jobsCancel, { id: jobId })
    for (const who of [null, customerPerson(eve, "eve@example.com")]) {
      state.principal = who
      const html = await page(visitId, signVisitLink(visitId, dana))
      expect(html).toContain("12 Cottonwood Way")
      expect(html).toMatch(/Canceled/)
    }
  })
})
