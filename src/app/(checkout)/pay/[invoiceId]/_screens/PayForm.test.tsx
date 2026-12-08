import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { PayForm, PAY_RETRY } from "./PayForm"

describe("PayForm with no connection", () => {
  it("answers 'Try again.' under the button when the request never arrives, and keeps the button", async () => {
    const action = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"))
    render(<PayForm label="Pay $95" action={action} />)
    fireEvent.click(screen.getByRole("button", { name: "Pay $95" }))
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(PAY_RETRY))
    expect(PAY_RETRY).toBe("Try again.")
    expect(screen.getByRole("button", { name: "Pay $95" })).toBeEnabled()
  })
})
