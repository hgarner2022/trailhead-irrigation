// @vitest-environment node
// While Settings has the fall blowout not bookable online, every blowout booking button on the site is the line and the Season Pass button; with the switch off nothing changes.
import type { ReactElement } from "react"
import { prerenderToNodeStream } from "react-dom/static"
import { afterEach, describe, expect, it, vi } from "vitest"

const held = vi.hoisted(() => ({ links: { on: false, bookable: [] as string[] }, path: "/" }))
vi.mock("server-only", () => ({}))
vi.mock("@/db", () => ({ db: () => { throw new Error("DATABASE_URL is not set") } }))
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T,>(fn: T) => fn }))
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: vi.fn(), revalidatePath: vi.fn() }))
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), usePathname: () => held.path }))
vi.mock("@/lib/site/book-links", async (original) => {
  const real = await original<typeof import("./book-links")>()
  // loadBookLinks reads the switch and Settings; everything derived from its answer is the real code.
  return { ...real, loadBookLinks: async () => held.links }
})

import FreezePage from "@/app/(site)/first-freeze-dates/page"
import PricingPage from "@/app/(site)/pricing/page"
import BlowoutPage from "@/app/(site)/sprinkler-blowout/page"
import BlogPost from "@/app/(site)/blog/[slug]/page"
import { Header } from "@/components/sections/Header"
import { StickyBar } from "@/components/sections/StickyBar"
import { bookLinksOf } from "@/lib/booking/bookable-links"
import { BOOK_LINKS_OFF, blowoutClosed, type BookLinks } from "@/lib/booking-links"
import { getSeasonalPromo, NOT_BOOKING_BLOWOUTS } from "@/lib/nav"
import { SERVICE_LIST } from "@/lib/services"
import { DEFAULT_COMPANY } from "@/lib/settings/defaults"
import { companyOf } from "@/lib/settings/company"
import { closedBlowout } from "./book-links"

/** The catalogue with the blowout Office only (active, neither bookable nor quoted). */
const officeOnly = bookLinksOf(SERVICE_LIST.map((s) => (s.kind === "blowout" ? { ...s, bookable: false, quoteOnly: false } : s)), true)
const open = bookLinksOf(SERVICE_LIST, true)
const company = companyOf(DEFAULT_COMPANY)
// React writes an apostrophe as an entity.
const LINE = NOT_BOOKING_BLOWOUTS.replace("'", "&#x27;")

const html = async (node: ReactElement) => {
  let out = ""
  for await (const chunk of (await prerenderToNodeStream(node)).prelude) out += String(chunk)
  return out
}
const count = (text: string, part: string) => text.split(part).length - 1
const render = async (links: BookLinks, node: () => ReactElement | Promise<ReactElement>) => {
  held.links = links as typeof held.links
  return html(await node())
}
const post = (slug: string) => () => BlogPost({ params: Promise.resolve({ slug }) })
afterEach(() => { held.path = "/" })

describe("blowoutClosed", () => {
  it("only with the switch on and the blowout not bookable", () => {
    expect(blowoutClosed(BOOK_LINKS_OFF)).toBe(false)
    expect(blowoutClosed(open)).toBe(false)
    expect(blowoutClosed(officeOnly)).toBe(true)
    expect(closedBlowout(open)).toBeUndefined()
    expect(closedBlowout(officeOnly)).toEqual({ paths: ["/sprinkler-blowout", "/first-freeze-dates"], passHref: "/booking?service=season-pass" })
  })
})

describe("the pages with a blowout booking button", () => {
  it.each([
    ["/sprinkler-blowout", BlowoutPage, 2],
    ["/first-freeze-dates", FreezePage, 2],
    ["/pricing", PricingPage, 1],
    ["/blog/when-to-winterize-sprinklers-colorado", post("when-to-winterize-sprinklers-colorado"), 1],
    ["/blog/drain-backflow-preventer-before-freeze", post("drain-backflow-preventer-before-freeze"), 1],
  ] as const)("%s", async (path, page, lines) => {
    const closed = await render(officeOnly, () => page())
    expect(count(closed, LINE)).toBe(lines)
    expect(closed).toContain('href="/booking?service=season-pass"')
    expect(closed).toContain("Get a Season Pass")
    // nobody is sent to Jobber, or to the form, to book a blowout
    expect(closed).not.toContain("service=winterization")
    expect(closed).not.toContain("service=fall-blowout")

    const off = await render(BOOK_LINKS_OFF, () => page())
    expect(off).not.toContain(LINE)
    // the pricing card's link of today is the plain Jobber page
    expect(off).toContain(path === "/pricing" ? 'href="/book"' : 'href="/book?service=winterization"')
    const on = await render(open, () => page())
    expect(on).not.toContain(LINE)
    expect(on).toContain('href="/booking?service=fall-blowout"')
  })
})

describe("the header and the phone bar", () => {
  const closed = closedBlowout(officeOnly)
  it.each(["/sprinkler-blowout", "/first-freeze-dates"])("on %s: the Season Pass button, with the line in the phone bar only", async (path) => {
    held.path = path
    const header = await html(<Header company={company} closed={closed} />)
    const bar = await html(<StickyBar company={company} closed={closed} />)
    for (const out of [header, bar]) {
      expect(out).toContain('href="/booking?service=season-pass"')
      expect(out).toContain("Get a Season Pass")
      expect(out).not.toContain("Book Online")
    }
    expect(header).not.toContain(LINE)
    expect(bar).toContain(LINE)
  })
  it("every other page keeps Book Online", async () => {
    held.path = "/pricing"
    const out = (await html(<Header company={company} closed={closed} />)) + (await html(<StickyBar company={company} closed={closed} />))
    expect(out).not.toContain(LINE)
    expect(out).toContain("Book Online")
  })
})

describe("the seasonal chip", () => {
  it("says the line in the blowout months and nothing else changes", () => {
    for (const month of [8, 9, 10]) expect(getSeasonalPromo(new Date(2027, month, 15), "/book", true)).toEqual({ label: NOT_BOOKING_BLOWOUTS, href: "/sprinkler-blowout" })
    for (const month of [0, 3, 6, 11]) expect(getSeasonalPromo(new Date(2027, month, 15), "/book", true)).toEqual(getSeasonalPromo(new Date(2027, month, 15), "/book"))
  })
})
