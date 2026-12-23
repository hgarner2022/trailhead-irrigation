// @vitest-environment node
import { describe, expect, it, vi } from "vitest"
import { calendarAddress, isCalendarLink } from "@/lib/admin/people"
import { fetchFeed } from "./index"
import { isPublicIp, MAX_FEED_BYTES } from "./safe-fetch"

// The server fetches an address somebody typed: it must be a calendar on the public internet and nothing else.
const CAL = "BEGIN:VCALENDAR\r\nEND:VCALENDAR"
const LINK = "https://calendar.example.com/private-abc123.ics"
const PUBLIC = async () => [{ address: "93.184.215.14" }, { address: "2606:2800:21f:cb07:6820:80da:af6b:8b2c" }]
const stub = (...answers: (() => Response)[]) => {
  const f = vi.fn(async () => (answers.length > 1 ? answers.shift()! : answers[0]!)())
  return f as typeof f & typeof fetch
}
const ok = () => new Response(CAL)
const to = (location: string) => () => new Response(null, { status: 302, headers: { location } })

const REFUSED = {
  "localhost": "https://localhost/a.ics",
  "a name under localhost": "https://app.localhost/a.ics",
  "localhost with a final dot": "https://localhost./a.ics",
  "a name with no dot": "https://intranet/a.ics",
  "an IPv4 address": "https://93.184.215.14/a.ics",
  "an IPv4 address written as one number": "https://2130706433/a.ics",
  "an IPv4 address written in hex": "https://0x7f.0.0.1/a.ics",
  "an IPv6 address": "https://[::1]/a.ics",
  "a public IPv6 address": "https://[2606:2800:21f:cb07:6820:80da:af6b:8b2c]/a.ics",
  "a .local name": "https://printer.local/a.ics",
  "a .internal name": "https://metadata.google.internal/a.ics",
  "a .internal name with a final dot": "https://metadata.google.internal./a.ics",
  "another port": "https://calendar.example.com:8443/a.ics",
  "another port on webcal": "webcal://calendar.example.com:8080/a.ics",
  "a sign-in in the address": "https://user:pass@calendar.example.com/a.ics",
  "a user name in the address": "https://user@calendar.example.com/a.ics",
  "a file": "file:///etc/passwd",
  "an ftp address": "ftp://calendar.example.com/a.ics",
  "words": "not a link",
}

describe("a calendar link that is refused, on save and again when it is fetched", () => {
  it.each(Object.entries(REFUSED))("%s", async (_name, link) => {
    expect(isCalendarLink(link)).toBe(false)
    const f = stub(ok)
    const lookup = vi.fn(PUBLIC)
    await expect(fetchFeed(link, { fetch: f, lookup })).rejects.toThrow("calendar feed did not answer")
    expect(f).not.toHaveBeenCalled()
    expect(lookup).not.toHaveBeenCalled()
  })
  it("any provider's link is taken, and Jobber's http and webcal forms are read over https", () => {
    for (const link of ["http://getjobber.com/calendar/x.ics", "webcal://getjobber.com/calendar/x.ics", "HTTPS://getjobber.com:443/calendar/x.ics"]) expect(calendarAddress(link)?.href).toBe("https://getjobber.com/calendar/x.ics")
    expect(isCalendarLink("https://calendar.google.com/calendar/ical/a%40b.com/private-1/basic.ics")).toBe(true)
    expect(isCalendarLink("https://outlook.office365.com/owa/calendar/1/calendar.ics?x=1")).toBe(true)
  })
})

describe("where the name leads", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fc00::1", "fd12:3456::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "2002:7f00:1::", "2001:db8::1"])("%s is not public, so nothing is sent", async (address) => {
    expect(isPublicIp(address)).toBe(false)
    const f = stub(ok)
    await expect(fetchFeed(LINK, { fetch: f, lookup: async () => [{ address: "93.184.215.14" }, { address }] })).rejects.toThrow("did not answer")
    expect(f).not.toHaveBeenCalled()
  })
  it("a public address is read", async () => {
    for (const ip of ["8.8.8.8", "172.15.0.1", "172.32.0.1", "2606:4700::1111"]) expect(isPublicIp(ip)).toBe(true)
    expect(await fetchFeed(LINK, { fetch: stub(ok), lookup: PUBLIC })).toBe(CAL)
  })
  it("a name that does not resolve, or a lookup that hangs, is a calendar that did not answer", async () => {
    await expect(fetchFeed(LINK, { fetch: stub(ok), lookup: async () => [] })).rejects.toThrow("did not answer")
    await expect(fetchFeed(LINK, { fetch: stub(ok), lookup: () => new Promise(() => undefined), timeoutMs: 20 })).rejects.toThrow("did not answer")
  })
})

describe("redirects", () => {
  it("follows one to another public host, checking its name and address first", async () => {
    const f = stub(to("https://files.example.net/b.ics"), ok)
    const lookup = vi.fn(PUBLIC)
    expect(await fetchFeed(LINK, { fetch: f, lookup })).toBe(CAL)
    expect(lookup.mock.calls.map((c) => (c as unknown[])[0])).toEqual(["calendar.example.com", "files.example.net"])
    expect(f.mock.calls.every((c) => ((c as unknown[])[1] as RequestInit).redirect === "manual")).toBe(true)
  })
  it.each(["https://localhost/x", "https://169.254.169.254/latest/meta-data", "https://db.internal/x", "https://calendar.example.com:8443/x", "https://u:p@calendar.example.com/x", "file:///etc/passwd"])("does not follow one to %s", async (target) => {
    const f = stub(to(target), ok)
    await expect(fetchFeed(LINK, { fetch: f, lookup: PUBLIC })).rejects.toThrow("did not answer")
    expect(f).toHaveBeenCalledTimes(1)
  })
  it("does not follow one to a public name that leads to a private address", async () => {
    const f = stub(to("https://rebind.example.net/x"), ok)
    await expect(fetchFeed(LINK, { fetch: f, lookup: async (h) => [{ address: h.startsWith("rebind") ? "10.0.0.5" : "93.184.215.14" }] })).rejects.toThrow("did not answer")
    expect(f).toHaveBeenCalledTimes(1)
  })
  it("gives up on a loop", async () => {
    const f = stub(to("/again.ics"))
    await expect(fetchFeed(LINK, { fetch: f, lookup: PUBLIC })).rejects.toThrow("did not answer")
    expect(f).toHaveBeenCalledTimes(4)
  })
})

describe("what comes back", () => {
  it("stops reading a file past the cap, whether or not it says its size", async () => {
    let sent = 0
    const endless = () => new Response(new ReadableStream({ pull(c) { sent += 1 << 20; c.enqueue(new Uint8Array(1 << 20).fill(65)) } }))
    await expect(fetchFeed(LINK, { fetch: stub(endless), lookup: PUBLIC })).rejects.toThrow("not an iCalendar document")
    expect(sent).toBeLessThan(MAX_FEED_BYTES + (3 << 20))
    const says = () => new Response(CAL, { headers: { "content-length": String(MAX_FEED_BYTES + 1) } })
    await expect(fetchFeed(LINK, { fetch: stub(says), lookup: PUBLIC })).rejects.toThrow("not an iCalendar document")
  })
  it("must begin as a calendar", async () => {
    for (const body of ["<html>BEGIN:VCALENDAR</html>", "{}", ""]) await expect(fetchFeed(LINK, { fetch: stub(() => new Response(body)), lookup: PUBLIC })).rejects.toThrow("not an iCalendar document")
    expect(await fetchFeed(LINK, { fetch: stub(() => new Response(`\uFEFF\r\n${CAL}`)), lookup: PUBLIC })).toContain("BEGIN:VCALENDAR")
  })
  it("no refusal carries the link", async () => {
    for (const fetch of [stub(to("https://localhost/private-abc123")), stub(() => new Response("no")), stub(() => new Response("", { status: 403 }))]) {
      const error = await fetchFeed(LINK, { fetch, lookup: PUBLIC }).catch((e: Error) => e)
      expect(error).toBeInstanceOf(Error)
      expect(String(error)).not.toContain("abc123")
    }
  })
})
