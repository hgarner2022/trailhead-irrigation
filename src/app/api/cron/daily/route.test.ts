// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest"
import { GET, maxDuration } from "./route"

const m = vi.hoisted(() => ({ daily: vi.fn(), drain: vi.fn(), queueFeedReads: vi.fn(), upkeepAfterDrain: vi.fn(), expirePendingPasses: vi.fn(), queueCardExpiryMessages: vi.fn(), carryPassesOn: vi.fn(), reportError: vi.fn(), flush: vi.fn() }))
vi.mock("@/db", () => ({ db: () => ({ select: () => ({ from: async () => [{ id: "org_1" }] }) }) }))
vi.mock("@/lib/queue", () => ({ drain: m.drain }))
vi.mock("@/lib/queue/handlers", () => ({ handlers: {} }))
vi.mock("@/lib/scheduling/server/daily", () => ({ daily: m.daily }))
vi.mock("@/lib/pass/server/create", () => ({ expirePendingPasses: m.expirePendingPasses }))
vi.mock("@/lib/pass/server/card-expiry", () => ({ queueCardExpiryMessages: m.queueCardExpiryMessages }))
vi.mock("@/lib/pass/server/carry-on", () => ({ carryPassesOn: m.carryPassesOn }))
vi.mock("@/lib/stripe/card-update", () => ({ createCardUpdateSession: vi.fn() }))
vi.mock("@/lib/stripe/client", () => ({ getStripe: vi.fn() }))
vi.mock("@/lib/sentry/report", () => ({ reportError: m.reportError, flush: m.flush, reporting: (_: string, handler: (request: Request) => Promise<Response>) => handler }))
vi.mock("../scheduled-steps", async (original) => ({ ...(await original<typeof import("../scheduled-steps")>()), queueFeedReads: m.queueFeedReads, upkeepAfterDrain: m.upkeepAfterDrain }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  for (const f of Object.values(m)) f.mockReset()
})
const call = (auth = "Bearer s3cret") => GET(new Request("https://x.test/api/cron/daily", { headers: { authorization: auth } }))
function allWell() {
  vi.stubEnv("CRON_SECRET", "s3cret")
  vi.stubEnv("APP_URL", "https://site.test")
  m.queueFeedReads.mockResolvedValue(2)
  m.drain.mockResolvedValue({ done: 3, failed: 0 })
  m.daily.mockResolvedValue({ dayBefore: 0, dateConfirm: 0, notClosed: 1, summaries: 1 })
  m.expirePendingPasses.mockResolvedValue(4)
  m.carryPassesOn.mockResolvedValue(1)
  m.queueCardExpiryMessages.mockResolvedValue(5)
  m.upkeepAfterDrain.mockResolvedValue({ geocoding: 6, deliveryChecked: 7 })
}

describe("GET /api/cron/daily", () => {
  it("may run for sixty seconds, refuses a wrong secret and does nothing", async () => {
    expect(maxDuration).toBe(60)
    vi.stubEnv("CRON_SECRET", "s3cret")
    expect((await call("Bearer wrong!")).status).toBe(401)
    expect(m.drain).not.toHaveBeenCalled()
  })

  it("answers 200 with every step's count, and the last drain is given a time budget", async () => {
    allWell()
    const response = await call()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ feedPeople: 2, feed: { done: 3, failed: 0 }, dayBefore: 0, dateConfirm: 0, notClosed: 1, summaries: 1, expired: 4, carriedOn: 1, cardExpiring: 5, geocoding: 6, deliveryChecked: 7, done: 3, failed: 0 })
    expect(m.drain).toHaveBeenCalledTimes(2)
    // the first drain is one batch, as before; the last goes on until the budget
    expect(m.drain.mock.calls[0]).toHaveLength(2)
    expect(m.drain.mock.calls[1]![4]).toBeGreaterThan(30_000)
  })

  it("a calendar read that throws never skips the daily run, the card emails, the drain or the upkeep; the answer is 500 and names the step", async () => {
    allWell()
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    m.queueFeedReads.mockRejectedValue(new Error("database blinked for jane@example.com"))
    const response = await call()
    expect(response.status).toBe(500)
    expect(await response.json()).toMatchObject({ failedSteps: ["read-feeds"], feedPeople: 0, notClosed: 1, cardExpiring: 5, done: 3 })
    expect(m.daily).toHaveBeenCalled()
    expect(m.drain).toHaveBeenCalledTimes(2)
    expect(m.upkeepAfterDrain).toHaveBeenCalled()
    expect(m.reportError).toHaveBeenCalledWith(expect.any(Error), "cron-daily", { step: "read-feeds" })
    expect(m.flush).toHaveBeenCalled()
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("jane@example.com")
  })

  it("every early step throwing still ends in the drain, and every failed step is named", async () => {
    allWell()
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    for (const f of [m.queueFeedReads, m.daily, m.expirePendingPasses, m.carryPassesOn, m.queueCardExpiryMessages]) f.mockRejectedValue(new Error("no"))
    m.drain.mockRejectedValueOnce(new Error("no")).mockResolvedValue({ done: 9, failed: 0 })
    const response = await call()
    expect(response.status).toBe(500)
    expect(await response.json()).toMatchObject({ failedSteps: ["read-feeds", "drain-feed", "daily-scheduling", "purge-unpaid-checkouts", "carry-passes-on", "card-expiry-messages"], done: 9 })
    expect(m.upkeepAfterDrain).toHaveBeenCalled()
  })
})
