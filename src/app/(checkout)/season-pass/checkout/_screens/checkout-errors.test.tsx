// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FIXTURE_HOME } from "@/lib/places/fixture"
import { CheckoutFlow } from "./CheckoutFlow"

beforeAll(() => {
  Element.prototype.hasPointerCapture = () => false
  Element.prototype.releasePointerCapture = () => {}
  Element.prototype.scrollIntoView = () => {}
})
beforeEach(() => sessionStorage.clear())

const said = (container: HTMLElement) => [...container.querySelectorAll("[role=alert], .text-destructive, [id$=problem], [id$=error]")].map((el) => el.textContent?.trim() ?? "").filter(Boolean)

// An error is said once, under its field (Hannah, Nov 30 2026): after a Continue that could not pass, no message appears twice.
describe("the Season Pass checkout says an error once", () => {
  it("address", async () => {
    const { container } = render(<CheckoutFlow season={2027} />)
    await userEvent.setup().click(screen.getByRole("button", { name: "Continue" }))
    const all = said(container)
    expect(all.length).toBeGreaterThan(0)
    expect(new Set(all).size, all.join(" | ")).toBe(all.length)
  })
  it("contact", async () => {
    const { container } = render(<CheckoutFlow season={2027} initialStep={5} prefill={{ address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie", access: "yes", zones: 8, today: "2026-11-12" }} />)
    await userEvent.setup().click(screen.getByRole("button", { name: "Continue" }))
    const all = said(container)
    expect(all.length).toBeGreaterThan(0)
    expect(new Set(all).size, all.join(" | ")).toBe(all.length)
  })
})
