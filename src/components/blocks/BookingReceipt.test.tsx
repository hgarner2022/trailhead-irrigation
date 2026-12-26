import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { BookingReceipt } from "./BookingReceipt"

describe("BookingReceipt", () => {
  it("reads as a receipt: what and when, the facts, the money, what is due today with when the card is charged, and no way to change anything", () => {
    render(
      <BookingReceipt
        title="Spring turn-on"
        detail="8 zones"
        when="Wednesday, April 28 at 10:30 am"
        facts={[{ label: "Address", value: ["480 Briggs St", "Erie, CO 80516"] }]}
        lines={[{ name: "Price", value: "$145" }]}
        due={{ label: "Due today", value: "$0", note: ["Visa ending 4242", "Charged after the visit."] }}
        happens="We'll text a confirmation to (970) 555-0123."
      />,
    )
    expect(screen.getByRole("heading", { level: 2, name: "Spring turn-on" })).toBeInTheDocument()
    expect(screen.getByText("Wednesday, April 28 at 10:30 am")).toBeInTheDocument()
    expect(screen.getByText("Erie, CO 80516")).toBeInTheDocument()
    expect(document.querySelector("[data-slot=receipt-due]")?.textContent).toBe("$0")
    expect(document.querySelector("[data-slot=receipt-charge]")?.textContent).toBe("Visa ending 4242Charged after the visit.")
    expect(screen.queryByRole("button")).toBeNull()
    expect(screen.queryByRole("link")).toBeNull()
    expect(screen.getByText("We'll text a confirmation to (970) 555-0123.")).toBeInTheDocument()
  })
  it("a request has no due figure", () => {
    render(<BookingReceipt title="Sprinkler repair" when="No day yet." facts={[]} lines={[{ name: "Price", value: "$145 an hour" }]} happens="These days are full. We'll call you to find one." />)
    expect(document.querySelector("[data-slot=receipt-due]")).toBeNull()
  })
})
