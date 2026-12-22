// @vitest-environment node
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { BOOK_LINKS_OFF } from "@/lib/booking-links"
import { CITY_RACHIO } from "@/lib/rachio-data"
import { SERVICE_LIST } from "@/lib/services"
import { bookLinksOf } from "@/lib/booking/bookable-links"
import { PAGE_BOOK_ENTRIES, pageBookLinks } from "./book-links"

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
    for (const plain of ["/", "/pricing", "/services", "/about", "/water-efficiency", "/sprinkler-installation"]) expect(links[plain], plain).toBeUndefined()
  })
  it("falls back exactly as the page's own button does: a quoted service, and the Season Pass with no Stripe key", () => {
    const quoted = SERVICE_LIST.map((s) => (s.key === "repair" || s.key === "blowout" ? { ...s, quoteOnly: true } : s))
    const links = pageBookLinks(bookLinksOf(quoted, false))!
    expect(links["/sprinkler-repair"]).toBe("/book")
    expect(links["/sprinkler-blowout"]).toBe("/book?service=winterization")
    expect(links["/season-pass"]).toBe("/contact")
    vi.stubEnv("SEASON_PASS_CHECKOUT", "on")
    expect(pageBookLinks(bookLinksOf(quoted, false))!["/season-pass"]).toBe("/season-pass/checkout?zones=6")
  })
  it("every page in the table exists and its own button uses the same entry", () => {
    for (const [path, entry] of Object.entries(PAGE_BOOK_ENTRIES)) {
      const own = join(process.cwd(), "src/app/(site)", path, "page.tsx")
      const source = readFileSync(existsSync(own) ? own : join(process.cwd(), "src/app/(site)/smart-controllers/[city]/page.tsx"), "utf8")
      expect(source, path).toContain(entry === "season-pass" ? "seasonPassLink(await loadBookLinks())" : `bookLink(book, "${entry}")`)
    }
  })
})
