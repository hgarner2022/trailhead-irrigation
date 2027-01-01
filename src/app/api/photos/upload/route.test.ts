// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const state = vi.hoisted(() => ({ asked: [] as { pathname: string; payload: string | null }[], allow: true, contexts: [] as unknown[] }))
vi.mock("@vercel/blob/client", () => ({
  handleUpload: async ({ body, onBeforeGenerateToken }: { body: { payload: { pathname: string; clientPayload: string | null } }; onBeforeGenerateToken: (p: string, c: string | null) => Promise<unknown> }) => {
    const options = await onBeforeGenerateToken(body.payload.pathname, body.payload.clientPayload)
    return { type: "blob.generate-client-token", clientToken: "stand-in", options }
  },
}))
vi.mock("@/api/v1/photos/authorize", async () => {
  const { ApiError } = await import("@/api/core/errors")
  return { authorizeUpload: async (_contexts: unknown[], visitId: string) => { state.asked.push({ pathname: visitId, payload: null }); if (!state.allow) throw new ApiError("forbidden", "Photos are for the person who had the visit") } }
})
vi.mock("../contexts", () => ({ photoContexts: async () => state.contexts }))
const grants = vi.hoisted(() => ({ asked: [] as string[], target: { kind: "request", id: "r1" } as { kind: "visit" | "request"; id: string } | null, requests: [] as string[] }))
vi.mock("@/api/v1/photos/request-photos", async () => {
  const { ApiError } = await import("@/api/core/errors")
  return {
    grantRoom: async (_ctx: unknown, grant: string) => { grants.asked.push(grant); if (!grants.target) throw new ApiError("forbidden", "That upload link is not valid any more"); return grants.target },
    authorizeRequestUpload: async (_contexts: unknown[], requestId: string) => { grants.requests.push(requestId); if (!state.allow) throw new ApiError("not_found", "Request not found") },
  }
})
const people = vi.hoisted(() => ({ asked: [] as string[], signedIn: true }))
vi.mock("@/lib/admin/api-ctx", () => ({
  ctxForCheckout: async () => ({ clientIp: "203.0.113.1", now: new Date() }),
  ctxFromSession: async () => { if (!people.signedIn) throw new Error("no session"); return { who: "signed-in" } },
}))
vi.mock("@/api/v1/people/photo", async () => {
  const { ApiError } = await import("@/api/core/errors")
  return { personForPhoto: async (_ctx: unknown, id: string) => { people.asked.push(id); if (!state.allow) throw new ApiError("not_found", "Person not found") } }
})

import { POST } from "./route"

const post = (pathname: string, clientPayload: unknown) =>
  POST(new Request("http://localhost/api/photos/upload", { method: "POST", body: JSON.stringify({ type: "blob.generate-client-token", payload: { pathname, clientPayload: typeof clientPayload === "string" ? clientPayload : JSON.stringify(clientPayload), multipart: false } }) }))

beforeEach(() => {
  state.asked.length = 0
  state.allow = true
  grants.asked.length = 0
  grants.requests.length = 0
  grants.target = { kind: "request", id: "r1" }
  people.asked.length = 0
  people.signedIn = true
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token")
  vi.stubEnv("APP_BOOKING_FORM", "on")
})

describe("POST /api/photos/upload with a booking's grant", () => {
  it("issues a token only for the folder of the one record the grant names", async () => {
    const res = await post("request-photos/r1/a.jpg", { grant: "request.r1.1.sig" })
    expect(res.status).toBe(200)
    expect(((await res.json()) as { options: { tokenPayload: string } }).options.tokenPayload).toBe(JSON.stringify({ requestId: "r1" }))
    expect((await post("request-photos/r2/a.jpg", { grant: "request.r1.1.sig" })).status).toBe(400)
    grants.target = { kind: "visit", id: "v9" }
    expect((await post("photos/v9/a.jpg", { grant: "visit.v9.1.sig" })).status).toBe(200)
    expect((await post("request-photos/v9/a.jpg", { grant: "visit.v9.1.sig" })).status).toBe(400)
  })
  it("refuses a grant that is not valid, and every grant while online booking is off (before reading it)", async () => {
    grants.target = null
    expect((await post("request-photos/r1/a.jpg", { grant: "forged" })).status).toBe(403)
    vi.stubEnv("APP_BOOKING_FORM", "")
    grants.asked.length = 0
    expect((await post("request-photos/r1/a.jpg", { grant: "request.r1.1.sig" })).status).toBe(404)
    expect(grants.asked).toHaveLength(0)
  })
  it("lets staff add to a request's own folder only, after the request rule admits them", async () => {
    expect((await post("request-photos/r1/a.jpg", { requestId: "r1" })).status).toBe(200)
    expect((await post("request-photos/r2/a.jpg", { requestId: "r1" })).status).toBe(400)
    state.allow = false
    expect((await post("request-photos/r1/a.jpg", { requestId: "r1" })).status).toBe(404)
    expect(grants.requests).toEqual(["r1", "r1"])
  })
})

describe("POST /api/photos/upload", () => {
  it("issues a token for one visit's folder that allows only photo types up to 10 MB with a random suffix", async () => {
    const res = await post("photos/v1/a.jpg", { visitId: "v1" })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { options: Record<string, unknown> }
    expect(body.options).toMatchObject({ maximumSizeInBytes: 10 * 1024 * 1024, addRandomSuffix: true })
    expect(body.options.allowedContentTypes).toEqual(["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp"])
    expect(state.asked).toHaveLength(1)
  })
  it("refuses a path outside the visit's folder before asking anyone", async () => {
    expect((await post("photos/v2/a.jpg", { visitId: "v1" })).status).toBe(400)
    expect((await post("photos/v1/../v2/a.jpg", { visitId: "v1" })).status).toBe(400)
    expect((await post("elsewhere/a.jpg", { visitId: "v1" })).status).toBe(400)
    expect((await post("photos/v1/a.jpg", "not json")).status).toBe(400)
    expect(state.asked).toHaveLength(0)
  })
  it("refuses a caller the photo rules refuse", async () => {
    state.allow = false
    const res = await post("photos/v1/a.jpg", { visitId: "v1" })
    expect(res.status).toBe(403)
    expect(((await res.json()) as { error: string }).error).toContain("person who had the visit")
  })
  it("says photos are not set up while the store has no token", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "")
    const res = await post("photos/v1/a.jpg", { visitId: "v1" })
    expect(res.status).toBe(422)
    expect(((await res.json()) as { error: string }).error).toBe("Photos are not set up yet.")
  })
  it("refuses a body that is not JSON", async () => {
    expect((await POST(new Request("http://localhost/api/photos/upload", { method: "POST", body: "nope" }))).status).toBe(400)
  })
})

describe("POST /api/photos/upload for a staff member's picture", () => {
  it("issues a token for that person's own folder once the people rule admits the signed-in caller", async () => {
    const res = await post("person-photos/person_1/me.jpg", { personId: "person_1" })
    expect(res.status).toBe(200)
    expect(people.asked).toEqual(["person_1"])
    expect((await res.json()).options).toMatchObject({ maximumSizeInBytes: 10 * 1024 * 1024, addRandomSuffix: true, tokenPayload: JSON.stringify({ personId: "person_1" }) })
  })
  it("refuses another folder before asking anyone, a person the rule refuses (a tech naming a colleague), and a caller who is not signed in", async () => {
    expect((await post("person-photos/person_2/me.jpg", { personId: "person_1" })).status).toBe(400)
    expect((await post("photos/visit_1/me.jpg", { personId: "person_1" })).status).toBe(400)
    expect(people.asked).toEqual([])
    state.allow = false
    expect((await post("person-photos/person_1/me.jpg", { personId: "person_1" })).status).toBe(404)
    state.allow = true
    people.signedIn = false
    expect((await post("person-photos/person_1/me.jpg", { personId: "person_1" })).status).toBe(401)
  })
})
