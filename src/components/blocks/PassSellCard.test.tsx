import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { PassSellCard } from "./PassSellCard"
import { PASS_BENEFITS } from "@/lib/season-pass-benefits"
import { SEASON_PASS_FROM } from "@/lib/season-pass"

describe("PassSellCard", () => {
  it("sells the two visits, the days picked when you reserve, repair priority and each visit's own price rule, with one button", () => {
    render(<PassSellCard />)
    for (const line of PASS_BENEFITS) expect(screen.getByText(line)).toBeInTheDocument()
    expect(screen.getByText(`From $${SEASON_PASS_FROM} for up to 6 zones.`)).toBeInTheDocument()
    expect(screen.getByText("Spring turn-on: $145 up to 8 zones, then $10 a zone")).toBeInTheDocument()
    expect(screen.getByText("Fall blowout: $95 up to 6 zones, then $10 a zone")).toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(1)
    expect(screen.getByRole("link", { name: "Get a Season Pass" })).toHaveAttribute("href", "/season-pass")
  })
})
