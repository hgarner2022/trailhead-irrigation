// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import * as s from "@/db/schema"
import type { TestDb } from "@/db/test-db"
import { apiDb } from "@/api/test-helpers"
import { twilioSignature } from "@/lib/messaging/twilio"

const holder = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock("@/db", () => ({ db: () => holder.db }))

import { POST } from "./route"

const TOKEN = "test-auth-token"
const URL_ = "https://trail.test/api/webhooks/twilio"
let db: TestDb
beforeAll(async () => {
  db = await apiDb()
  holder.db = db
})
afterAll(() => db.close())
beforeEach(() => {
  vi.stubEnv("TWILIO_ACCOUNT_SID", "ACtest")
  vi.stubEnv("TWILIO_AUTH_TOKEN", TOKEN)
  vi.stubEnv("TWILIO_FROM", "+13035550000")
  vi.stubEnv("APP_URL", "https://trail.test")
})

const post = (params: Record<string, string>, signed = true) =>
  POST(new Request(URL_, { method: "POST", headers: signed ? { "x-twilio-signature": twilioSignature(URL_, params, TOKEN) } : {}, body: new URLSearchParams(params) }))
const stored = () => db.select().from(s.inboundMessage)

describe("POST /api/webhooks/twilio (inbound)", () => {
  it("refuses an unsigned or wrongly signed text and stores nothing", async () => {
    expect((await post({ From: "+13035550142", Body: "hi", MessageSid: "SMr1" }, false)).status).toBe(403)
    expect((await POST(new Request(URL_, { method: "POST", headers: { "x-twilio-signature": "nope" }, body: new URLSearchParams({ From: "+1", Body: "x" }) }))).status).toBe(403)
    expect(await stored()).toHaveLength(0)
  })

  it("answers 503 while Twilio is not configured", async () => {
    vi.stubEnv("TWILIO_AUTH_TOKEN", "")
    expect((await post({ From: "+13035550142", Body: "hi", MessageSid: "SMr2" })).status).toBe(503)
  })

  it("stores a signed text, answers an empty 200, and stores a duplicate once", async () => {
    const params = { From: "+13035550142", Body: "Running late", MessageSid: "SMr3", NumMedia: "0" }
    const first = await post(params)
    expect(first.status).toBe(200)
    expect(await first.text()).toBe('<?xml version="1.0" encoding="UTF-8"?><Response/>')
    expect((await post(params)).status).toBe(200)
    expect(await stored()).toHaveLength(1)
  })

  it("answers 200 and stores nothing for a payload with no sender", async () => {
    expect((await post({ Body: "who am I" })).status).toBe(200)
    expect(await stored()).toHaveLength(1)
  })
})
