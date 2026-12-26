import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { PASS_SELL_WORDS, PassSellCard, passSellPrice } from "./PassSellCard"
import { PASS_BENEFITS } from "@/lib/season-pass-benefits"
import { SEASON_PASS_FROM, SEASON_PASS_VISITS, seasonPassPrice } from "@/lib/season-pass"

const price = () => document.querySelector("[data-slot=pass-sell-price]")!.textContent

describe("PassSellCard", () => {
  it("is one heading, one sentence, the three shared benefits, one price and one button", () => {
    render(<PassSellCard />)
    expect(screen.getAllByRole("heading")).toHaveLength(1)
    expect(screen.getByRole("heading", { name: PASS_SELL_WORDS.a.heading })).toBeInTheDocument()
    expect(screen.getByText(PASS_SELL_WORDS.a.sentence)).toBeInTheDocument()
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([...PASS_BENEFITS])
    expect(screen.getAllByRole("link")).toHaveLength(1)
    expect(screen.getByRole("link", { name: "Get a Season Pass" })).toHaveAttribute("href", "/season-pass")
  })

  it("with the yard unknown, gives the smallest yard's price as From, and no per-zone rule", () => {
    render(<PassSellCard />)
    expect(price()).toBe(`Up to 6 zonesFrom $${SEASON_PASS_FROM} for both visits`)
    expect(document.body.textContent).not.toMatch(/a zone|extra zone|Spring turn-on:|Fall blowout:/)
  })

  it.each([1, 4, 6, 7, 8, 9, 12, 20])("with the yard known, gives that yard's own price at %i zones", (zones) => {
    render(<PassSellCard zones={zones} />)
    expect(price()).toBe(`Your yard, ${zones} ${zones === 1 ? "zone" : "zones"}$${seasonPassPrice(zones)} for both visits`)
    expect(document.body.textContent).not.toContain("From")
  })

  it("prices from the visits Settings holds, never a literal", () => {
    const visits = SEASON_PASS_VISITS.map((v) => (v.key === "turn-on" ? { ...v, base: 155, includedZones: 7, extraZonePrice: 12 } : v))
    expect(passSellPrice(9, visits).amount).toBe(155 + 2 * 12 + 95 + 3 * 10)
    expect(passSellPrice(null, visits)).toEqual({ label: "Up to 6 zones", from: true, amount: 155 + 95 })
    expect(passSellPrice(0, visits).from).toBe(true)
  })

  it("the picture of the pass is decorative and carries the name and the season", () => {
    render(<PassSellCard firstName="Dana" season={2027} />)
    const picture = document.querySelector("[data-slot=pass-sell-picture]")!
    expect(picture).toHaveAttribute("aria-hidden")
    expect(picture.textContent).toContain("Dana")
    expect(picture.textContent).toContain("Season Pass 2027")
  })
})
