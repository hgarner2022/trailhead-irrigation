// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { BLOG_POSTS } from "@/lib/blog"
import { SERVICE_LIST } from "@/lib/services"
import { BOOK_ENTRIES, BOOK_LINKS_OFF, bookLink, bookLinkForPath, offerLink, quoteLink, visitBookLink, withZones, type BookLinks } from "./booking-links"
import { bookLinksOf } from "./booking/bookable-links"

// The default catalogue (Settings' seed): every entry is "Book a day" but water efficiency, installation, larger repair and lights (We quote)
// and aeration (Off).
const ON: BookLinks = bookLinksOf(SERVICE_LIST, true)

// A quote button on a service's own page (Hannah, Dec 26 2026: "Booking here goes to the contact form. It should go to a request").
describe("quoteLink", () => {
  it("is /contact while the switch is off", () => {
    expect(quoteLink(BOOK_LINKS_OFF, "install")).toBe("/contact")
    expect(quoteLink(BOOK_LINKS_OFF, "water-efficiency")).toBe("/contact")
  })
  it("on: opens the form on a service Settings holds as We quote (the request path), or as Book a day", () => {
    expect(ON.quotable).toEqual(["water-efficiency", "install", "big-repair", "lights"])
    expect(quoteLink(ON, "install")).toBe("/booking?service=install")
    expect(quoteLink(ON, "water-efficiency")).toBe("/booking?service=water-efficiency")
    const booked = bookLinksOf(SERVICE_LIST.map((s) => (s.key === "water-efficiency" ? { ...s, bookable: true, quoteOnly: false } : s)), true)
    expect(quoteLink(booked, "water-efficiency")).toBe("/booking?service=water-efficiency")
  })
  it("on: stays /contact for a service turned Off in Settings, so the button never opens a form that does not offer it", () => {
    const off = bookLinksOf(SERVICE_LIST.map((s) => (s.key === "install" ? { ...s, quoteOnly: false, bookable: false } : s)), true)
    expect(quoteLink(off, "install")).toBe("/contact")
    expect(quoteLink({ on: true, bookable: [] }, "install")).toBe("/contact")
  })
})

describe("bookLink with the switch off (production today)", () => {
  it("is today's link for every entry point, whatever the zones", () => {
    expect(bookLink(BOOK_LINKS_OFF)).toBe("/book")
    for (const entry of BOOK_ENTRIES) {
      expect(bookLink(BOOK_LINKS_OFF, entry, { zones: 8 }), entry).toBe(entry === "winterization" ? "/book?service=winterization" : "/book")
    }
  })
  it("keeps the Season Pass card on the checkout or /contact, as the page names it", () => {
    expect(bookLink(BOOK_LINKS_OFF, "season-pass", { today: "/contact" })).toBe("/contact")
    expect(bookLink(BOOK_LINKS_OFF, "season-pass", { today: "/season-pass/checkout" })).toBe("/season-pass/checkout")
    expect(withZones(bookLink(BOOK_LINKS_OFF, "season-pass", { today: "/season-pass/checkout" }), 8)).toBe("/season-pass/checkout?zones=8")
  })
})

describe("bookLink with the switch on", () => {
  it("opens the form's list from a plain Book Online (header, sticky bar, hero, closing strip, footer)", () => {
    expect(bookLink(ON)).toBe("/booking")
  })
  it("opens each service page's own service", () => {
    expect(bookLink(ON, "spring-turn-on")).toBe("/booking?service=spring-turn-on")
    expect(bookLink(ON, "inspection")).toBe("/booking?service=inspection")
    expect(bookLink(ON, "repair")).toBe("/booking?service=repair")
    expect(bookLink(ON, "fall-blowout")).toBe("/booking?service=fall-blowout")
    expect(bookLink(ON, "winterization")).toBe("/booking?service=fall-blowout")
    expect(bookLink(ON, "rachio-install")).toBe("/booking?service=rachio-install")
  })
  it("opens the Season Pass with the zones chosen, and without them", () => {
    expect(bookLink(ON, "season-pass", { today: "/contact" })).toBe("/booking?service=season-pass")
    expect(bookLink(ON, "season-pass", { zones: 8, today: "/contact" })).toBe("/booking?service=season-pass&zones=8")
    expect(withZones(bookLink(ON, "season-pass", { today: "/season-pass/checkout" }), 8)).toBe("/booking?service=season-pass&zones=8")
  })
  it("keeps today's link for a service the form does not book online (We quote, Off)", () => {
    for (const quoted of ["install", "water-efficiency", "big-repair", "lights", "aeration"] as const) {
      expect(bookLink(ON, quoted), quoted).toBe("/book")
      expect(bookLink(ON, quoted, { today: "/contact" }), quoted).toBe("/contact")
    }
  })
  it("follows Settings: a service turned to We quote keeps today's link, one turned to Book a day opens", () => {
    const quotedRepair = bookLinksOf(SERVICE_LIST.map((s) => (s.key === "repair" ? { ...s, quoteOnly: true } : s)), true)
    expect(bookLink(quotedRepair, "repair")).toBe("/book")
    const bookableInstall = bookLinksOf(SERVICE_LIST.map((s) => (s.key === "install" ? { ...s, bookable: true, quoteOnly: false } : s)), true)
    expect(bookLink(bookableInstall, "install")).toBe("/booking?service=install")
  })
  it("keeps the Season Pass on today's link while the form cannot sell it (no Stripe key)", () => {
    const noPass = bookLinksOf(SERVICE_LIST, false)
    expect(bookLink(noPass, "season-pass", { today: "/contact" })).toBe("/contact")
    expect(bookLink(noPass, "repair")).toBe("/booking?service=repair")
  })
})

describe("the account's links", () => {
  it("off: an offer card names its service on today's link, a visit's Book a visit is the plain one", () => {
    expect(offerLink(BOOK_LINKS_OFF, "repair")).toBe("/book?service=repair")
    expect(offerLink(BOOK_LINKS_OFF, "season-pass")).toBe("/book?service=season-pass")
    for (const kind of ["turn-on", "inspection", "blowout", "repair", "install", "consult"]) expect(visitBookLink(BOOK_LINKS_OFF, kind), kind).toBe("/book")
  })
  it("on: the service it is about, the list for a kind with no single service, today's link for a service not booked online", () => {
    expect(offerLink(ON, "repair")).toBe("/booking?service=repair")
    expect(offerLink(ON, "season-pass")).toBe("/booking?service=season-pass")
    expect(offerLink(ON, "season-pass", 7)).toBe(bookLink(ON, "season-pass", { zones: 7 }))
    expect(offerLink(BOOK_LINKS_OFF, "season-pass", 7)).toBe("/book?service=season-pass")
    expect(offerLink(bookLinksOf(SERVICE_LIST, false), "season-pass")).toBe("/book?service=season-pass")
    expect(visitBookLink(ON, "turn-on")).toBe("/booking?service=spring-turn-on")
    expect(visitBookLink(ON, "inspection")).toBe("/booking?service=inspection")
    expect(visitBookLink(ON, "blowout")).toBe("/booking?service=fall-blowout")
    expect(visitBookLink(ON, "repair")).toBe("/booking?service=repair")
    expect(visitBookLink(ON, "install")).toBe("/booking")
    expect(visitBookLink({ on: true, bookable: [] }, "repair")).toBe("/book")
  })
})

describe("booking links written inside a blog post", () => {
  it("become the helper's, and every other link stays as written", () => {
    expect(bookLinkForPath(BOOK_LINKS_OFF, "/book")).toBe("/book")
    expect(bookLinkForPath(BOOK_LINKS_OFF, "/book?service=winterization")).toBe("/book?service=winterization")
    expect(bookLinkForPath(ON, "/book")).toBe("/booking")
    expect(bookLinkForPath(ON, "/book?service=winterization")).toBe("/booking?service=fall-blowout")
    expect(bookLinkForPath(ON, "/pricing")).toBe("/pricing")
  })
  it("every booking link in the posts is one the helper knows (a new kind would bypass the switch)", () => {
    const written = BLOG_POSTS.flatMap((p) => [...p.content.matchAll(/\]\((\/book[^)]*)\)/g)].map((m) => m[1]!))
    expect(written.length).toBeGreaterThan(0)
    for (const href of written) expect(bookLinkForPath(ON, href), href).not.toBe(href)
  })
})

// The sweep: a marketing, account, pay page or email file that writes a booking path itself bypasses the switch. Only nav.ts names them (JOBBER_BOOK_PATH, BOOKING_PATH).
const ROOT = process.cwd()
const MARKETING = ["src/app/(site)", "src/components/sections", "src/app/global-not-found.tsx", "src/app/(checkout)/not-found.tsx", "src/lib/blog.ts", "src/lib/city-data.ts", "src/lib/seo.ts"]
const APP = ["src/app/(account)", "src/app/(checkout)", "src/components/blocks", "src/emails", "src/sms", "src/lib/messaging", "src/lib/portal", "src/lib/pass"]
/** A quoted path, or one written after an origin in a template (`${origin}/book`). blog.ts's own markdown links are held by the test above. An import path does not match. */
const BOOKING_LITERAL = /(?:["'`]|\$\{[^}]*\})\/book(?:ing)?(?=["'`?#/])/
const ALLOWED: Record<string, string> = {
  "src/components/sections/StickyBar.tsx": "HIDDEN_ON names /book as a page to hide the bar on, not a link",
  "src/app/(site)/book/page.tsx": "the Jobber page naming its own address (canonical and breadcrumb schema), not a button",
}
function files(path: string): string[] {
  if (statSync(path).isFile()) return [path]
  return readdirSync(path).flatMap((name) => files(join(path, name)))
}

describe("every booking button goes through bookLink", () => {
  it("no marketing page or section, account or pay page, shared block, email or text writes /book or /booking itself", () => {
    const offenders = [...MARKETING, ...APP].map((d) => join(ROOT, d))
      .flatMap(files)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.(test|stories)\.tsx?$/.test(f))
      .filter((f) => !(relative(ROOT, f) in ALLOWED))
      .flatMap((f) =>
        readFileSync(f, "utf8")
          .split("\n")
          .map((line, i) => [line, i] as const)
          .filter(([line]) => BOOKING_LITERAL.test(line) && !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line))
          .map(([line, i]) => `${relative(ROOT, f)}:${i + 1}  ${line.trim()}`),
      )
    expect(offenders).toEqual([])
  })
  it("catches a path written after an origin, the way an email would", () => {
    expect("button(`${d.origin}/book`, x)").toMatch(BOOKING_LITERAL)
    expect('<a href="/book?service=repair">').toMatch(BOOKING_LITERAL)
    expect('import { a } from "@/lib/booking-links"').not.toMatch(BOOKING_LITERAL)
  })
  it("the account pages hand the switch to every screen that carries a booking link (a screen left without it would keep today's link)", () => {
    const pages: [string, string][] = [["page.tsx", "HomeScreen"], ["visits/page.tsx", "VisitsScreen"], ["visits/[visitId]/page.tsx", "VisitScreen"], ["pass/page.tsx", "PassPageScreen"]]
    for (const [page, screen] of pages) expect(readFileSync(join(ROOT, "src/app/(account)/account", page), "utf8"), page).toMatch(new RegExp(`<${screen}\\b[^>]*?\\bbook=\\{await loadAccountBookLinks\\(`))
  })
  it("the allow list names only files that still hold a path", () => {
    for (const f of Object.keys(ALLOWED)) expect(readFileSync(join(ROOT, f), "utf8"), f).toMatch(BOOKING_LITERAL)
  })
})
