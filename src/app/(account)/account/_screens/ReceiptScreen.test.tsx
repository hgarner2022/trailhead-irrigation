import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { ReceiptScreen } from "./ReceiptScreen"

// The receipt page prints every dollar figure the one way (`usd`): an installation's line reads $1,200, never $1200 (customer journeys audit, Nov 30 2026).

const receipt = {
  id: "pay_9",
  business: { name: "Trailhead Lawn & Irrigation LLC", phone: "(970) 692-7270" },
  customerName: "Andrea Lopez",
  address: "412 Briggs Street",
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
})
