// @vitest-environment node
import { describe, expect, it } from "vitest"
import { emailDomainReachable } from "./create"

describe("emailDomainReachable", () => {
  const notFound = () => Promise.reject(Object.assign(new Error("x"), { code: "ENOTFOUND" }))
  it("is true with a mail server, false on a definite miss, true on a timeout or other trouble", async () => {
    expect(await emailDomainReachable("a@gmail.com", async () => [{ exchange: "mx", priority: 1 }])).toBe(true)
    expect(await emailDomainReachable("a@nowhere.test", notFound)).toBe(false)
    expect(await emailDomainReachable("a@nowhere.test", async () => [])).toBe(false)
    expect(await emailDomainReachable("a@slow.test", () => new Promise(() => {}), 10)).toBe(true)
    expect(await emailDomainReachable("a@odd.test", () => Promise.reject(Object.assign(new Error("x"), { code: "ESERVFAIL" })))).toBe(true)
    expect(await emailDomainReachable("no-at-sign")).toBe(false)
  })
})
