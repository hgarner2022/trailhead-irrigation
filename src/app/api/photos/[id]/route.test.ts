// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const state = vi.hoisted(() => ({ photo: null as null | { blobKey: string; contentType: string }, file: null as unknown, linkSeen: null as string | null }))
vi.mock("@/db", () => ({ db: () => ({}) }))
vi.mock("@/api/v1/photos/authorize", () => ({ findReadablePhoto: async (_db: unknown, _id: string, contexts: (v: string) => Promise<unknown>) => { await contexts("v1"); return state.photo } }))
vi.mock("@/lib/photos/store", () => ({ readStoredFile: async () => state.file }))
const rp = vi.hoisted(() => ({ photo: null as null | { blobKey: string; contentType: string }, asked: 0 }))
vi.mock("@/api/v1/photos/request-photos", () => ({ findReadableRequestPhoto: async (_db: unknown, _id: string, contexts: () => Promise<unknown>) => { rp.asked += 1; await contexts(); return rp.photo } }))
const rep = vi.hoisted(() => ({ photo: null as null | { blobKey: string; contentType: string }, asked: [] as unknown[] }))
vi.mock("@/lib/checklist/server/report", () => ({ findReportPhoto: async (_db: unknown, id: string, source: unknown, k: string | null) => { rep.asked.push({ id, source, k }); return rep.photo } }))
vi.mock("../contexts", () => ({ photoContexts: async (_v: string, token?: string | null) => { state.linkSeen = token ?? null; return [] } }))

import { GET } from "./route"

const call = (url = "http://localhost/api/photos/photo_1", headers: Record<string, string> = {}) => GET(new Request(url, { headers }), { params: Promise.resolve({ id: "photo_1" }) })
const stream = () => new Response("bytes").body

beforeEach(() => {
  state.photo = { blobKey: "photos/v1/a.jpg", contentType: "image/jpeg" }
  state.file = { statusCode: 200, stream: stream(), blob: { etag: '"e1"' } }
  state.linkSeen = null
})

describe("GET /api/photos/[id]", () => {
  it("streams the file with its type, never cached by a shared cache and never sniffed", async () => {
    const res = await call()
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/jpeg")
    expect(res.headers.get("cache-control")).toBe("private, no-cache")
    expect(res.headers.get("x-content-type-options")).toBe("nosniff")
    expect(res.headers.get("etag")).toBe('"e1"')
    expect(await res.text()).toBe("bytes")
  })
  it("answers a plain 404 when the rules refuse the caller, and the same for a file the store lacks", async () => {
    state.photo = null
    const refused = await call()
    expect(refused.status).toBe(404)
    expect(await refused.text()).toBe("Not found")
    state.photo = { blobKey: "k", contentType: "image/jpeg" }
    state.file = null
    expect((await call()).status).toBe(404)
  })
  it("answers 304 with no body when the browser's copy is current", async () => {
    state.file = { statusCode: 304, stream: null, blob: { etag: '"e1"' } }
    const res = await call("http://localhost/api/photos/photo_1", { "if-none-match": '"e1"' })
    expect(res.status).toBe(304)
    expect(await res.text()).toBe("")
  })
  it("hands a text link's token to the rules, from the query only", async () => {
    await call("http://localhost/api/photos/photo_1?t=abc.def")
    expect(state.linkSeen).toBe("abc.def")
  })
  it("serves a request's photo by the request rule, with the same headers, never by a text link, and the same plain 404 when refused", async () => {
    const asRequest = (url: string) => GET(new Request(url), { params: Promise.resolve({ id: "rphoto_1" }) })
    rp.photo = { blobKey: "request-photos/r1/a.jpg", contentType: "image/png" }
    const res = await asRequest("http://localhost/api/photos/rphoto_1?t=abc.def")
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/png")
    expect(res.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox")
    expect(state.linkSeen).toBeNull()
    rp.photo = null
    const refused = await asRequest("http://localhost/api/photos/rphoto_1")
    expect(refused.status).toBe(404)
    expect(await refused.text()).toBe("Not found")
  })
  it("serves a report-bound link (the pay page, an invoice or receipt email) only by the report rule, never by the session, and the same plain 404 when refused", async () => {
    rep.asked = []
    rep.photo = { blobKey: "photos/v1/b.jpg", contentType: "image/png" }
    const res = await call("http://localhost/api/photos/photo_1?invoice=inv_1&k=sig")
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/png")
    expect(rep.asked).toEqual([{ id: "photo_1", source: { invoiceId: "inv_1" }, k: "sig" }])
    expect(state.linkSeen).toBeNull()
    await call("http://localhost/api/photos/photo_1?payment=pay_1&k=sig2")
    expect(rep.asked[1]).toEqual({ id: "photo_1", source: { paymentId: "pay_1" }, k: "sig2" })
    rep.photo = null
    const refused = await call("http://localhost/api/photos/photo_1?invoice=inv_1&k=wrong")
    expect(refused.status).toBe(404)
    expect(await refused.text()).toBe("Not found")
  })
})
