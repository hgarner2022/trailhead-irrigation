// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { BLOG_POSTS } from "@/lib/blog"
import { SERVICE_LIST } from "@/lib/services"
import { BOOK_ENTRIES, BOOK_LINKS_OFF, bookLink, bookLinkForPath, withZones, type BookLinks } from "./booking-links"
import { bookLinksOf } from "./site/book-links"

// The default catalogue (Settings' seed): every entry is "Book a day" but water efficiency, installation, larger repair and lights (We quote)
// and aeration (Off).
const ON: BookLinks = bookLinksOf(SERVICE_LIST, true)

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

// The sweep: a marketing file that writes a booking path itself bypasses the switch. Only nav.ts names them (JOBBER_BOOK_PATH, BOOKING_PATH).
const ROOT = process.cwd()
const MARKETING = ["src/app/(site)", "src/components/sections", "src/app/global-not-found.tsx", "src/app/(checkout)/not-found.tsx", "src/lib/blog.ts", "src/lib/city-data.ts", "src/lib/seo.ts"]
/** A quoted path, or a markdown link outside blog.ts (blog.ts's own are held by the test above). */
const BOOKING_LITERAL = /["'`]\/book(?:ing)?(?=["'`?#/])/
const ALLOWED: Record<string, string> = {
  "src/components/sections/StickyBar.tsx": "HIDDEN_ON names /book as a page to hide the bar on, not a link",
}
function files(path: string): string[] {
  if (statSync(path).isFile()) return [path]
  return readdirSync(path).flatMap((name) => files(join(path, name)))
}

describe("every booking button goes through bookLink", () => {
  it("no marketing page or section writes /book or /booking itself", () => {
    const offenders = MARKETING.map((d) => join(ROOT, d))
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
  it("the allow list names only files that still hold a path", () => {
    for (const f of Object.keys(ALLOWED)) expect(readFileSync(join(ROOT, f), "utf8"), f).toMatch(BOOKING_LITERAL)
  })
})
