// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// Practice mode only works if every way out passes through a guarded sender. This reads the source and fails when a module reaches Twilio,
// Resend or Stripe's money calls any other way (docs/PRACTICE_MODE.md). Add a new provider call to a sender below, not to a call site.

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return files(path)
    return /\.(ts|tsx)$/.test(name) && !/\.(test|stories)\.(ts|tsx)$/.test(name) ? [path] : []
  })

const source = files("src")
const read = (p: string) => readFileSync(p, "utf8")
const outside = (allowed: string[], pattern: RegExp) => source.filter((p) => !allowed.includes(p) && pattern.test(read(p)))

describe("every provider call goes through a guarded sender", () => {
  it("only twilio.ts talks to api.twilio.com or imports the Twilio SDK", () => {
    expect(outside(["src/lib/messaging/twilio.ts"], /api\.twilio\.com|from "twilio"/)).toEqual([])
  })
  it("only resend.ts constructs Resend or posts to its API", () => {
    expect(outside(["src/lib/messaging/resend.ts"], /new Resend\(|api\.resend\.com|from "resend"/)).toEqual([])
  })
  it("Auth.js sends through our sender (its own Resend key is a placeholder)", () => {
    expect(read("src/auth.ts")).toContain("sendVerificationRequest: makeSendVerificationRequest()")
  })
  it("only the Stripe client wrapper builds a Stripe client (the test signer stub holds no key)", () => {
    expect(outside(["src/lib/stripe/client.ts", "src/lib/stripe/test-stripe.ts"], /new Stripe\(/)).toEqual([])
  })
  it("the Stripe client is only handed out guarded", () => {
    expect(read("src/lib/stripe/client.ts")).toContain("guardStripe(new Stripe(")
  })
  it("the senders call the guard before the provider", () => {
    expect(read("src/lib/messaging/twilio.ts")).toMatch(/guardRecipient\("text", to\)[\s\S]*api\.twilio\.com/)
    expect(read("src/lib/messaging/resend.ts")).toMatch(/guardRecipient\("email", message\.to\)[\s\S]*new Resend\(RESEND_API_KEY\)/)
  })
})
