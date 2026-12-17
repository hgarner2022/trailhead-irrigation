import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { ReceiptScreen } from "./ReceiptScreen"

// The receipt page prints every dollar figure the one way (`usd`): an installation's line reads $1,200, never $1200 (customer journeys audit, Nov 30 2026).

const receipt = {
  id: "pay_9",
  business: { name: "Trailhead Lawn & Irrigation LLC", phone: "(970) 692-7270" },
  customerName: "Andrea Dalton",
  address: "480 Briggs St",
  jobName: "Sprinkler installation",
  lines: [{ name: "Sprinkler installation", quantity: 1, unitPrice: 1200 }],
  amount: 1200,
  method: "check" as const,
  reference: "1044",
  paidOn: "2027-05-12",
  receiptUrl: null,
}

describe("ReceiptScreen", () => {
  it("writes a line's price with a thousands separator, as the total is", () => {
    render(<ReceiptScreen receipt={receipt} />)
    expect(screen.getAllByText("$1,200").length).toBe(2)
    expect(screen.queryByText("$1200")).toBeNull()
  })

  it("draws What we did under the amount when the receipt carries a report, and nothing of it without one", () => {
    const { unmount } = render(<ReceiptScreen receipt={{ ...receipt, report: { items: [{ label: "Replaced a head", done: true }], photos: [{ url: "/api/photos/photo_2" }] } }} />)
    expect(screen.getByRole("region", { name: "What we did" })).toHaveTextContent("Replaced a head")
    expect(screen.getByRole("img", { name: "Photo 1 of 1 from the visit" })).toHaveAttribute("src", "/api/photos/photo_2")
    unmount()
    render(<ReceiptScreen receipt={receipt} />)
    expect(screen.queryByText("What we did")).toBeNull()
  })
})
