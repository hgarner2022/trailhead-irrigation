import { describe, expect, it } from "vitest"
import { sentryEnvironment, sentryOptions } from "./options"
import { scrubBreadcrumb, scrubEvent } from "./scrub"

describe("sentryOptions", () => {
  it("is off (null, so nothing initialises and nothing is sent) with no DSN, an empty one or a blank one", () => {
    expect(sentryOptions({})).toBeNull()
    expect(sentryOptions({ dsn: "" })).toBeNull()
    expect(sentryOptions({ dsn: "   ", vercelEnv: "production" })).toBeNull()
  })
  it("with a DSN: no PII, no tracing, the scrubbers, nothing that records sessions or asks users", () => {
    const o = sentryOptions({ dsn: "https://k@o1.ingest.sentry.io/2", vercelEnv: "preview", release: "abc123" })!
    expect(o).toMatchObject({ dsn: "https://k@o1.ingest.sentry.io/2", environment: "preview", release: "abc123", sendDefaultPii: false, tracesSampleRate: 0 })
    expect(o.beforeSend).toBe(scrubEvent)
    expect(o.beforeBreadcrumb).toBe(scrubBreadcrumb)
    expect(o).not.toHaveProperty("integrations")
    expect(o).not.toHaveProperty("replaysSessionSampleRate")
    expect(o).not.toHaveProperty("replaysOnErrorSampleRate")
  })
  it("tags production, preview or development from Vercel's own value, else from NODE_ENV", () => {
    expect(sentryEnvironment({ vercelEnv: "production" })).toBe("production")
    expect(sentryEnvironment({ vercelEnv: "preview" })).toBe("preview")
    expect(sentryEnvironment({ nodeEnv: "production" })).toBe("production")
    expect(sentryEnvironment({ nodeEnv: "development" })).toBe("development")
    expect(sentryEnvironment({})).toBe("development")
  })
})
