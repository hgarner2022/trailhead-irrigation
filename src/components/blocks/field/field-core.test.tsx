import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ActionBar, AppTabBar, ChecklistRow, ChoiceRows, ContactActions, FieldChip, FieldEmpty, FieldError, FieldHeader, GateCodeCallout, HeaderButtons, NextStopCard, OfflineBanner, PersonPicker, PhotoStrip, FieldStopRow, FieldStopList, type StopCardData } from "."
import { Sun } from "lucide-react"

const stop: StopCardData = { id: "s", street: "206 Coal Creek Dr", town: "Erie", customer: "Christopher Bishop", firstName: "Christopher", service: "Fall blowout", window: "10 am to 12 pm", gateCode: "4512", accessNote: "Side gate sticks.", directionsHref: "https://maps.example/x", callHref: "tel:+13035550103", textHref: "sms:+13035550103" }

describe("field blocks, the core", () => {
  it("ActionBar: one primary that does what it says, a quiet secondary", async () => {
    const go = vi.fn()
    const no = vi.fn()
    render(<ActionBar primary={{ label: "Mark done", onClick: go }} secondary={{ label: "Not done", onClick: no }} />)
    await userEvent.click(screen.getByRole("button", { name: "Mark done" }))
    await userEvent.click(screen.getByRole("button", { name: "Not done" }))
    expect(go).toHaveBeenCalledOnce()
    expect(no).toHaveBeenCalledOnce()
  })
  it("ActionBar: a disabled primary does nothing", async () => {
    const go = vi.fn()
    render(<ActionBar primary={{ label: "Charge $95", onClick: go, disabled: true }} />)
    await userEvent.click(screen.getByRole("button", { name: "Charge $95" }))
    expect(go).not.toHaveBeenCalled()
  })
  it("AppTabBar: four tabs, the current one is marked, a press says which", async () => {
    const onTab = vi.fn()
    render(<AppTabBar current="day" onTab={onTab} unread />)
    expect(screen.getAllByRole("button")).toHaveLength(4)
    expect(screen.getByRole("button", { name: /My day/ })).toHaveAttribute("aria-current", "page")
    await userEvent.click(screen.getByRole("button", { name: /Customers/ }))
    expect(onTab).toHaveBeenCalledWith("customers")
    expect(screen.getByLabelText("Unread")).toBeInTheDocument()
  })
  it("ChoiceRows: a radio group, the chosen one checked, a disabled one inert", async () => {
    const pick = vi.fn()
    render(<ChoiceRows legend="How" value="card" onChange={pick} options={[{ value: "card", label: "Card" }, { value: "tap", label: "Tap to Pay on iPhone", detail: "Coming soon", disabled: true }, { value: "cash", label: "Cash" }]} />)
    expect(screen.getByRole("radio", { name: "Card" })).toHaveAttribute("aria-checked", "true")
    await userEvent.click(screen.getByRole("radio", { name: /Tap to Pay/ }))
    expect(pick).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("radio", { name: "Cash" }))
    expect(pick).toHaveBeenCalledWith("cash")
  })
  it("ChecklistRow: the whole row is the checkbox", async () => {
    const on = vi.fn()
    render(<ChecklistRow label="Walk the zones" checked={false} onChange={on} />)
    await userEvent.click(screen.getByRole("checkbox", { name: "Walk the zones" }))
    expect(on).toHaveBeenCalledWith(true)
  })
  it("GateCodeCallout: shows the code and copies it; draws nothing with no way in", async () => {
    const write = vi.fn(async () => undefined)
    Object.defineProperty(navigator, "clipboard", { value: { writeText: write }, configurable: true })
    const { container, rerender } = render(<GateCodeCallout code="4512" note="Must be home." />)
    expect(screen.getByText("4512")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Copy/ }))
    expect(write).toHaveBeenCalledWith("4512")
    expect(await screen.findByText("Copied")).toBeInTheDocument()
    rerender(<GateCodeCallout />)
    expect(container).toBeEmptyDOMElement()
  })
  it("ContactActions: Directions always, Call and Text only with a number", () => {
    const { rerender } = render(<ContactActions directionsHref="https://m" street="206 Coal Creek Dr" firstName="Amy" callHref="tel:1" textHref="sms:1" />)
    expect(screen.getByRole("link", { name: "Directions to 206 Coal Creek Dr" })).toHaveAttribute("href", "https://m")
    expect(screen.getByRole("link", { name: "Call Amy" })).toBeInTheDocument()
    rerender(<ContactActions directionsHref="https://m" street="206 Coal Creek Dr" firstName="Amy" />)
    expect(screen.queryByRole("link", { name: "Call Amy" })).toBeNull()
  })
  it("NextStopCard: street, customer, gate code, a window that has passed says so, and no button of its own but the street", () => {
    render(<NextStopCard stop={stop} pastWindow />)
    expect(screen.getByText("206 Coal Creek Dr")).toBeInTheDocument()
    expect(screen.getByText("Past its window")).toBeInTheDocument()
    expect(screen.getByText("4512")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "On my way" })).toBeNull()
  })
  it("FieldStopRow: a done row carries its money word in a chip, not only a colour", async () => {
    const open = vi.fn()
    render(
      <FieldStopList label="Today">
        <FieldStopRow time="8 am" street="100 Briggs St" line="Amy · Fall blowout" done state={{ tone: "good", label: "Paid, Venmo" }} onOpen={open} name="100 Briggs St" />
      </FieldStopList>,
    )
    expect(screen.getByText("Paid, Venmo")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "100 Briggs St" }))
    expect(open).toHaveBeenCalledOnce()
  })
  it("PersonPicker: Me, each person, All; one is chosen", async () => {
    const on = vi.fn()
    render(<PersonPicker people={[{ id: "p2", name: "Tech Two" }]} value="me" onChange={on} />)
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Me", "Tech Two", "All"])
    await userEvent.click(screen.getByRole("radio", { name: "Tech Two" }))
    expect(on).toHaveBeenCalledWith("p2")
  })
  it("PhotoStrip: Add photo comes first, an error is announced", () => {
    render(<PhotoStrip photos={[{ id: "1", url: "data:image/gif;base64,R0lGODlhAQABAAAAACw=", alt: "Visit photo" }]} error="Upload failed. Try again." />)
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Add photo")
    expect(screen.getByRole("alert")).toHaveTextContent("Upload failed. Try again.")
  })
  it("states: empty, error with a retry, the offline banner counts what waits, a chip carries a word", async () => {
    const retry = vi.fn()
    render(
      <>
        <FieldEmpty icon={Sun} title="Nothing booked today." />
        <FieldError title="Couldn't load your day." onRetry={retry} />
        <OfflineBanner waiting={2} />
        <FieldChip tone="warn">Unpaid</FieldChip>
        <FieldHeader title="Today" line="Thursday" door={<HeaderButtons />} />
      </>,
    )
    expect(screen.getByText("Nothing booked today.")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(retry).toHaveBeenCalled()
    expect(screen.getByRole("status")).toHaveTextContent("No signal. 2 waiting to send.")
    expect(screen.getByText("Unpaid")).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument()
  })
})
