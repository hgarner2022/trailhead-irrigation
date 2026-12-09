import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"

const push = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))
import { JobQuoteLink } from "./JobQuoteLink"

beforeEach(() => push.mockClear())

describe("the link from a job that needs a quote", () => {
  it("makes (or finds) the job's one quote and opens its page", async () => {
    const openQuote = vi.fn(async () => ({ ok: true as const, data: { id: "q9" } }))
    render(<JobQuoteLink jobId="j1" openQuote={openQuote} />)
    fireEvent.click(screen.getByRole("button", { name: "Open quote" }))
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/quotes/q9"))
    expect(openQuote).toHaveBeenCalledWith("j1")
  })
  it("says why in the API's words and stays where it is when it is refused", async () => {
    render(<JobQuoteLink jobId="j1" openQuote={async () => ({ ok: false as const, message: "This job was already sold, so it needs no quote" })} />)
    fireEvent.click(screen.getByRole("button", { name: "Open quote" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("This job was already sold, so it needs no quote")
    expect(push).not.toHaveBeenCalled()
  })
})
