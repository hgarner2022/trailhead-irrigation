import { describe, expect, it } from "vitest"
import { sentryBuildPlan } from "./build"

const full = { SENTRY_AUTH_TOKEN: "sntrys_secret", SENTRY_ORG: "trailhead-irrigation", SENTRY_PROJECT: "sentry-blue-arrow", VERCEL_GIT_COMMIT_SHA: "ff6d7ff3aaaa" }

describe("sentryBuildPlan", () => {
  it("uploads for the commit when everything is set, and the line holds no secret", () => {
    const plan = sentryBuildPlan(full)
    expect(plan).toMatchObject({ upload: true, org: "trailhead-irrigation", project: "sentry-blue-arrow", release: "ff6d7ff3aaaa" })
    expect(plan.line).toContain("trailhead-irrigation/sentry-blue-arrow")
    expect(plan.line).toContain("ff6d7ff")
    expect(plan.line).not.toContain("sntrys")
  })
  it("names each missing setting and uploads nothing", () => {
    expect(sentryBuildPlan({})).toMatchObject({ upload: false, line: "sentry: source maps NOT uploaded (not set in this build: SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT)" })
    expect(sentryBuildPlan({ ...full, SENTRY_ORG: "  " }).line).toContain("SENTRY_ORG")
  })
  it("uploads without a release when the commit is unknown", () => {
    const plan = sentryBuildPlan({ ...full, VERCEL_GIT_COMMIT_SHA: undefined })
    expect(plan.upload).toBe(true)
    expect(plan.release).toBeUndefined()
  })
})
