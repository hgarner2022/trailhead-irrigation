import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it, vi } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Pass } from "@/lib/admin/types"
import { andrea, andreaTwoProperties, canceledRepairJob, dana, invoicedJob, oneOffJob, passJob, passJobCanceled, passJobCanceledVisit, passJobInsideCutoff, passJobWindowTold, pastDueJob, repairJob, TODAY } from "./account-fixtures"
import { reportFor } from "@/emails/fixtures"
import { bookingCatalogue } from "@/lib/booking/services"
import { SERVICE_LIST } from "@/lib/services"
import { DetailsScreen } from "./DetailsScreen"
import { HomeScreen } from "./HomeScreen"
import { ReceiptScreen } from "./ReceiptScreen"
import { VisitScreen } from "./VisitScreen"
import { VisitsScreen } from "./VisitsScreen"

const pass = snapshot.passes[0] as Pass
beforeAll(() => {
  // Radix's checkbox measures itself; jsdom has no ResizeObserver.
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})

const days = { v1: ["2027-04-29", "2027-04-30", "2027-05-05", "2027-05-07", "2027-05-12"], v2: ["2027-10-05", "2027-10-07"] }

describe("HomeScreen", () => {
  it("shows the next visit with Reschedule and Cancel visit, the pass card and the latest visits for a pass holder", () => {
    render(<HomeScreen customer={andrea} jobs={[passJob, repairJob]} today={TODAY} pass={pass} days={days} />)
    // booked with a day and a time: the time shows at once (Hannah, Dec 3 2026)
    expect(screen.getByRole("heading", { name: "Wednesday, April 28 at 10:30 am" })).toBeInTheDocument()
    expect(screen.queryByText("We'll text you the time the day before.")).toBeNull()
    expect(screen.getByRole("button", { name: /^Pick another day/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Cancel visit" })).toBeInTheDocument()
    expect(screen.getAllByText("Season Pass 2027").length).toBeGreaterThan(0)
    // no link repeats a tab's word (second navigation pass, Nov 21 2026): the header is the way to Visits and to the pass
    expect(screen.queryByRole("link", { name: "See all visits" })).toBeNull()
    expect(screen.queryByRole("link", { name: "See your pass" })).toBeNull()
    expect(screen.queryByRole("link", { name: "Visits" })).toBeNull()
    expect(screen.queryByText(/Jobs?\b/)).toBeNull()
  })

  it("names the window and who is coming only once it was told", () => {
    render(<HomeScreen customer={andrea} jobs={[passJobWindowTold]} today={TODAY} days={days} />)
    expect(screen.getByText("Ryan is coming.")).toBeInTheDocument()
  })

  it("inside 24 hours Text Ryan and Call Ryan replace the two buttons", () => {
    render(<HomeScreen customer={andrea} jobs={[passJobInsideCutoff]} today="2027-04-27" />)
    expect(screen.queryByRole("button", { name: /^Pick another day/ })).toBeNull()
    expect(screen.queryByRole("button", { name: "Cancel visit" })).toBeNull()
    expect(screen.getByRole("link", { name: "Text Ryan" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Call Ryan" })).toHaveAttribute("href", "tel:9706927270")
  })

  it("leads with the invoice to pay and names it past due once the day has gone", () => {
    const { rerender } = render(<HomeScreen customer={andrea} jobs={[invoicedJob]} today={TODAY} />)
    expect(screen.getByText("Repair: $145 unpaid, due Apr 22")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Pay now" })).toHaveAttribute("href", "/pay/inv_1?token=abc")
    rerender(<HomeScreen customer={andrea} jobs={[pastDueJob]} today={TODAY} />)
    expect(screen.getByText("Repair: $145 unpaid, past due since Apr 1")).toBeInTheDocument()
  })

  it("with nothing coming up, advertises what Ryan offers now in place of the empty card (Ryan, Nov 30 2026)", () => {
    render(<HomeScreen customer={dana} jobs={[repairJob]} today={TODAY} />)
    expect(screen.queryByRole("heading", { name: /Season Pass 2027/ })).toBeNull()
    expect(screen.queryByRole("heading", { name: "Nothing booked right now." })).toBeNull()
    expect(screen.getByRole("heading", { name: "Services" })).toBeInTheDocument()
    // each offer is one whole-card link into the booking with it chosen; Book a visit is the one filled button
    expect(screen.getByRole("link", { name: /^Spring turn-on/ })).toHaveAttribute("href", "/book?service=spring-turn-on")
    expect(screen.getByRole("link", { name: /^Sprinkler repair/ })).toHaveAttribute("href", "/book?service=repair")
    expect(screen.getAllByRole("link", { name: "Book a visit" })).toHaveLength(1)
    // the visits that are done stay the Visits tab's; the Season Pass is sold under the offers with an outline button
    expect(screen.queryByText("Repair")).toBeNull()
    expect(screen.getByRole("heading", { name: "Become a Season Pass holder" })).toBeInTheDocument()
  })

  it("keeps the empty card when nothing is on offer, and shows no Recent list", () => {
    render(<HomeScreen customer={dana} jobs={[]} today={TODAY} catalogue={bookingCatalogue(SERVICE_LIST, { repair: "off", "spring-turn-on": "off" })} />)
    expect(screen.getByRole("heading", { name: "Nothing booked right now." })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Recent" })).toBeNull()
  })

  it("reschedules through the action bound to the visit, and says it was moved", async () => {
    const onReschedule = vi.fn(async (_visitId: string, _day: string) => ({ ok: true as const }))
    render(<HomeScreen customer={andrea} jobs={[passJob]} today={TODAY} days={days} onReschedule={onReschedule} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    await userEvent.click(screen.getByRole("button", { name: /^Move it to/ }))
    expect(onReschedule).toHaveBeenCalledWith("v1", "2027-04-29")
    expect(await screen.findByText("We sent you the new day.")).toBeInTheDocument()
  })

  it("cancels through the action bound to the visit, with the consequence stated first", async () => {
    const onCancel = vi.fn(async (_visitId: string, _reason: string) => ({ ok: true as const }))
    render(<HomeScreen customer={andrea} jobs={[passJob]} today={TODAY} days={days} onCancel={onCancel} />)
    await userEvent.click(screen.getByRole("button", { name: "Cancel visit" }))
    expect(screen.getByText("Nothing is charged. Your Season Pass stays and this visit comes off it.")).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole("button", { name: "Cancel visit" }).at(-1)!)
    expect(onCancel).toHaveBeenCalledWith("v1", "")
    expect(await screen.findByText("Canceled. We sent you a note.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Text Ryan" })).toBeInTheDocument()
  })

  it("says so, with Text Ryan, when no open day is left", async () => {
    render(<HomeScreen customer={andrea} jobs={[passJob]} today={TODAY} days={{ v1: [] }} />)
    await userEvent.click(screen.getByRole("button", { name: /^Pick another day/ }))
    expect(screen.getByText("No open days left. Text Ryan.")).toBeInTheDocument()
  })
})

describe("VisitsScreen", () => {
  it("lists Coming up then Past in one timeline, each row a link to its visit, with a pill in the customer's words and the money word", () => {
    render(<VisitsScreen customer={andrea} jobs={[passJob, repairJob, invoicedJob]} today={TODAY} />)
    const coming = within(screen.getByRole("region", { name: "Coming up" }))
    expect(coming.getAllByRole("link", { name: /Apr 28/ })[0]).toHaveAttribute("href", "/account/visits/v1")
    expect(coming.getByText("Booked")).toBeInTheDocument()
    expect(coming.getByText("Our recommended, late October")).toBeInTheDocument()
    expect(coming.queryByText(/pick a day|coming soon/i)).toBeNull()
    expect(coming.getAllByText("$145, charged after the visit")).toHaveLength(1)
    expect(coming.getAllByText("$115, charged after the visit")).toHaveLength(1)
    const past = within(screen.getByRole("region", { name: "Past" }))
    expect(past.getAllByText("Done")).toHaveLength(2)
    expect(past.getByText("$145 · Paid")).toBeInTheDocument()
    expect(past.getByRole("link", { name: "Receipt" })).toHaveAttribute("href", "/account/receipts/pay_1")
    expect(past.getByText("Invoice sent, due Apr 22")).toBeInTheDocument()
  })

  it("keeps a canceled visit in Past as Canceled, struck through", () => {
    render(<VisitsScreen customer={andrea} jobs={[passJobCanceledVisit, canceledRepairJob]} today={TODAY} />)
    const past = within(screen.getByRole("region", { name: "Past" }))
    expect(past.getAllByText("Canceled")).toHaveLength(2)
    expect(past.getByText("Canceled Apr 10")).toHaveClass("line-through")
  })

  it("shows a canceled pass's visits as Canceled and nothing coming up", () => {
    render(<VisitsScreen customer={andrea} jobs={[passJobCanceled]} today={TODAY} />)
    expect(within(screen.getByRole("region", { name: "Coming up" })).getByText("Nothing booked right now.")).toBeInTheDocument()
    expect(within(screen.getByRole("region", { name: "Past" })).getAllByText("Canceled")).toHaveLength(2)
  })

  it("with two properties names the street under each row and filters by it", () => {
    const { rerender } = render(<VisitsScreen customer={andreaTwoProperties} jobs={[passJob, oneOffJob]} today={TODAY} />)
    expect(screen.getByRole("navigation", { name: "Property" })).toBeInTheDocument()
    expect(screen.getAllByText("12 Cottonwood Way").length).toBeGreaterThan(1)
    rerender(<VisitsScreen customer={andreaTwoProperties} jobs={[passJob, oneOffJob]} today={TODAY} street="12 Cottonwood Way" />)
    expect(within(screen.getByRole("region", { name: "Coming up" })).getAllByRole("listitem")).toHaveLength(1)
    expect(screen.getByRole("link", { name: "12 Cottonwood Way" })).toHaveAttribute("aria-current", "page")
  })

  it("says No visits yet with Book a visit when there is nothing", () => {
    render(<VisitsScreen customer={dana} jobs={[]} today={TODAY} />)
    expect(screen.getByText("No visits yet.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Book a visit" })).toBeInTheDocument()
  })

  it("reads a done visit by its done-on day and a visit in another year with the year", () => {
    const early = { ...passJob, visits: passJob.visits.map((v) => (v.id === "v1" ? { ...v, status: "completed" as const, scheduledOn: "2027-04-27", completedOn: "2026-11-17", reschedule: "no" as const, cancel: "no" as const } : v.id === "v2" ? { ...v, status: "scheduled" as const, scheduledOn: "2027-10-05" } : v)) }
    render(<VisitsScreen customer={andrea} jobs={[early]} today="2026-11-18" />)
    expect(within(screen.getByRole("region", { name: "Past" })).getByText("Tue, Nov 17")).toBeInTheDocument()
    expect(document.body.textContent).not.toContain("Apr 27")
    expect(within(screen.getByRole("region", { name: "Coming up" })).getByText("Tue, Oct 5, 2027")).toBeInTheDocument()
  })
})

describe("VisitScreen", () => {
  it("shows one visit with its day, the window promise, the price and the three things the customer may do", () => {
    render(<VisitScreen customer={andrea} job={passJob} visitId="v1" today={TODAY} days={days.v1} calendar={{ googleHref: "https://calendar.google.com/x", icsHref: "/api/visits/v1/calendar.ics?token=t" }} />)
    expect(screen.getByRole("heading", { level: 1, name: "Spring turn-on" })).toBeInTheDocument()
    expect(screen.getByText("Wednesday, April 28 at 10:30 am")).toBeInTheDocument()
    expect(screen.queryByText("We'll text you the time the day before.")).toBeNull()
    expect(screen.getByText("$145, charged to the Visa ending 4242 after the visit")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^Pick another day/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Cancel visit" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Google" })).toBeInTheDocument()
    expect(screen.getByText("You can change this until Monday, April 26, 11:59 pm.")).toBeInTheDocument()
  })

  describe("Photos", () => {
    const item = (id: string, over: Record<string, unknown> = {}) => ({ id, visitId: "v1", jobId: "j1", customerId: "c1", url: `/api/photos/${id}`, contentType: "image/jpeg", bytes: 1000, addedBy: "customer", addedByName: null, byCustomer: true, shownToCustomer: true, canRemove: true, createdAt: "2027-04-20T17:00:00Z", ...over })
    const photos = (over: Record<string, unknown> = {}) => ({ items: [item("photo_1"), item("photo_2", { addedBy: "staff", byCustomer: false, canRemove: false })], configured: true, onAdd: vi.fn(), onRemove: vi.fn().mockResolvedValue({ ok: true }), ...over })

    it("shows the customer's own photo and Ryan's marked one, with Add photo and Remove on their own only", () => {
      render(<VisitScreen customer={andrea} job={passJob} visitId="v1" today={TODAY} photos={photos() as never} />)
      const section = screen.getByRole("heading", { name: "Photos" }).closest("section")!
      expect(section.querySelectorAll('[data-slot="photo"]')).toHaveLength(2)
      expect(within(section).getAllByRole("button", { name: "Remove" })).toHaveLength(1)
      expect(within(section).getByRole("button", { name: "Add photo" })).toBeInTheDocument()
      expect(within(section).queryByRole("checkbox")).toBeNull()
      expect(within(section).getByText(/Trailhead · /)).toBeInTheDocument()
      expect(section.textContent).not.toContain("@")
    })

    it("offers no photos section when the screen is not given any", () => {
      render(<VisitScreen customer={andrea} job={passJob} visitId="v1" today={TODAY} />)
      expect(screen.queryByRole("heading", { name: "Photos" })).toBeNull()
    })

    it("keeps the photos of a canceled visit and offers no Add photo", () => {
      render(<VisitScreen customer={andrea} job={passJobCanceledVisit} visitId="v1" today={TODAY} photos={photos() as never} />)
      expect(screen.getByRole("heading", { name: "Photos" })).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Add photo" })).toBeNull()
    })

    it("has no Remove for a visit opened by a text's link", () => {
      render(<VisitScreen customer={andrea} job={passJob} visitId="v1" today={TODAY} photos={photos({ onRemove: undefined, link: "tok.en" }) as never} />)
      expect(screen.queryByRole("button", { name: "Remove" })).toBeNull()
      expect(screen.getByRole("button", { name: "Add photo" })).toBeInTheDocument()
    })

    it("says photos are not set up without the store's token", () => {
      render(<VisitScreen customer={andrea} job={passJob} visitId="v1" today={TODAY} photos={photos({ configured: false }) as never} />)
      expect(screen.getByText("Photos are not set up yet.")).toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Add photo" })).toBeNull()
    })
  })

  it("names the window and who is coming once it was told", () => {
    render(<VisitScreen customer={andrea} job={passJobWindowTold} visitId="v1" today={TODAY} days={days.v1} />)
    expect(screen.getByText("Wednesday, April 28 at 10:30 am")).toBeInTheDocument()
    expect(screen.getByText("Ryan")).toBeInTheDocument()
  })

  it("inside 24 hours offers Text Ryan with the visit named, and no buttons that act", () => {
    render(<VisitScreen customer={andrea} job={passJobInsideCutoff} visitId="v1" today="2027-04-27" />)
    expect(screen.getByRole("link", { name: "Text Ryan" }).getAttribute("href")).toContain(encodeURIComponent("my spring turn-on on Wednesday, April 28"))
    expect(screen.queryByRole("button", { name: /^Pick another day/ })).toBeNull()
  })

  it("a paid visit shows each payment with a Receipt link to our page", () => {
    render(<VisitScreen customer={andrea} job={repairJob} visitId="v3" today={TODAY} />)
    expect(screen.getByText("Paid Nov 3, card $145")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Receipt" })).toHaveAttribute("href", "/account/receipts/pay_1")
    expect(screen.getByText("Done Tuesday, November 3, 2026")).toBeInTheDocument()
  })

  it("a visit that is not in the job renders nothing", () => {
    const { container } = render(<VisitScreen customer={andrea} job={passJob} visitId="nope" today={TODAY} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe("DetailsScreen", () => {
  it("shows the contact, the yard facts and the card, with the email as read only and how to change it", () => {
    render(<DetailsScreen customer={andrea} />)
    expect(screen.getByDisplayValue("Andrea")).toBeInTheDocument()
    expect(screen.getByText("andrea.dalton@example.com")).toBeInTheDocument()
    expect(screen.getByText(/To change your email,/)).toBeInTheDocument()
    expect(screen.getByDisplayValue("4471")).toBeInTheDocument()
    expect(screen.getByDisplayValue("(970) 555-0123")).toBeInTheDocument()
    expect(screen.getByDisplayValue("(970) 555-0177")).toBeInTheDocument()
    expect(document.body.innerHTML).not.toContain("+1970")
    expect(screen.getByText("Visa ending 4242, expires 08/28")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Update your card" })).toBeInTheDocument()
    // Sign out is in the account menu, once
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull()
  })

  it("offers Add your card to a customer with none", () => {
    render(<DetailsScreen customer={dana} />)
    expect(screen.getByText("No card on file.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add your card" })).toBeInTheDocument()
  })

  it("saves the contact through the action and says it saved", async () => {
    const onSaveContact = vi.fn(async () => ({ ok: true as const }))
    render(<DetailsScreen customer={andrea} onSaveContact={onSaveContact} />)
    await userEvent.clear(screen.getByLabelText("Mobile"))
    await userEvent.type(screen.getByLabelText("Mobile"), "9705550100")
    await userEvent.click(within(document.querySelector("[data-slot=contact-form]") as HTMLElement).getByRole("button", { name: "Save your details" }))
    expect(onSaveContact).toHaveBeenCalledWith({ firstName: "Andrea", lastName: "Dalton", phone: "9705550100" })
    expect(await screen.findByText("Saved.")).toBeInTheDocument()
  })
})

describe("ReceiptScreen", () => {
  it("prints who paid, for what, how and when", () => {
    render(<ReceiptScreen receipt={{ id: "pay_2", business: { name: "Trailhead Lawn & Irrigation LLC", phone: "(970) 692-7270" }, customerName: "Andrea Dalton", address: "480 Briggs St", jobName: "Repair", lines: [{ name: "Repair", quantity: 1, unitPrice: 145 }], amount: 80, method: "check", reference: "1043", paidOn: "2027-02-12", receiptUrl: null }} />)
    expect(screen.getByText("Paid February 12, 2027")).toBeInTheDocument()
    expect(screen.getByText("Check")).toBeInTheDocument()
    expect(screen.getByText("Check number")).toBeInTheDocument()
    expect(screen.getByText("1043")).toBeInTheDocument()
    expect(screen.getByText("Receipt number")).toBeInTheDocument()
    expect(screen.getByText("R-PAY_2")).toBeInTheDocument()
    expect(screen.getByText("$80")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Print" })).toBeInTheDocument()
  })

  const paid = { id: "pay_2", business: { name: "Trailhead Lawn & Irrigation LLC", phone: "(970) 692-7270" }, customerName: "Andrea Dalton", address: "480 Briggs St", jobName: "Repair", lines: [{ name: "Repair", quantity: 1, unitPrice: 145 }], amount: 145, method: "card_now" as const, reference: null, paidOn: "2027-04-29", receiptUrl: null }

  it("carries What we did under the amount: only the checked items, never the open one, and the shared photos", () => {
    render(<ReceiptScreen receipt={{ ...paid, report: reportFor("repair", 4, 2, "") }} />)
    const heading = screen.getByRole("heading", { name: "What we did" })
    expect(heading.compareDocumentPosition(screen.getByText("Amount paid")) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
    expect(screen.getByText("Run every zone")).toBeInTheDocument()
    expect(screen.queryByText("Not done")).toBeNull()
    expect(screen.queryByText("Show you what we did")).toBeNull()
    expect(screen.getAllByRole("img", { name: /from the visit/ })).toHaveLength(2)
  })

  it("has no What we did when the receipt carries no report", () => {
    render(<ReceiptScreen receipt={paid} />)
    expect(screen.queryByRole("heading", { name: "What we did" })).toBeNull()
  })
})
