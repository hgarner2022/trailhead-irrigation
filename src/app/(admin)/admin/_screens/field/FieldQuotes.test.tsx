import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QuoteLinks } from "./FieldQuotes"

describe("QuoteLinks", () => {
  it("opens the office's quote, quote-job and quote-list links inside the field's shell and leaves other links alone", async () => {
    const q = vi.fn()
    const j = vi.fn()
    const l = vi.fn()
    render(
      <QuoteLinks onQuote={q} onJob={j} onList={l}>
        <a href="/admin/quotes?quote=Q-2026-0007">quote</a>
        <a href="/admin/jobs?job=qj-0007">job</a>
        <a href="/admin/quotes">list</a>
        <a href="/elsewhere" onClick={(e) => e.preventDefault()}>other</a>
      </QuoteLinks>,
    )
    await userEvent.click(screen.getByText("quote"))
    await userEvent.click(screen.getByText("job"))
    await userEvent.click(screen.getByText("list"))
    await userEvent.click(screen.getByText("other"))
    expect(q).toHaveBeenCalledWith("Q-2026-0007")
    expect(j).toHaveBeenCalledWith("qj-0007")
    expect(l).toHaveBeenCalledTimes(1)
    expect(q).toHaveBeenCalledTimes(1)
  })
})
