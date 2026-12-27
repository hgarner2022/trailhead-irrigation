import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { SummaryBand } from "./SummaryBand"

describe("SummaryBand", () => {
  it("shows each fact as a quiet label over a value, four across from sm and two by two on a phone", () => {
    render(<SummaryBand items={[{ label: "When", value: "Wednesday, April 28 at 10:30 am" }, { label: "Who", value: "Ryan" }, { label: "Where", value: "480 Briggs St, Erie" }, { label: "Money", value: "Paid" }]} />)
    expect(screen.getByText("When")).toBeInTheDocument()
    expect(screen.getByText("Wednesday, April 28 at 10:30 am")).toBeInTheDocument()
    const band = document.querySelector("[data-slot=summary-band]")!
    expect(band).toHaveClass("grid-cols-2", "lg:grid-cols-4")
  })

  it("sets a cell in the office's type roles by default and in the customer's own on a customer screen", () => {
    const items = [{ label: "When", value: "Wednesday, April 28 at 10:30 am", sub: "Erie" }]
    const { rerender } = render(<SummaryBand items={items} />)
    expect(screen.getByText("When")).toHaveClass("type-admin-meta")
    expect(screen.getByText("Wednesday, April 28 at 10:30 am")).toHaveClass("type-admin-card", "sm:type-heading")
    rerender(<SummaryBand audience="customer" items={items} />)
    expect(screen.getByText("When")).toHaveClass("type-meta")
    expect(screen.getByText("Wednesday, April 28 at 10:30 am")).toHaveClass("type-option", "sm:type-heading")
    expect(screen.getByText("Erie")).toHaveClass("type-meta")
    expect(document.querySelector("[class*='type-admin-']")).toBeNull()
  })
})
