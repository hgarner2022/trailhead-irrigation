// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const state = vi.hoisted(() => ({ signedIn: true, person: { photoKey: "person-photos/p1/me.jpg" } as { photoKey: string | null } | null, read: [] as string[], file: true }))
vi.mock("@/lib/admin/api-ctx", () => ({ ctxFromSession: async () => { if (!state.signedIn) throw new Error("no session"); return {} } }))
vi.mock("@/api/v1/people/photo", () => ({ personPhotoFor: async () => state.person }))
vi.mock("@/lib/photos/store", () => ({
  readStoredFile: async (key: string, etag?: string | null) => {
    state.read.push(key)
    if (!state.file) return null
    return etag === "abc" ? { statusCode: 304, blob: { etag: "abc", contentType: "image/jpeg" }, stream: null } : { statusCode: 200, blob: { etag: "abc", contentType: "image/jpeg" }, stream: "bytes" }
  },
}))

import { GET } from "./route"

const get = (headers: Record<string, string> = {}) => GET(new Request("http://localhost/api/people/p1/photo?v=1", { headers }), { params: Promise.resolve({ id: "p1" }) })

beforeEach(() => {
  state.signedIn = true
  state.person = { photoKey: "person-photos/p1/me.jpg" }
  state.read.length = 0
  state.file = true
})

describe("GET /api/people/[id]/photo", () => {
  it("streams the picture to a signed-in member of the team, private, never sniffed", async () => {
    const res = await get()
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/jpeg")
    expect(res.headers.get("cache-control")).toContain("private")
    expect(res.headers.get("x-content-type-options")).toBe("nosniff")
    expect(state.read).toEqual(["person-photos/p1/me.jpg"])
  })
  it("answers 304 for the copy the browser holds", async () => {
    expect((await get({ "if-none-match": "abc" })).status).toBe(304)
  })
  it("is one plain 404 for a signed-out browser, a caller the rule refuses, a person with no picture and a file the store lost; the store is not asked unless the caller may read", async () => {
    state.signedIn = false
    expect((await get()).status).toBe(404)
    state.signedIn = true
    state.person = null
    expect((await get()).status).toBe(404)
    state.person = { photoKey: null }
    expect((await get()).status).toBe(404)
    expect(state.read).toEqual([])
    state.person = { photoKey: "person-photos/p1/me.jpg" }
    state.file = false
    expect((await get()).status).toBe(404)
  })
})
