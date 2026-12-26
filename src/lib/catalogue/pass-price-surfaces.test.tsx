import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { PassSellCard } from "@/components/blocks/PassSellCard"
import { bookingEntries } from "@/lib/booking/pass-entry"
import { bookingCatalogue } from "@/lib/booking/services"
import { SERVICE_LIST } from "@/lib/services"
import { passVisitsFrom, seasonPassPrice, seasonPassTable } from "@/lib/season-pass"
import { catalogueOf, rowOfDef } from "./rows"
import { pricesOf } from "./prices"
import { llmsText, pricingMdText } from "./published"

// Every place that says what a Season Pass costs, read as a customer reads it and compared with what the pass is charged at the same zone count. The turn-on includes 8 zones and the blowout 6,
// so a single "each extra zone" figure for the pass is wrong at 7 and 8 zones: each surface has to give each visit's own rule, or a price for each count.
// The account's sell card gives ONE price (Hannah, Dec 26 2026): the customer's own yard's when the account knows the zones, else the smallest yard's as "From".
const ZONES = [6, 7, 8, 9, 12]
const RULE = /\$(\d+)(?: for)? up to (\d+) zones, (?:then \$(\d+) a zone|\+\$(\d+) per additional zone)/g
/** The pass's price at a zone count from the first two rules a text gives: the turn-on's and the blowout's. */
const read = (text: string, zones: number) =>
  [...text.matchAll(RULE)].slice(0, 2).reduce((sum, [, price, included, a, b]) => sum + Number(price) + Math.max(0, zones - Number(included)) * Number(a ?? b), 0)

const rows = SERVICE_LIST.map(rowOfDef)
const cases = [
  ["the catalogue's prices", catalogueOf(rows)],
  ["prices saved in Settings", catalogueOf(rows.map((r) => (r.kind === "turn-on" ? { ...r, price: 155, includedZones: 7, extraZonePrice: 12 } : r.kind === "blowout" ? { ...r, price: 105 } : r)))],
] as const

describe.each(cases)("a Season Pass price reads the same everywhere, at %s", (_, catalogue) => {
  const p = pricesOf(catalogue)
  const visits = passVisitsFrom(catalogue)
  const charged = (zones: number) => seasonPassPrice(zones, false, visits)

  it.each(ZONES)("at %i zones", (zones) => {
    const { container } = render(<PassSellCard visits={visits} zones={zones} />)
    expect(container.querySelector("[data-slot=pass-sell-price]")!.textContent).toBe(`Your yard, ${zones} zones$${charged(zones)} for both visits`)

    const llms = llmsText(p).split("\n").find((l) => l.startsWith("- Season Pass: Two seasonal"))!
    expect(read(llms, zones)).toBe(charged(zones))

    const label = zones === 6 ? "Up to 6" : String(zones)
    const md = pricingMdText(p).split("\n").find((l) => l.startsWith(`| ${label} |`))!
    expect(md.split("|")[4]!.trim()).toBe(`**$${charged(zones)}**`)

    const table = seasonPassTable(visits, [zones])[0]!
    expect(table.turnOn + table.blowout).toBe(charged(zones))
  })

  it("no surface gives the pass one price per extra zone", () => {
    const { container } = render(<PassSellCard visits={visits} />)
    for (const text of [container.textContent!, llmsText(p)]) expect(text).not.toMatch(/for each extra zone|on the pass\)/)
    expect(container.textContent).not.toMatch(/a zone/)
    expect(container.querySelector("[data-slot=pass-sell-price]")!.textContent).toBe(`Up to 6 zonesFrom $${charged(6)} for both visits`)
  })
})

describe("the booking form's pass card", () => {
  it("gives each visit's own price", () => {
    const pass = bookingEntries(bookingCatalogue(), "2027-03-15").find((s) => s.key === "season-pass")!
    expect(pass.passVisits?.map((v) => v.price)).toEqual(["From $145", "From $95"])
  })
})
