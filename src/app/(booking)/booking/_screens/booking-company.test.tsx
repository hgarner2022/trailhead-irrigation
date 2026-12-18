// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { CompanyProvider } from "@/components/blocks/company-context"
import { FIXTURE_PLACES } from "@/lib/places/fixture"
import { companyOf } from "@/lib/settings/company"
import { BookingForm } from "./BookingForm"

// The booking form reads the business's first name and phone from Settings, Company settings (the (booking) layout's CompanyProvider): an address outside the six towns says to call.
const boulder = FIXTURE_PLACES.find((p) => p.town === "Boulder")!
const outside = { address: boulder.label, place: boulder }

describe("the booking form's phone line", () => {
  it("says the seed's name and number with no provider", () => {
    render(<BookingForm initial={{ step: "address", fields: outside }} />)
    expect(screen.getByText(/Not sure\? Call Ryan at/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "(970) 692-7270" })).toHaveAttribute("href", "tel:9706927270")
  })
  it("says the saved name and number", () => {
    render(
      <CompanyProvider company={companyOf({ phone: "+13035550199", contactName: "Sam" })}>
        <BookingForm initial={{ step: "address", fields: outside }} />
      </CompanyProvider>,
    )
    expect(screen.getByText(/Not sure\? Call Sam at/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "(303) 555-0199" })).toHaveAttribute("href", "tel:3035550199")
  })
})
