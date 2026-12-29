import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Input } from "./input"
import { Textarea } from "./textarea"

// iOS Safari zooms the page when a field under 16px takes focus: the shared fields are 16px on a phone and 14px from md up.
describe("Input and Textarea font size", () => {
  it("renders text-base with md:text-sm, so a phone field is 16px", () => {
    render(<Input label="Email" />)
    const input = screen.getByLabelText("Email")
    expect(input.className).toContain("type-ui-body")
    expect(input.className).toContain("md:type-ui-small")
    expect(input.className.split(" ")).not.toContain("type-ui-small")
  })
  it("keeps the phone size when a caller passes its own colour or width", () => {
    render(<Input label="Zones" className="w-24 text-navy" />)
    expect(screen.getByLabelText("Zones").className).toContain("type-ui-body")
  })
  it("is at least 44 high on a phone and keeps a caller's own height (visual audit, Dec 26 2026)", () => {
    render(<Input label="Email" />)
    expect(screen.getByLabelText("Email").className.split(" ")).toEqual(expect.arrayContaining(["h-(--control)", "max-md:min-h-(--control-touch)"]))
    render(<Input label="Search" className="h-12" />)
    const tall = screen.getByLabelText("Search").className.split(" ")
    // a minimum, never a second height: `h-12` must not be left fighting an `md:h-*`
    expect(tall).toEqual(expect.arrayContaining(["h-12", "max-md:min-h-(--control-touch)"]))
    expect(tall.some((c) => /^md:h-/.test(c))).toBe(false)
  })
  it("the textarea follows the same rule", () => {
    render(<Textarea label="Access note" />)
    const area = screen.getByLabelText("Access note")
    expect(area.className).toContain("type-ui-body")
    expect(area.className).toContain("md:type-ui-small")
  })
})
