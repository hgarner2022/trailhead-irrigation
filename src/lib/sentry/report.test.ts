// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const { captureException, setTag, flushMock } = vi.hoisted(() => ({ captureException: vi.fn(), setTag: vi.fn(), flushMock: vi.fn(async () => true) }))
vi.mock("@sentry/nextjs", () => ({ captureException, flush: flushMock, withScope: (fn: (scope: { setTag: typeof setTag }) => void) => fn({ setTag }) }))

import { ApiError } from "@/api/core/errors"
import { isReportable, reportError, reportStep, reporting } from "./report"
import { CHECK_MESSAGE, mayRunCheck, runCheck } from "./check"

beforeEach(() => vi.clearAllMocks())

describe("isReportable", () => {
  it.each(["invalid", "unauthorized", "forbidden", "not_found", "conflict", "unprocessable", "rate_limited", "not_implemented"] as const)("does not report the expected refusal %s", (code) => {
    expect(isReportable(new ApiError(code, "x"))).toBe(false)
  })
  it("reports an unexpected error", () => {
    expect(isReportable(new Error("boom"))).toBe(true)
  })
})

describe("reportError", () => {
  it("sends a 5xx-like error with where and tags, and a 4xx not at all", () => {
    reportError(new Error("boom"), "callApi", { handler: "x.y" })
    expect(captureException).toHaveBeenCalledTimes(1)
    expect(setTag).toHaveBeenCalledWith("where", "callApi")
    expect(setTag).toHaveBeenCalledWith("handler", "x.y")
    reportError(new ApiError("not_found", "Job not found"), "callApi")
    expect(captureException).toHaveBeenCalledTimes(1)
  })
  it("sends one error once, however many layers see it", () => {
    const e = new Error("boom")
    reportError(e, "callApi")
    reportError(e, "api-route")
    expect(captureException).toHaveBeenCalledTimes(1)
  })
})

describe("reportStep and reporting", () => {
  it("names the step that failed and rethrows", async () => {
    await expect(reportStep("cron-daily", "daily-scheduling", async () => { throw new Error("down") })).rejects.toThrow("down")
    expect(setTag).toHaveBeenCalledWith("step", "daily-scheduling")
    expect(setTag).toHaveBeenCalledWith("where", "cron-daily")
  })
  it("passes a result through untouched", async () => {
    await expect(reportStep("w", "s", async () => 7)).resolves.toBe(7)
    expect(captureException).not.toHaveBeenCalled()
  })
  it("a route that throws is reported then rethrown; one that answers is left alone", async () => {
    await expect(reporting("webhook-stripe", async () => { throw new Error("bad") })()).rejects.toThrow("bad")
    expect(captureException).toHaveBeenCalledTimes(1)
    const ok = await reporting("x", async () => new Response("ok"))()
    expect(await ok.text()).toBe("ok")
    expect(captureException).toHaveBeenCalledTimes(1)
  })
})

describe("the check route", () => {
  const person = (role: string, type = "admin") => ({ kind: "person" as const, id: "u", email: "a@b.co", organizationId: "o", type: type as "admin", role: role as "owner" })
  it("is for an owner or admin only", () => {
    expect(mayRunCheck(person("owner"))).toBe(true)
    expect(mayRunCheck(person("admin"))).toBe(true)
    expect(mayRunCheck(person("manager"))).toBe(false)
    expect(mayRunCheck(person("tech"))).toBe(false)
    expect(mayRunCheck(person("owner", "customer"))).toBe(false)
    expect(mayRunCheck({ kind: "api-key", id: "k", organizationId: "o", scopes: ["admin"] })).toBe(false)
    expect(mayRunCheck(null)).toBe(false)
  })
  it("sends one error for an owner and nothing for anyone else", async () => {
    expect((await runCheck(person("tech"))).status).toBe(403)
    expect(captureException).not.toHaveBeenCalled()
    const res = await runCheck(person("owner"))
    expect(res.status).toBe(500)
    expect(captureException).toHaveBeenCalledTimes(1)
    expect((captureException.mock.calls[0]![0] as Error).message).toBe(CHECK_MESSAGE)
  })
})
