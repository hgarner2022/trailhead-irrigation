import { afterEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { QuoteEditor } from "./QuoteEditor"
import { fixtureQuote } from "./quote-fixtures"

// The office editor on a desktop is unchanged by the field work: the line's name is plain text and its price is a box. Only below sm (a phone) the name and the price are tap targets that open the line editor.
const q = fixtureQuote("Q-2026-0004")
const props = () => ({ quote: q, onPrice: vi.fn(), onCancelLine: vi.fn(), onRestoreLine: vi.fn(), onEditLine: vi.fn(), onAddLine: vi.fn(), onDeposit: vi.fn(), onSend: vi.fn() })
const phone = (is: boolean) => vi.stubGlobal("matchMedia", (query: string) => ({ matches: is && query === "(max-width: 639px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
afterEach(() => vi.unstubAllGlobals())

describe("QuoteEditor line row", () => {
  it("desktop: pressing the name does nothing, the name is not a button, the price is a box", () => {
    phone(false)
    const p = props()
    render(<QuoteEditor {...p} />)
    const name = q.lines.find((l) => !l.canceled)!.name
    expect(screen.queryByRole("button", { name: new RegExp(`^${name}`) })).toBeNull()
    fireEvent.click(screen.getByText(name))
    expect(p.onEditLine).not.toHaveBeenCalled()
    expect(screen.getByLabelText(`Price for ${name}`)).toBeInstanceOf(HTMLInputElement)
  })
  it("phone: the name and the price text open the line editor", () => {
    phone(true)
    const p = props()
    render(<QuoteEditor {...p} />)
    const line = q.lines.find((l) => !l.canceled)!
    fireEvent.click(screen.getByText(line.name))
    expect(p.onEditLine).toHaveBeenCalledWith(line.id)
    fireEvent.click(screen.getByRole("button", { name: `Edit price for ${line.name}` }))
    expect(p.onEditLine).toHaveBeenCalledTimes(2)
  })
})
