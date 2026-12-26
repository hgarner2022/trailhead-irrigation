import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const path = vi.hoisted(() => ({ now: "/" }))
vi.mock("next/navigation", () => ({ usePathname: () => path.now }))

import { isBookHref } from "@/components/ConversionTracking"
import { Header } from "./Header"

// The header's Book Online is in the layout, so it reads the page it is on: on a service's own page it opens the booking form on that service (Hannah, Dec 26 2026), as the phone bar does.
const company = { phoneDisplay: "(970) 555-0123", phoneTel: "tel:9705550123" }
const book = { online: "/booking", turnOn: "/booking?service=spring-turn-on" }
const pageHrefs = { "/spring-turn-on": "/booking?service=spring-turn-on", "/sprinkler-blowout": "/booking?service=fall-blowout" }
const button = () => screen.getByRole("link", { name: "Book Online" })

describe("Header, Book Online", () => {
  beforeEach(() => { path.now = "/" })
  it("goes to today's Jobber page on every page when nothing is handed in (the switch off)", () => {
    path.now = "/spring-turn-on"
    render(<Header company={company} />)
    expect(button()).toHaveAttribute("href", "/book")
  })
  it("opens the form on the page's own service on a service page, still a link book_click counts", () => {
    path.now = "/sprinkler-blowout"
    render(<Header company={company} book={book} pageHrefs={pageHrefs} />)
    expect(button()).toHaveAttribute("href", "/booking?service=fall-blowout")
    expect(isBookHref(button().getAttribute("href")!)).toBe(true)
  })
  it("keeps the form's list on a page with no one service", () => {
    for (const page of ["/", "/pricing", "/services/erie"]) {
      path.now = page
      const { unmount } = render(<Header company={company} book={book} pageHrefs={pageHrefs} />)
      expect(button(), page).toHaveAttribute("href", "/booking")
      unmount()
    }
  })
})
