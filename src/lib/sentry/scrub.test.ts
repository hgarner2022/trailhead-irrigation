import { describe, expect, it } from "vitest"
import { REDACTED, scrubBreadcrumb, scrubEvent, scrubObject, scrubString, scrubUrl } from "./scrub"

describe("scrubString", () => {
  it("removes an email address", () => {
    expect(scrubString("failed for dana.t+x@example.com today")).toBe(`failed for ${REDACTED} today`)
  })
  it.each(["(303) 555-0101", "303-555-0101", "303.555.0101", "3035550101", "+1 303 555 0101", "+13035550101"])("removes the phone number %s", (phone) => {
    expect(scrubString(`call ${phone} now`)).toBe(`call ${REDACTED} now`)
  })
  it.each(["480 Briggs St", "5 Pine Street", "1200 W. South Boulder Rd #4", "77 Cherry Ave"])("removes the street address %s", (address) => {
    expect(scrubString(`visit at ${address}, Erie`)).not.toMatch(/\d{1,4}\s+(W\. )?(Briggs|Pine|South|Cherry)/)
  })
  it("removes signed tokens and keys, wherever they sit", () => {
    expect(scrubString("key th_live_abcdef123456 used")).toBe(`key ${REDACTED} used`)
    expect(scrubString("Bearer abc.def.ghi")).toBe(REDACTED)
    expect(scrubString("sk_live_51Habc whsec_abc123")).toBe(`${REDACTED} ${REDACTED}`)
    expect(scrubString("jwt eyJhbGciOi.eyJzdWIiOiIx.c2lnbmF0dXJl end")).toBe(`jwt ${REDACTED} end`)
    expect(scrubString("opaque 1700000000.a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4")).toContain(REDACTED)
  })
  it("cuts a query string out of a url inside text", () => {
    expect(scrubString("GET /pay/inv_1?token=1700.abc failed")).toBe("GET /pay/inv_1 failed")
    expect(scrubString("https://site.test/account/visits/v1?t=abc.def")).toBe("https://site.test/account/visits/v1")
    expect(scrubString("GET /l/k3m9xzab failed")).toBe("GET /l/[redacted] failed")
  })
  it("keeps what is needed to debug: ids, uuids, a plain error, a status", () => {
    const text = "job_abc12 not found, request 3f2b1c4e-9a7d-4e21-8b55-0c1d2e3f4a5b, status 500, at 2026-12-07T09:00:00Z"
    expect(scrubString(text)).toBe(text)
  })
})

describe("scrubUrl", () => {
  it("drops the query, the fragment and credentials", () => {
    expect(scrubUrl("https://u:p@site.test/pay/inv_1?token=abc#frag")).toBe("https://site.test/pay/inv_1")
  })
  it("cuts a relative address the same way", () => {
    expect(scrubUrl("/account/visits/v1?t=abc")).toBe("/account/visits/v1")
  })
})

describe("scrubEvent", () => {
  const event = {
    message: "charge failed for dana@example.com",
    server_name: "host-1",
    request: {
      url: "https://site.test/api/v1/people?token=abc.def&email=a@b.co",
      method: "POST",
      query_string: "token=abc.def",
      cookies: { "authjs.session-token": "secret" },
      data: { firstName: "Dana", phone: "3035550101" },
      headers: { authorization: "Bearer th_live_x", cookie: "a=b", "stripe-signature": "t=1,v1=abc", "user-agent": "Mozilla", "x-twilio-signature": "zz", "content-type": "application/json" },
    },
    user: { id: "u1", email: "dana@example.com", username: "dana", ip_address: "1.2.3.4", role: "owner" },
    extra: { body: "Hi Dana, your visit is at 5 Pine St", customerEmail: "dana@example.com", nested: { phone: "3035550101", note: "call 303-555-0101" }, requestId: "r1" },
    contexts: { os: { name: "iOS" }, trace: { trace_id: "abc" } },
    breadcrumbs: [{ category: "fetch", message: "POST /pay/i1?token=abc", data: { url: "https://x.test/p?t=abc", method: "POST", status_code: 200, body: "dana@example.com" } }],
    exception: { values: [{ type: "Error", value: "no row for dana@example.com", stacktrace: { frames: [{ filename: "a.ts", vars: { email: "dana@example.com" } }] } }] },
  }
  const out = scrubEvent(event)
  const dump = JSON.stringify(out)

  it("removes request bodies, cookies, query strings and the auth and signature headers", () => {
    expect(out.request).toEqual({ method: "POST", url: "https://site.test/api/v1/people", headers: { "user-agent": "Mozilla", "content-type": "application/json" } })
  })
  it("keeps only an internal id and the role on the user", () => {
    expect(out.user).toEqual({ id: "u1", role: "owner" })
  })
  it("redacts secret keys and scrubs strings in extra, but keeps a request id", () => {
    expect(out.extra?.body).toBe(REDACTED)
    expect((out.extra?.nested as { phone: string; note: string }).phone).toBe(REDACTED)
    expect((out.extra?.nested as { note: string }).note).not.toContain("555")
    expect(out.extra?.requestId).toBe("r1")
  })
  it("scrubs the message, the exception text, the breadcrumbs and drops stack variables and the server name", () => {
    expect(out.message).toBe(`charge failed for ${REDACTED}`)
    expect(out.exception?.values?.[0]?.value).toBe(`no row for ${REDACTED}`)
    expect(out.exception?.values?.[0]?.stacktrace?.frames?.[0]).toEqual({ filename: "a.ts" })
    expect(out.server_name).toBeUndefined()
    expect(out.breadcrumbs?.[0]).toMatchObject({ message: "POST /pay/i1", data: { url: "https://x.test/p", method: "POST", status_code: 200, body: REDACTED } })
  })
  it("leaves no email, phone, token or address anywhere in the event", () => {
    for (const bad of ["dana@example.com", "3035550101", "303-555-0101", "th_live_x", "abc.def", "Pine St", "secret", "1.2.3.4", "t=abc"]) expect(dump).not.toContain(bad)
  })
  it("never drops the event", () => {
    expect(scrubEvent({})).toEqual({})
  })
})

describe("scrubBreadcrumb and scrubObject", () => {
  it("keeps a breadcrumb's kind and redacts what it does not know", () => {
    expect(scrubBreadcrumb({ category: "console", message: "hi a@b.co", data: { arguments: ["x"] } })).toEqual({ category: "console", message: `hi ${REDACTED}`, data: { arguments: REDACTED } })
  })
  it("limits depth", () => {
    expect(JSON.stringify(scrubObject({ a: { b: { c: { d: { e: { f: { g: "x" } } } } } } }))).toContain(REDACTED)
  })
})
