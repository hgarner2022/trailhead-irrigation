// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PASS_ROW_ADDED, PASS_ROW_TITLE, PassOfferRow } from "./PassOfferRow"

const turnOn = { name: "Spring turn-on", price: "$145" }
const blowout = { name: "Fall blowout", price: "$95" }

afterEach(cleanup)

describe("PassOfferRow", () => {
  it("names what is added and that the booked visit keeps its price", () => {
    const onChange = vi.fn()
    render(<PassOfferRow on={false} onChange={onChange} single={turnOn} visits={[turnOn, blowout]} />)
    expect(screen.getByText("Add your fall blowout, $95")).toBeTruthy()
    expect(screen.getByText(/Optional\. Your spring turn-on stays \$145\./)).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Add" }))
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it("names no price when the pass holds no other visit", () => {
    render(<PassOfferRow on={false} onChange={() => {}} single={blowout} visits={[blowout]} />)
    expect(screen.getByText(PASS_ROW_TITLE)).toBeTruthy()
    expect(screen.queryByText(/\$95/)).toBeNull()
  })

  it("reads added, with Remove", () => {
    const onChange = vi.fn()
    render(<PassOfferRow on onChange={onChange} single={turnOn} visits={[turnOn, blowout]} />)
    expect(screen.getByText(PASS_ROW_ADDED)).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Remove" }))
    expect(onChange).toHaveBeenCalledWith(false)
  })
})
