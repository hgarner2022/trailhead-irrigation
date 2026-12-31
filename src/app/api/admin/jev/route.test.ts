// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const { ctxFromSession, callApi } = vi.hoisted(() => ({ ctxFromSession: vi.fn(), callApi: vi.fn() }))
vi.mock("@/lib/admin/api-ctx", () => ({ ctxFromSession }))
vi.mock("@/api/core/call", () => ({ callApi }))

import { ApiError } from "@/api/core/errors"
import { POST } from "./route"

const post = (body: string) => POST(new Request("https://site.test/api/admin/jev", { method: "POST", body }))
const person = (type: string) => ({ principal: { kind: "person", type } })

beforeEach(() => {
  vi.stubEnv("APP_JEV", "on")
  vi.stubEnv("AI_GATEWAY_API_KEY", "vck_pretend")
  vi.stubEnv("VERCEL", "")
  vi.stubEnv("VERCEL_OIDC_TOKEN", "")
  ctxFromSession.mockReset().mockResolvedValue(person("admin"))
  callApi.mockReset().mockResolvedValue({ pick: null })
})

describe("POST /api/admin/jev", () => {
  it.each([["", "vck_pretend"], ["on", ""]])("is not found with APP_JEV %j and key %j, before the session is read", async (flag, key) => {
    vi.stubEnv("APP_JEV", flag)
    vi.stubEnv("AI_GATEWAY_API_KEY", key)
    expect((await post("{}")).status).toBe(404)
    expect(ctxFromSession).not.toHaveBeenCalled()
  })
  it("refuses a customer and a visitor who is not signed in", async () => {
    ctxFromSession.mockResolvedValue(person("customer"))
    expect((await post('{"ask":"time"}')).status).toBe(403)
    ctxFromSession.mockRejectedValue(new ApiError("unauthorized", "Sign in to continue"))
    expect((await post('{"ask":"time"}')).status).toBe(401)
    expect(callApi).not.toHaveBeenCalled()
  })
  it("answers the two questions, and refuses anything else with no words", async () => {
    expect(await (await post('{"ask":"time","serviceKey":"repair","town":"Erie"}')).json()).toEqual({ pick: null })
    expect(callApi).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ name: "jev.pickTime" }), { serviceKey: "repair", town: "Erie" })
    await post('{"ask":"days","visitIds":["v1"]}')
    expect(callApi).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ name: "jev.pickDays" }), { visitIds: ["v1"] })
    const bad = await post('{"ask":"move"}')
    expect([bad.status, await bad.text()]).toEqual([422, ""])
    expect((await post("not json")).status).toBe(422)
  })
})
