import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const path = vi.hoisted(() => ({ now: "/" }))
vi.mock("next/navigation", () => ({ usePathname: () => path.now }))

import { StickyBar } from "./StickyBar"

const company = { phoneTel: "tel:9705550123" }
const book = () => screen.getByRole("link", { name: "Book Online" })
const pageHrefs = { "/sprinkler-repair": "/booking?service=repair" }

describe("StickyBar", () => {
  beforeEach(() => { path.now = "/" })
  it("goes to today's Jobber page on every page when nothing is handed in (the switch off)", () => {
    path.now = "/sprinkler-repair"
    render(<StickyBar company={company} />)
    expect(book()).toHaveAttribute("href", "/book")
  })
  it("goes where the page's own button goes on a service page", () => {
    path.now = "/sprinkler-repair"
    render(<StickyBar company={company} bookHref="/booking" pageHrefs={pageHrefs} />)
    expect(book()).toHaveAttribute("href", "/booking?service=repair")
  })
  it("keeps the plain link on every other page", () => {
    render(<StickyBar company={company} bookHref="/booking" pageHrefs={pageHrefs} />)
    expect(book()).toHaveAttribute("href", "/booking")
  })
  it("stays off the pages that carry a form", () => {
    path.now = "/book"
    render(<StickyBar company={company} bookHref="/booking" pageHrefs={pageHrefs} />)
    expect(screen.queryByRole("link", { name: "Book Online" })).toBeNull()
  })
})
