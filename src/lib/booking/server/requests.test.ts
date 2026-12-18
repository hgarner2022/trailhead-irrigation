// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { and, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { callApi } from "@/api/core/call"
import { makeCtx } from "@/api/core/context"
import { resetPublicRate } from "@/api/core/public-rate"
import { apiDb, ctxFor, ORG, owner } from "@/api/test-helpers"
import { requestsCreate, requestsGet } from "@/api/v1/requests/handlers"
import { requestsPhotos } from "@/api/v1/photos/request-handlers"
import type { BookRequest, RequestSend } from "@/app/(booking)/booking/_screens/booking-form-types"
import { givenConsent } from "@/lib/consent/given"
import { requestDataOf } from "@/lib/admin/requests-quotes"
import { readPhotoGrant } from "@/lib/messaging/tokens"
import { addBookingPhoto, GENERIC, makeBooking, makeRequest, requestInputOf } from "./actions"

// "Send to Ryan" from the live booking form: a service we quote, a Season Pass with no open day (both `requests.create`) and one service with no open day (`bookings.create` with no day).
// Each is one request and nothing else, made once for a double press, held to the anonymous limits and the booking form's flag, with its photos as request photos, and read properly by the office.

const { blobFiles } = vi.hoisted(() => ({ blobFiles: new Map<string, { size: number; contentType: string }>() }))
vi.mock("@vercel/blob", () => ({
  head: async (key: string) => {
    const f = blobFiles.get(key)
    if (!f) throw new Error("not found")
    return f
  },
  del: async (key: string) => void blobFiles.delete(key),
  get: async () => null,
}))
const { reachable } = vi.hoisted(() => ({ reachable: vi.fn() }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

let db: TestDb
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  vi.stubEnv("API_KEY_PEPPER", "test-pepper")
  db = await apiDb()
})
afterAll(() => db.close())
beforeEach(() => {
  resetPublicRate()
  reachable.mockResolvedValue(true)
  vi.stubEnv("APP_BOOKING_FORM", "on")
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "")
})

// each test an hour and a half after the one before, so the hourly limits count only its own requests
let hour = 0
const visitor = (ip = "203.0.113.120") => makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"] }, { now: new Date(Date.parse("2027-04-20T15:00:00Z") + hour * 5_400_000), clientIp: ip })
beforeEach(() => void hour++)

const quote = (over: Partial<RequestSend> = {}): RequestSend => ({
  serviceKey: "lights", serviceName: "Christmas lights", street: "77 Powers Ln", zip: "80516", city: "Erie", firstName: "Tom", lastName: "Quoted", email: "tom.quoted@example.com", phone: "(303) 555-0190", channel: "both", words: "The roofline, two stories.", ...over,
})
const counts = async () => ({ customers: (await db.select().from(s.customer)).length, jobs: (await db.select().from(s.job)).length, visits: (await db.select().from(s.visit)).length, messages: (await db.select().from(s.messageLog)).length })
const requestsBy = (email: string) => db.select().from(s.request).where(eq(s.request.email, email))

describe("Send to Ryan for a service we quote", () => {
  it("is one request and nothing else: no customer, job, visit or message; the office gets one Home row; a double press answers the same request", async () => {
    const before = await counts()
    await expect(makeRequest(visitor(), quote(), "send-key-quote-1")).resolves.toEqual({ ok: true })
    await expect(makeRequest(visitor(), quote(), "send-key-quote-1")).resolves.toEqual({ ok: true })
    const rows = await requestsBy("tom.quoted@example.com")
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ firstName: "Tom", lastName: "Quoted", serviceKey: "lights", serviceName: "Christmas lights", source: "booking-quote", street: "77 Powers Ln", town: "Erie", zip: "80516", contact: "both", words: "The roofline, two stories.", customerId: null, becameJobId: null })
    expect(await db.select().from(s.adminAlert).where(and(eq(s.adminAlert.kind, "quote-request"), eq(s.adminAlert.key, rows[0]!.id)))).toHaveLength(1)
    expect(await counts()).toEqual(before)
  })

  it("is held to the anonymous limits: a mail server for the email and three an hour per email and per address, each refusal a sentence", async () => {
    reachable.mockResolvedValueOnce(false)
    await expect(makeRequest(visitor(), quote({ email: "nomail@example.com" }), "send-key-mx-1")).resolves.toEqual({ ok: false, message: "We can't find that email's mail server. Check the spelling." })
    for (let i = 0; i < 3; i++) await expect(makeRequest(visitor(`203.0.113.${130 + i}`), quote({ email: "cap.quote@example.com", street: `${i + 1} Cap Ct` }), `send-key-cap-${i}`)).resolves.toEqual({ ok: true })
    await expect(makeRequest(visitor("203.0.113.140"), quote({ email: "cap.quote@example.com", street: "9 Cap Ct" }), "send-key-cap-9")).resolves.toEqual({ ok: false, message: "Too many requests from this email in the last hour. Try again later or call us." })
    for (let i = 0; i < 3; i++) await expect(makeRequest(visitor(`203.0.113.${150 + i}`), quote({ email: `addr${i}@example.com`, street: "5 Same St" }), `send-key-addr-${i}`)).resolves.toEqual({ ok: true })
    await expect(makeRequest(visitor("203.0.113.160"), quote({ email: "addr9@example.com", street: "5 Same St" }), "send-key-addr-9")).resolves.toEqual({ ok: false, message: "Too many requests for this address in the last hour. Try again later or call us." })
  })

  it("is refused while the booking form is off; the contact form's requests are not held to it", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "")
    await expect(callApi(visitor(), requestsCreate, requestInputOf(quote({ email: "off.form@example.com" }), "send-key-off-1"))).rejects.toMatchObject({ code: "not_found" })
    await expect(makeRequest(visitor(), quote({ email: "off.form@example.com" }), "send-key-off-1")).resolves.toEqual({ ok: false, message: GENERIC })
    expect(await requestsBy("off.form@example.com")).toHaveLength(0)
    await expect(callApi(visitor(), requestsCreate, { firstName: "Gwen", email: "contact.form@example.com", source: "contact-form", words: "A question." })).resolves.toMatchObject({ received: true })
  })

  it("answers an upload grant for the request when photos are coming and the store is set up; the photos land as request photos the office reads", async () => {
    await expect(makeRequest(visitor(), quote({ email: "photo.none@example.com", street: "1 Photo Rd" }), "send-key-photo-0", true)).resolves.toEqual({ ok: true })
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token")
    const made = await makeRequest(visitor(), quote({ email: "photo.quote@example.com", street: "2 Photo Rd" }), "send-key-photo-1", true)
    expect(made).toEqual({ ok: true, photoGrant: expect.stringMatching(/^request\./) })
    const grant = (made as { photoGrant: string }).photoGrant
    const requestId = readPhotoGrant(grant, visitor().now)!.id
    blobFiles.set(`request-photos/${requestId}/roof.jpg`, { size: 2000, contentType: "image/jpeg" })
    await expect(addBookingPhoto(visitor(), grant, `request-photos/${requestId}/roof.jpg`)).resolves.toEqual({ ok: true })
    expect(await db.select().from(s.requestPhoto).where(eq(s.requestPhoto.requestId, requestId))).toHaveLength(1)
    expect(await db.select().from(s.photo).where(eq(s.photo.blobKey, `request-photos/${requestId}/roof.jpg`))).toHaveLength(0)

    // the office's request page: who, the service, what they wrote and the photo, through the one translator
    const office = ctxFor(db, owner)
    const out = await callApi(office, requestsGet, { id: requestId })
    const photos = (await callApi(office, requestsPhotos, { id: requestId })).data
    expect(requestDataOf(out, { photos })).toMatchObject({ first: "Tom", source: "booking-quote", service: "Christmas lights", words: "The roofline, two stories.", street: "2 Photo Rd", town: "Erie", email: "photo.quote@example.com", photos: [expect.objectContaining({ id: expect.any(String) })] })
  })
})

describe("Send to Ryan when no day is open", () => {
  const booking = (over: Partial<BookRequest> = {}): BookRequest => ({
    serviceKey: "turn-on-8", zones: 8, street: "40 Full Ct", zip: "80516", city: "Erie", firstName: "Nia", lastName: "Noday", email: "nia.noday@example.com", phone: "(303) 555-0191",
    channel: "text", mustBeHome: false, controller: "", note: "Gate on the left.\n\nWhen would suit you? Any weekday morning.", card: null, consent: givenConsent("booking", "2027-04-20T15:00:00Z", { pass: false }), ...over,
  })

  it("one service: a booking with no day becomes one request naming the service, with what the customer wrote; refused while a day is open", async () => {
    // with days open, leaving the day out is refused (in the generic line): the form only sends it when the calendar had nothing
    await expect(makeBooking(visitor(), booking({ email: "open.days@example.com", street: "41 Full Ct" }), "send-key-noday-0", null)).resolves.toEqual({ ok: false, message: GENERIC })
    const crew = (await db.select().from(s.person)).map((r) => ({ id: r.id, active: r.active }))
    await db.update(s.person).set({ active: false })
    try {
      const before = await counts()
      await expect(makeBooking(visitor(), booking(), "send-key-noday-1", null)).resolves.toEqual({ ok: true })
      await expect(makeBooking(visitor(), booking(), "send-key-noday-1", null)).resolves.toEqual({ ok: true })
      const rows = await requestsBy("nia.noday@example.com")
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ serviceKey: "turn-on-8", serviceName: expect.stringMatching(/^Spring turn-on/), source: "booking-quote", contact: "text", words: "Gate on the left.\n\nWhen would suit you? Any weekday morning.", customerId: null })
      expect(await counts()).toEqual(before)
    } finally {
      for (const r of crew) await db.update(s.person).set({ active: r.active }).where(eq(s.person.id, r.id))
    }
  })

  it("a Season Pass: one request named Season Pass, with no service key", async () => {
    const before = await counts()
    await expect(makeRequest(visitor(), quote({ serviceKey: undefined, serviceName: "Season Pass 2027", email: "pass.noday@example.com", street: "42 Full Ct", words: "When would suit you? Late April." }), "send-key-passnoday-1")).resolves.toEqual({ ok: true })
    expect(await requestsBy("pass.noday@example.com")).toEqual([expect.objectContaining({ serviceKey: null, serviceName: "Season Pass 2027", source: "booking-quote", words: "When would suit you? Late April." })])
    expect(await counts()).toEqual(before)
  })
})
