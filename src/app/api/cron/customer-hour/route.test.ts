// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest"
import { readFileSync } from "node:fs"
import { GET } from "./route"

const { customerMessages, drain, queueFeedReads, upkeepAfterDrain } = vi.hoisted(() => ({ customerMessages: vi.fn(), drain: vi.fn(), queueFeedReads: vi.fn(), upkeepAfterDrain: vi.fn() }))
vi.mock("@/db", () => ({ db: () => ({}) }))
vi.mock("@/lib/queue", () => ({ drain }))
vi.mock("@/lib/queue/handlers", () => ({ handlers: {} }))
vi.mock("@/lib/scheduling/server/daily", () => ({ customerMessages }))
vi.mock("../scheduled-steps", async (original) => ({ ...(await original<typeof import("../scheduled-steps")>()), queueFeedReads, upkeepAfterDrain }))

afterEach(() => {
  vi.unstubAllEnvs()
  for (const m of [customerMessages, drain, queueFeedReads, upkeepAfterDrain]) m.mockReset()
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

  it("queues the timed customer messages, drains, reads the Jobber calendars, then runs the upkeep steps", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret")
    const order: string[] = []
    customerMessages.mockImplementation(async () => { order.push("messages"); return { dayBefore: 2, dateConfirm: 1 } })
    drain.mockImplementation(async () => { order.push("drain"); return { processed: 3 } })
    queueFeedReads.mockImplementation(async () => { order.push("feeds"); return 2 })
    upkeepAfterDrain.mockImplementation(async () => { order.push("upkeep"); return { geocoding: 0, deliveryChecked: 4 } })
    const response = await call("Bearer s3cret")
    expect(response.status).toBe(200)
    expect(order).toEqual(["messages", "drain", "feeds", "drain", "upkeep"])
    expect(await response.json()).toEqual({ dayBefore: 2, dateConfirm: 1, feedPeople: 2, geocoding: 0, deliveryChecked: 4, processed: 3 })
  })
  it("a failed calendar read never stops the upkeep; the answer is 500 and names the step", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret")
    customerMessages.mockResolvedValue({ dayBefore: 0, dateConfirm: 0 })
    drain.mockResolvedValue({ processed: 0 })
    queueFeedReads.mockRejectedValue(new Error("no"))
    upkeepAfterDrain.mockResolvedValue({})
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    const response = await call("Bearer s3cret")
    expect(response.status).toBe(500)
    expect(await response.json()).toMatchObject({ failedSteps: ["read-feeds"] })
    expect(upkeepAfterDrain).toHaveBeenCalled()
    vi.restoreAllMocks()
  })
  it("queueing that throws still drains what was queued (with a time budget) and runs the rest", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret")
    customerMessages.mockRejectedValue(new Error("no"))
    drain.mockResolvedValue({ done: 4, failed: 0 })
    queueFeedReads.mockResolvedValue(0)
    upkeepAfterDrain.mockResolvedValue({ geocoding: 0, deliveryChecked: 0 })
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    const response = await call("Bearer s3cret")
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ dayBefore: 0, dateConfirm: 0, feedPeople: 0, geocoding: 0, deliveryChecked: 0, done: 4, failed: 0, failedSteps: ["customer-messages"] })
    expect(drain.mock.calls[0]![4]).toBeGreaterThan(20_000)
    expect(queueFeedReads).toHaveBeenCalled()
    expect(upkeepAfterDrain).toHaveBeenCalled()
    vi.restoreAllMocks()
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
