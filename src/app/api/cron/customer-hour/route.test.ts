// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest"
import { readFileSync } from "node:fs"
import { GET } from "./route"

const { customerMessages, drain, upkeepAfterDrain } = vi.hoisted(() => ({ customerMessages: vi.fn(), drain: vi.fn(), upkeepAfterDrain: vi.fn() }))
vi.mock("@/db", () => ({ db: () => ({}) }))
vi.mock("@/lib/queue", () => ({ drain }))
vi.mock("@/lib/queue/handlers", () => ({ handlers: {} }))
vi.mock("@/lib/scheduling/server/daily", () => ({ customerMessages }))
vi.mock("../scheduled-steps", async (original) => ({ ...(await original<typeof import("../scheduled-steps")>()), upkeepAfterDrain }))

afterEach(() => {
  vi.unstubAllEnvs()
  for (const m of [customerMessages, drain, upkeepAfterDrain]) m.mockReset()
})
const call = (auth?: string) => GET(new Request("https://x.test/api/cron/customer-hour", { headers: auth ? { authorization: auth } : {} }))

describe("GET /api/cron/customer-hour", () => {
  it("refuses a call with no secret configured, no header, or a wrong header, and does nothing", async () => {
    expect((await call("Bearer s3cret")).status).toBe(401)
    vi.stubEnv("CRON_SECRET", "s3cret")
    expect((await call()).status).toBe(401)
    expect((await call("Bearer wrong")).status).toBe(401)
    expect(customerMessages).not.toHaveBeenCalled()
    expect(drain).not.toHaveBeenCalled()
  })

  it("queues the timed customer messages, drains, then runs the upkeep steps", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret")
    const order: string[] = []
    customerMessages.mockImplementation(async () => { order.push("messages"); return { dayBefore: 2, dateConfirm: 1 } })
    drain.mockImplementation(async () => { order.push("drain"); return { processed: 3 } })
    upkeepAfterDrain.mockImplementation(async () => { order.push("upkeep"); return { geocoding: 0, deliveryChecked: 4 } })
    const response = await call("Bearer s3cret")
    expect(response.status).toBe(200)
    expect(order).toEqual(["messages", "drain", "upkeep"])
    expect(await response.json()).toEqual({ dayBefore: 2, dateConfirm: 1, geocoding: 0, deliveryChecked: 4, processed: 3 })
  })
})

describe("vercel.json", () => {
  it("has two daily crons: the early office run at 11:00 UTC and the customer hour at 15:00 UTC (9 am Mountain in summer, 8 am in winter)", () => {
    const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] }
    expect(crons).toEqual([
      { path: "/api/cron/daily", schedule: "0 11 * * *" },
      { path: "/api/cron/customer-hour", schedule: "0 15 * * *" },
    ])
  })
})
