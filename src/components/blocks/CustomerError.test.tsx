import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { CustomerError, CUSTOMER_ERROR_TITLE } from "./CustomerError"

describe("CustomerError", () => {
  it("is a page heading with Try again, Text Ryan and Call Ryan, and Try again calls the boundary's reset", () => {
    const onRetry = vi.fn()
    const { container } = render(<CustomerError onRetry={onRetry} />)
    expect(screen.getByRole("heading", { level: 1, name: CUSTOMER_ERROR_TITLE })).toBeInTheDocument()
    expect(CUSTOMER_ERROR_TITLE).toBe("Something went wrong")
    expect(screen.getByRole("link", { name: /Text Ryan/ }).getAttribute("href")).toMatch(/^sms:\+19706927270/)
    expect(screen.getByRole("link", { name: /Call Ryan/ })).toHaveAttribute("href", "tel:9706927270")
    expect(container.querySelector("svg[aria-hidden]")).not.toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it("shows a line only when one is given", () => {
    const { rerender } = render(<CustomerError onRetry={() => {}} />)
    expect(screen.queryByText("A line")).toBeNull()
    rerender(<CustomerError onRetry={() => {}} line="A line" />)
    expect(screen.getByText("A line")).toBeInTheDocument()
  })
})
