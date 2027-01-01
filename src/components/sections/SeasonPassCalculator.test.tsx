import { describe, expect, it } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { SeasonPassCalculator } from "./SeasonPassCalculator"
import { SEASON_PASS_VISITS } from "@/lib/season-pass"

const cta = () => screen.getByRole("link", { name: "Get a Season Pass" })

describe("SeasonPassCalculator button", () => {
  it("goes where it is told, unchanged, by default", () => {
    render(<SeasonPassCalculator ctaHref="/contact" />)
    expect(cta()).toHaveAttribute("href", "/contact")
    fireEvent.change(screen.getByLabelText(/How many zones/), { target: { value: "10" } })
    expect(cta()).toHaveAttribute("href", "/contact")
  })
  it("carries the chosen zones to the checkout when asked to", () => {
    render(<SeasonPassCalculator ctaHref="/season-pass/checkout" carryZones />)
    expect(cta()).toHaveAttribute("href", "/season-pass/checkout?zones=6")
    fireEvent.change(screen.getByLabelText(/How many zones/), { target: { value: "12" } })
    expect(cta()).toHaveAttribute("href", "/season-pass/checkout?zones=12")
  })
})

describe("SeasonPassCalculator prices", () => {
  it("adds up the default visits, and the rates the page loaded when it passes them", () => {
    const { unmount } = render(<SeasonPassCalculator />)
    expect(screen.getByText("$240")).toBeInTheDocument()
    unmount()
    const visits = SEASON_PASS_VISITS.map((v) => (v.key === "turn-on" ? { ...v, base: 155 } : v))
    render(<SeasonPassCalculator visits={visits} />)
    expect(screen.getByText("$250")).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/How many zones/), { target: { value: "10" } })
    expect(screen.getByText("$310")).toBeInTheDocument()
  })
})

describe("SeasonPassCalculator add-on", () => {
  it("has no July add-on box: the add-on is chosen in the booking form", () => {
    render(<SeasonPassCalculator />)
    expect(screen.queryByRole("checkbox")).toBeNull()
    expect(screen.queryByText(/Add the/)).toBeNull()
  })
})
