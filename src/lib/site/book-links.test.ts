// @vitest-environment node
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { BOOK_LINKS_OFF } from "@/lib/booking-links"
import { CITY_RACHIO } from "@/lib/rachio-data"
import { SERVICE_LIST } from "@/lib/services"
import { bookLinksOf } from "@/lib/booking/bookable-links"
import { PAGE_BOOK_ENTRIES, PAGE_QUOTE_ENTRIES, pageBookLinks } from "./book-links"

afterEach(() => vi.unstubAllEnvs())

describe("pageBookLinks (where the phone bar goes)", () => {
  it("is nothing while the switch is off", () => {
    expect(pageBookLinks(BOOK_LINKS_OFF)).toBeUndefined()
  })
  it("on: each service page's own link, and the Season Pass with the card's default zones", () => {
    const links = pageBookLinks(bookLinksOf(SERVICE_LIST, true))!
    expect(links).toMatchObject({
      "/spring-turn-on": "/booking?service=spring-turn-on",
      "/sprinkler-tune-up": "/booking?service=inspection",
      "/sprinkler-repair": "/booking?service=repair",
      "/sprinkler-blowout": "/booking?service=fall-blowout",
      "/first-freeze-dates": "/booking?service=fall-blowout",
      "/smart-controllers": "/booking?service=rachio-install",
      "/smart-controllers/water-savings-calculator": "/booking?service=rachio-install",
      "/season-pass": "/booking?service=season-pass&zones=6",
    })
    for (const c of CITY_RACHIO) expect(links[`/smart-controllers/${c.slug}`], c.slug).toBe("/booking?service=rachio-install")
    for (const plain of ["/", "/pricing", "/services", "/about"]) expect(links[plain], plain).toBeUndefined()
  })
  it("on: a quote page's header, phone bar and strip open the form's request for that service; turned Off in Settings they keep the plain Book Online", () => {
    const links = pageBookLinks(bookLinksOf(SERVICE_LIST, true))!
    expect(links["/sprinkler-installation"]).toBe("/booking?service=install")
    expect(links["/water-efficiency"]).toBe("/booking?service=water-efficiency")
    const off = pageBookLinks(bookLinksOf(SERVICE_LIST.map((s) => (s.key === "install" ? { ...s, quoteOnly: false } : s)), true))!
    expect(off["/sprinkler-installation"]).toBeUndefined()
    for (const [path, key] of Object.entries(PAGE_QUOTE_ENTRIES)) {
      const source = readFileSync(join(process.cwd(), "src/app/(site)", path, "page.tsx"), "utf8")
      expect(source, path).toContain(`quoteLink(book, "${key}")`)
      expect(source, path).toContain(`<CTAStrip page="${path}" />`)
    }
  })
  it("falls back exactly as the page's own button does: a quoted service, and the Season Pass with no Stripe key", () => {
    const quoted = SERVICE_LIST.map((s) => (s.key === "repair" || s.key === "blowout" ? { ...s, quoteOnly: true } : s))
    const links = pageBookLinks(bookLinksOf(quoted, false))!
    expect(links["/sprinkler-repair"]).toBe("/book")
    expect(links["/sprinkler-blowout"]).toBe("/book?service=winterization")
    expect(links["/season-pass"]).toBe("/contact")
    // the old checkout is off whatever its setting says
    vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
    expect(pageBookLinks(bookLinksOf(quoted, false))!["/season-pass"]).toBe("/contact")
  })
  it("every page in the table closes with a strip that goes to the same service", () => {
    for (const path of Object.keys(PAGE_BOOK_ENTRIES)) {
      const own = join(process.cwd(), "src/app/(site)", path, "page.tsx")
      const city = !existsSync(own)
      const source = readFileSync(city ? join(process.cwd(), "src/app/(site)/smart-controllers/[city]/page.tsx") : own, "utf8")
      expect(source, path).toContain(`<CTAStrip page="${city ? "/smart-controllers" : path}" />`)
    }
    // a page with no one service keeps the plain strip
    for (const plain of ["page.tsx", "pricing/page.tsx", "services/[city]/page.tsx", "about/page.tsx"]) expect(readFileSync(join(process.cwd(), "src/app/(site)", plain), "utf8"), plain).toContain("<CTAStrip />")
  })
  it("every page in the table exists and its own button uses the same entry", () => {
    for (const [path, entry] of Object.entries(PAGE_BOOK_ENTRIES)) {
      const own = join(process.cwd(), "src/app/(site)", path, "page.tsx")
      const source = readFileSync(existsSync(own) ? own : join(process.cwd(), "src/app/(site)/smart-controllers/[city]/page.tsx"), "utf8")
      expect(source, path).toContain(entry === "season-pass" ? "seasonPassLink(await loadBookLinks())" : `bookLink(book, "${entry}")`)
    }
  })
})
