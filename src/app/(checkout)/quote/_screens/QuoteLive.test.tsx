import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { QuoteViewOutType } from "@/api/v1/quotes/schemas"
import { QuoteLive } from "./QuoteLive"

const view: QuoteViewOutType = {
  id: "q1", number: "Q-2027-0001", firstName: "Andrea", serviceName: "Christmas lights", address: "212 Spruce Ct",
  lines: [{ name: "Roofline lights", description: "Front of the house.", quantity: 1, unitPrice: 900 }, { name: "Porch columns", description: null, quantity: 1, unitPrice: 300 }],
  amount: 1200, tax: 0, total: 1200, status: "open", decidedOn: null,
}
const done = (status: QuoteViewOutType["status"]) => async () => ({ ok: true as const, view: { ...view, status } })

describe("the live quote page", () => {
  it("draws the quote: the service, the street, the lines, the total, Approve and Decline", () => {
    render(<QuoteLive view={view} approve={done("approved")} decline={done("declined")} />)
    expect(screen.getByText("Hi Andrea, here is quote Q-2027-0001 for Christmas lights at 212 Spruce Ct.")).toBeInTheDocument()
    expect(screen.getByText("Roofline lights")).toBeInTheDocument()
    expect(screen.getByText("$1,200")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Approve" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Decline" })).toBeInTheDocument()
    expect(screen.queryByText(/deposit/i)).toBeNull()
    expect(screen.queryByText(/job|stage/i)).toBeNull()
  })

  it("adds a Tax line only when the quote carries tax", () => {
    const { unmount } = render(<QuoteLive view={view} approve={done("approved")} decline={done("declined")} />)
    expect(screen.queryByText("Tax")).toBeNull()
    unmount()
    render(<QuoteLive view={{ ...view, tax: 96, total: 1296 }} approve={done("approved")} decline={done("declined")} />)
    expect(screen.getByText("Tax")).toBeInTheDocument()
    expect(screen.getByText("$96")).toBeInTheDocument()
  })

  it("approves once however fast it is pressed, then shows Approved with no card step", async () => {
    const approve = vi.fn(done("approved"))
    render(<QuoteLive view={view} approve={approve} decline={done("declined")} />)
    const button = screen.getByRole("button", { name: "Approve" })
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() => expect(screen.getByText("Approved")).toBeInTheDocument())
    expect(approve).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("button", { name: "Add your card" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull()
  })

  it("asks before declining, and says it was declined", async () => {
    const decline = vi.fn(done("declined"))
    render(<QuoteLive view={view} approve={done("approved")} decline={decline} />)
    fireEvent.click(screen.getByRole("button", { name: "Decline" }))
    expect(decline).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog", { name: "Decline this quote?" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Decline the quote" }))
    await waitFor(() => expect(screen.getByText("You declined this quote.")).toBeInTheDocument())
    expect(decline).toHaveBeenCalledTimes(1)
  })

  it("keeps the quote open and says so when the call fails", async () => {
    render(<QuoteLive view={view} approve={async () => ({ ok: false, message: "Try again." })} decline={done("declined")} />)
    fireEvent.click(screen.getByRole("button", { name: "Approve" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again.")
    expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled()
  })

  it.each([
    ["replaced", "This quote was replaced."],
    ["archived", "This quote link is old or wrong."],
    ["declined", "You declined this quote."],
  ] as const)("a %s quote offers no Approve and says so", (status, words) => {
    render(<QuoteLive view={{ ...view, status }} approve={done("approved")} decline={done("declined")} />)
    expect(screen.getByText(words)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull()
  })
})
