// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import type { PublicPrincipal } from "@/lib/auth/types"
import { MAX_PHOTO_BYTES, MAX_PHOTOS_BY_GRANT, MAX_PHOTOS_PER_REQUEST } from "@/lib/photos/rules"

// Nothing here reaches the real store: the one module that does is mocked.
const blob = vi.hoisted(() => ({ files: new Map<string, { size: number; contentType: string }>(), removed: [] as string[] }))
vi.mock("@vercel/blob", () => ({
  head: async (key: string) => {
    const f = blob.files.get(key)
    if (!f) throw new Error("not found")
    return { size: f.size, contentType: f.contentType }
  },
  del: async (key: string) => { blob.removed.push(key); blob.files.delete(key) },
  get: async () => null,
}))
const { reachable } = vi.hoisted(() => ({ reachable: vi.fn() }))
vi.mock("@/lib/pass/server/create", async (original) => ({ ...(await original<typeof import("@/lib/pass/server/create")>()), emailDomainReachable: reachable }))

import { signPhotoGrant } from "@/lib/messaging/tokens"
import { callApi } from "../../core/call"
import { makeCtx } from "../../core/context"
import { resetPublicRate } from "../../core/public-rate"
import { apiDb, ctxFor, customerPerson, ORG, owner, readKey, tech, writeKey } from "../../test-helpers"
import { requestsCreate, requestsCreateJob, requestsSendQuote } from "../requests/handlers"
import { quotesMarkApproved, quotesSend, quotesUpdateLines } from "../quotes/handlers"
import { loadAdminPhotos } from "./access"
import { photosList, photosListForJob } from "./handlers"
import { bookingsAddPhoto, requestsAddPhoto, requestsPhotos } from "./request-handlers"
import { findReadableRequestPhoto, grantRoom } from "./request-photos"

let db: TestDb
const NOW = "2027-05-07T20:00:00Z"
const visitA = "p1-turn-on"
let customerOfA: string
beforeAll(async () => {
  vi.stubEnv("APP_URL", "https://site.test")
  vi.stubEnv("API_KEY_PEPPER", "test-pepper")
  db = await apiDb()
  await db.insert(s.person).values({ id: "person_rp_tech", organizationId: ORG, name: "Tess Tech", initials: "TT", email: tech.email, role: "tech", createdAt: new Date("2026-01-01T00:00:00Z") })
  const [v] = await db.select().from(s.visit).where(eq(s.visit.id, visitA))
  customerOfA = v!.customerId
  // the tech had this visit, so it is theirs: a request's photo on its job must still never reach them
  await db.update(s.visit).set({ personId: "person_rp_tech", status: "scheduled" }).where(eq(s.visit.id, visitA))
})
afterAll(() => db.close())
beforeEach(() => {
  resetPublicRate()
  reachable.mockResolvedValue(true)
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token")
  vi.stubEnv("APP_BOOKING_FORM", "on")
  blob.removed.length = 0
})

let ip = 0
const visitor = (extra: Partial<PublicPrincipal> = {}) => makeCtx(db, { kind: "public", id: "checkout", organizationId: ORG, scopes: ["checkout"], ...extra }, { now: new Date(NOW), clientIp: `198.51.100.${++ip % 250}` })
const staff = () => ctxFor(db, owner, NOW)
let n = 0
const newRequest = async (over: Record<string, unknown> = {}) => {
  n++
  const made = await callApi(staff(), requestsCreate, { firstName: "Rosa", lastName: "Delgado", phone: `(303) 555-02${10 + n}`, contact: "both", street: `${300 + n} Aspen Ct`, town: "Louisville", zip: "80027", serviceName: "Christmas lights", words: "Roofline.", source: "booking-quote", ...over })
  return made.id
}
const put = (folder: string, over: Partial<{ size: number; contentType: string }> = {}) => {
  const key = `${folder}pic-${++n}.jpg`
  blob.files.set(key, { size: 2_000, contentType: "image/jpeg", ...over })
  return key
}
const grantFor = (kind: "visit" | "request", id: string, now = NOW) => signPhotoGrant({ kind, id }, new Date(now), 30)
const viaGrant = (grant: string, key: string) => callApi(visitor(), bookingsAddPhoto, { grant, blobKey: key })

describe("the upload grant", () => {
  it("adds a photo to the one request it names, as the customer's, and never to another request", async () => {
    const mine = await newRequest()
    const theirs = await newRequest()
    const grant = grantFor("request", mine)
    const out = await viaGrant(grant, put(`request-photos/${mine}/`))
    expect(out).toEqual({ id: expect.stringMatching(/^rphoto_/), on: "request" })
    const [row] = await db.select().from(s.requestPhoto).where(eq(s.requestPhoto.id, out.id))
    expect(row).toMatchObject({ requestId: mine, addedBy: "customer", bytes: 2_000, contentType: "image/jpeg" })
    // a key in another request's folder under this grant, and this grant used as if it named the other request, are both refused
    await expect(viaGrant(grant, put(`request-photos/${theirs}/`))).rejects.toMatchObject({ code: "invalid" })
    await expect(viaGrant(grant.replace(mine, theirs), put(`request-photos/${theirs}/`))).rejects.toMatchObject({ code: "forbidden" })
    expect(await db.select().from(s.requestPhoto).where(eq(s.requestPhoto.requestId, theirs))).toHaveLength(0)
  })

  it("is refused when forged, expired, or for a record that is not there (a booking that was never made, or was taken back)", async () => {
    const id = await newRequest()
    await expect(viaGrant(`request.${id}.9999999999.not-the-signature-xxxxxxxxxx`, put(`request-photos/${id}/`))).rejects.toMatchObject({ code: "forbidden" })
    await expect(viaGrant(grantFor("request", id, "2027-05-07T19:00:00Z"), put(`request-photos/${id}/`))).rejects.toMatchObject({ code: "forbidden" })
    await expect(viaGrant(grantFor("visit", "no-such-visit"), put("photos/no-such-visit/"))).rejects.toMatchObject({ code: "forbidden" })
    await expect(grantRoom(visitor(), grantFor("request", "no-such-request"))).rejects.toMatchObject({ code: "forbidden" })
    expect(await db.select().from(s.requestPhoto).where(eq(s.requestPhoto.requestId, id))).toHaveLength(0)
  })

  it("writes a booked visit's photo as the customer's own, marked as sent with the booking, which the customer sees and staff read 'Added when booked'", async () => {
    const out = await viaGrant(grantFor("visit", visitA), put(`photos/${visitA}/`))
    expect(out.on).toBe("visit")
    const [row] = await db.select().from(s.photo).where(eq(s.photo.id, out.id))
    expect(row).toMatchObject({ visitId: visitA, addedBy: "customer", shownToCustomer: true })
    const events = await db.select().from(s.event).where(eq(s.event.visitId, visitA))
    expect(events.find((e) => e.kind === "visit.photo_added" && (e.detail as { photoId?: string }).photoId === out.id)?.detail).toMatchObject({ atBooking: true })
    const seen = await callApi(ctxFor(db, customerPerson(customerOfA), NOW), photosList, { id: visitA })
    expect(seen.data.map((p) => p.id)).toContain(out.id)
    const staffSees = (await loadAdminPhotos(staff())).find((p) => p.id === out.id)
    expect(staffSees).toMatchObject({ byCustomer: true, addedAtBooking: true })
  })

  it("refuses a file over 10 MB or not a photo and removes it from the store", async () => {
    const id = await newRequest()
    const grant = grantFor("request", id)
    const big = put(`request-photos/${id}/`, { size: MAX_PHOTO_BYTES + 1 })
    await expect(viaGrant(grant, big)).rejects.toMatchObject({ code: "invalid", message: "That photo is over 10 MB." })
    const pdf = put(`request-photos/${id}/`, { contentType: "application/pdf" })
    await expect(viaGrant(grant, pdf)).rejects.toMatchObject({ code: "invalid" })
    expect(blob.removed).toEqual([big, pdf])
    await expect(viaGrant(grant, `request-photos/${id}/never-arrived.jpg`)).rejects.toMatchObject({ message: "Upload failed. Try again." })
    expect(await db.select().from(s.requestPhoto).where(eq(s.requestPhoto.requestId, id))).toHaveLength(0)
  })

  it("holds a grant to its own cap, and a request to its cap of 30", async () => {
    const id = await newRequest()
    const grant = grantFor("request", id)
    for (let i = 0; i < MAX_PHOTOS_BY_GRANT; i++) await viaGrant(grant, put(`request-photos/${id}/`))
    await expect(viaGrant(grant, put(`request-photos/${id}/`))).rejects.toMatchObject({ code: "unprocessable" })
    for (let i = MAX_PHOTOS_BY_GRANT; i < MAX_PHOTOS_PER_REQUEST; i++) await callApi(staff(), requestsAddPhoto, { id, blobKey: put(`request-photos/${id}/`) })
    const over = put(`request-photos/${id}/`)
    await expect(callApi(staff(), requestsAddPhoto, { id, blobKey: over })).rejects.toMatchObject({ code: "unprocessable", message: "A request holds up to 30 photos." })
    expect(blob.removed).toContain(over)
  })

  it("is refused to the anonymous caller while online booking is off, before anything is read", async () => {
    vi.stubEnv("APP_BOOKING_FORM", "")
    const id = await newRequest()
    await expect(viaGrant(grantFor("request", id), put(`request-photos/${id}/`))).rejects.toMatchObject({ code: "not_found" })
    expect(await db.select().from(s.requestPhoto).where(eq(s.requestPhoto.requestId, id))).toHaveLength(0)
  })
})

describe("who reads and adds a request's photos", () => {
  it("staff read them; a stranger, a customer and a tech never do, by the API or the serving route", async () => {
    const id = await newRequest()
    const { id: photoId } = await viaGrant(grantFor("request", id), put(`request-photos/${id}/`))
    expect((await callApi(staff(), requestsPhotos, { id })).data).toEqual([expect.objectContaining({ id: photoId, requestId: id, byCustomer: true, url: `/api/photos/${photoId}` })])
    expect((await callApi(ctxFor(db, readKey, NOW), requestsPhotos, { id })).data).toHaveLength(1)
    await expect(callApi(visitor(), requestsPhotos, { id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, tech, NOW), requestsPhotos, { id })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, customerPerson(customerOfA), NOW), requestsPhotos, { id })).rejects.toBeTruthy()
    // the serving route's rule: only staff who read requests; everyone else is the same null (one plain 404)
    expect(await findReadableRequestPhoto(db, photoId, async () => [staff()])).toMatchObject({ id: photoId })
    expect(await findReadableRequestPhoto(db, photoId, async () => [visitor(), ctxFor(db, tech, NOW), ctxFor(db, customerPerson(customerOfA), NOW)])).toBeNull()
    expect(await findReadableRequestPhoto(db, "rphoto_missing", async () => [staff()])).toBeNull()
  })

  it("staff with the write scope add one by hand; a read key, a stranger without a grant and a tech cannot", async () => {
    const id = await newRequest()
    expect(await callApi(ctxFor(db, writeKey, NOW), requestsAddPhoto, { id, blobKey: put(`request-photos/${id}/`) })).toMatchObject({ byCustomer: false })
    await expect(callApi(ctxFor(db, readKey, NOW), requestsAddPhoto, { id, blobKey: put(`request-photos/${id}/`) })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(visitor(), requestsAddPhoto, { id, blobKey: put(`request-photos/${id}/`) })).rejects.toMatchObject({ code: "forbidden" })
    await expect(callApi(ctxFor(db, tech, NOW), requestsAddPhoto, { id, blobKey: put(`request-photos/${id}/`) })).rejects.toMatchObject({ code: "forbidden" })
  })
})

describe("a request's photos on the job it becomes", () => {
  it("Create job: the job reads them through the request (no copy), for staff and never for a tech", async () => {
    const id = await newRequest({ serviceKey: "repair", serviceName: undefined })
    const { id: photoId } = await viaGrant(grantFor("request", id), put(`request-photos/${id}/`))
    const { jobId } = await callApi(staff(), requestsCreateJob, { id })
    const onJob = (await callApi(staff(), photosListForJob, { id: jobId })).data
    expect(onJob).toEqual([expect.objectContaining({ id: photoId, jobId, byCustomer: true, fromRequest: true, addedAtBooking: true, canRemove: false })])
    expect((await loadAdminPhotos(staff())).filter((p) => p.jobId === jobId).map((p) => p.id)).toEqual([photoId])
    expect(await db.select().from(s.photo).where(eq(s.photo.jobId, jobId))).toHaveLength(0)
    // a tech sees no request, so none of its photos, even on a job of theirs
    const [visit] = await db.select().from(s.visit).where(eq(s.visit.jobId, jobId))
    await db.update(s.visit).set({ personId: "person_rp_tech" }).where(eq(s.visit.id, visit!.id))
    expect((await loadAdminPhotos(ctxFor(db, tech, NOW))).some((p) => p.id === photoId)).toBe(false)
    expect((await callApi(ctxFor(db, tech, NOW), photosListForJob, { id: jobId })).data.some((p) => p.id === photoId)).toBe(false)
  })

  it("Send a quote, then approval: the job made from the quote reads them too", async () => {
    const id = await newRequest()
    const { id: photoId } = await viaGrant(grantFor("request", id), put(`request-photos/${id}/`))
    const quote = await callApi(staff(), requestsSendQuote, { id })
    await callApi(staff(), quotesUpdateLines, { id: quote.id, lines: [{ name: "Roofline lights", quantity: 1, unitPrice: 900, taxable: false }] })
    await callApi(staff(), quotesSend, { id: quote.id, tell: false })
    const approved = await callApi(staff(), quotesMarkApproved, { id: quote.id })
    const [job] = await db.select().from(s.job).where(eq(s.job.quoteId, approved.id))
    expect((await callApi(staff(), photosListForJob, { id: job!.id })).data.map((p) => p.id)).toEqual([photoId])
  })
})
