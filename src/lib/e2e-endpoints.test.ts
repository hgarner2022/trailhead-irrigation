// @vitest-environment node
import { neonConfig } from "@neondatabase/serverless"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { e2eEndpoint, isLoopbackUrl } from "./e2e-endpoints"

// The end-to-end suite points the app's database driver and Stripe client at this machine through two names. These tests are the proof that
// nothing else can: unset (production) changes nothing, a non-local address is refused, and on Vercel the names are ignored whatever they hold.
describe("e2eEndpoint", () => {
  it("is undefined when the name is unset or blank, so production is untouched", () => {
    expect(e2eEndpoint("E2E_NEON_PROXY_URL", {})).toBeUndefined()
    expect(e2eEndpoint("E2E_STRIPE_API_URL", { E2E_STRIPE_API_URL: "  " })).toBeUndefined()
  })
  it("answers an address on this machine", () => {
    expect(e2eEndpoint("E2E_NEON_PROXY_URL", { E2E_NEON_PROXY_URL: "http://127.0.0.1:4011" })?.origin).toBe("http://127.0.0.1:4011")
    expect(e2eEndpoint("E2E_STRIPE_API_URL", { E2E_STRIPE_API_URL: "http://localhost:4011" })?.hostname).toBe("localhost")
  })
  it("refuses any address that is not on this machine, instead of following it", () => {
    for (const bad of ["https://api.stripe.com", "http://example.com:4011", "http://127.0.0.1.evil.test", "http://localhost.evil.test", "ftp://localhost", "not a url"]) {
      expect(() => e2eEndpoint("E2E_STRIPE_API_URL", { E2E_STRIPE_API_URL: bad }), bad).toThrow(/on this machine/)
    }
  })
  it("is ignored on Vercel, whatever the name holds", () => {
    expect(e2eEndpoint("E2E_NEON_PROXY_URL", { VERCEL: "1", E2E_NEON_PROXY_URL: "http://127.0.0.1:4011" })).toBeUndefined()
    expect(e2eEndpoint("E2E_NEON_PROXY_URL", { VERCEL: "1", E2E_NEON_PROXY_URL: "https://elsewhere.example" })).toBeUndefined()
  })
  it("knows a loopback address from a look-alike", () => {
    expect(isLoopbackUrl("http://[::1]:3000/x")).toBe(true)
    expect(isLoopbackUrl("http://127.0.0.1@evil.test")).toBe(false)
  })
})

describe("the two places that read it", () => {
  const saved = { ...process.env }
  const original = neonConfig.fetchEndpoint
  beforeEach(() => {
    vi.resetModules()
    for (const name of ["E2E_NEON_PROXY_URL", "E2E_STRIPE_API_URL", "VERCEL"]) delete process.env[name]
    process.env.DATABASE_URL = "postgres://user:pw@127.0.0.1/db"
    process.env.STRIPE_SECRET_KEY = "sk_test_unit"
  })
  afterEach(() => {
    neonConfig.fetchEndpoint = original
    process.env = { ...saved }
  })

  it("leaves the Neon driver's own address alone when the name is unset", async () => {
    const { db } = await import("@/db")
    db()
    expect(neonConfig.fetchEndpoint).toBe(original)
  })
  it("sends the Neon driver to this machine when it is set, and not on Vercel", async () => {
    process.env.E2E_NEON_PROXY_URL = "http://127.0.0.1:4011"
    process.env.VERCEL = "1"
    // production: a preview on Vercel has no DATABASE_URL to read at all (src/db/url.ts)
    process.env.VERCEL_ENV = "production"
    await (await import("@/db")).db()
    expect(neonConfig.fetchEndpoint).toBe(original)
    vi.resetModules()
    delete process.env.VERCEL
    delete process.env.VERCEL_ENV
    ;(await import("@/db")).db()
    expect(typeof neonConfig.fetchEndpoint === "function" && neonConfig.fetchEndpoint("h", 443)).toBe("http://127.0.0.1:4011/sql")
  })
  it("keeps Stripe's own host unless the name is set", async () => {
    const stripe = (await import("@/lib/stripe/client")).getStripe() as unknown as { getApiField: (name: string) => unknown }
    expect(stripe.getApiField("host")).toBe("api.stripe.com")
    vi.resetModules()
    process.env.E2E_STRIPE_API_URL = "http://127.0.0.1:4011"
    const local = (await import("@/lib/stripe/client")).getStripe() as unknown as { getApiField: (name: string) => unknown }
    expect([local.getApiField("host"), local.getApiField("port"), local.getApiField("protocol")]).toEqual(["127.0.0.1", 4011, "http"])
  })
})

// No other code may know these names: a sweep of src for them.
describe("the names are read in one module and set up in two", () => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]))
  it("appear nowhere else in the application", () => {
    const users = walk("src").filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".test.ts") && !f.endsWith(".test.tsx") && /E2E_(NEON_PROXY|STRIPE_API)_URL|e2eEndpoint/.test(readFileSync(f, "utf8")))
    expect(users.sort()).toEqual(["src/db/index.ts", "src/lib/e2e-endpoints.ts", "src/lib/stripe/client.ts"])
  })
})
