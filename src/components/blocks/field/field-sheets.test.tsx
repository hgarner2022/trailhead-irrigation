import { describe, it, expect, vi } from "vitest"
import { useState } from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { AppSignIn, BookJobSheet, CollectSheet, FieldSheet, InboxList, NewCustomerSheet, PermissionAsk, ProblemSheet, QuickCreate, QuoteSheet, UpdateRequired } from "."
import { NO_PICK } from "@/lib/booking/day-time"

const services = [{ value: "turn-on", label: "Spring turn-on", detail: "$145" }, { value: "blowout", label: "Fall blowout", detail: "$95" }]

describe("field blocks, the sheets", () => {
  it("FieldSheet: a title, a body and one primary", async () => {
    const go = vi.fn()
    render(<FieldSheet open onOpenChange={() => undefined} title="On my way" description="Texts the customer." primary={{ label: "Send text", onClick: go }}>body</FieldSheet>)
    expect(screen.getByRole("dialog", { name: "On my way" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Send text" }))
    expect(go).toHaveBeenCalledOnce()
  })
  it("CollectSheet: the amount large, the card first, an optional reference, a failure announced", async () => {
    const pick = vi.fn()
    render(<CollectSheet amount="$145" value="check" onValue={pick} line="Check number, and emails a receipt" problem="The card didn't go through. Pick another way." reference={{ label: "Check number", value: "", onChange: () => undefined }} options={[{ value: "card", label: "Charge the card as agreed", wide: true }, { value: "check", label: "Check" }, { value: "cash", label: "Cash" }, { value: "tap", label: "Tap to Pay on iPhone", detail: "Coming soon", wide: true, disabled: true }]} />)
    expect(screen.getByLabelText("Amount $145")).toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("The card didn't go through.")
    expect(screen.getByLabelText("Check number")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("radio", { name: "Cash" }))
    expect(pick).toHaveBeenCalledWith("cash")
  })
  it("ProblemSheet: a note is asked for only on Something else", async () => {
    function Host() {
      const [v, setV] = useState("could-not-get-in")
      return <ProblemSheet reasons={[{ value: "could-not-get-in", label: "Could not get in" }, { value: "other", label: "Something else" }]} value={v} onValue={setV} note="" onNote={() => undefined} />
    }
    render(<Host />)
    expect(screen.queryByLabelText("What happened")).toBeNull()
    await userEvent.click(screen.getByRole("radio", { name: "Something else" }))
    expect(screen.getByLabelText("What happened")).toBeInTheDocument()
  })
  it("BookJobSheet: find a customer in one box, then pick; a hit is one tap", async () => {
    const pick = vi.fn()
    render(<BookJobSheet query="am" onQuery={() => undefined} results={[{ id: "c1", name: "Amy Reyes", line: "(303) 555-0101" }]} onCustomer={pick} onClearCustomer={() => undefined} services={services} service="turn-on" onService={() => undefined} offers={[{ day: "2026-11-13", times: [{ start: "09:00" }] }]} day={NO_PICK} onDay={() => undefined} />)
    await userEvent.click(screen.getByRole("button", { name: /Amy Reyes/ }))
    expect(pick).toHaveBeenCalledWith("c1")
    expect(screen.getByRole("radio", { name: /Spring turn-on/ })).toHaveAttribute("aria-checked", "true")
  })
  it("QuoteSheet: the service price is a line, an odd part is one more, a sent quote shows its pill", async () => {
    const add = vi.fn()
    const base = { customer: { name: "Amy Reyes", line: "(303) 555-0101" }, services, service: "turn-on", onService: () => undefined, lines: [{ id: "base", name: "Spring turn-on", amount: "$145" }], onAddLine: add, onRemoveLine: () => undefined, total: "$145", channel: "text" as const, channels: { text: "(303) 555-0101" }, onChannel: () => undefined }
    const { rerender } = render(<QuoteSheet {...base} />)
    await userEvent.click(screen.getByRole("button", { name: "Add a line" }))
    await userEvent.type(screen.getByLabelText("Line"), "Valve")
    await userEvent.type(screen.getByLabelText("Amount"), "35")
    await userEvent.click(screen.getByRole("button", { name: "Add line" }))
    expect(add).toHaveBeenCalledWith("Valve", 35)
    rerender(<QuoteSheet {...base} sent />)
    expect(screen.getByText("Sent")).toBeInTheDocument()
  })
  it("QuickCreate, PermissionAsk, NewCustomerSheet, InboxList", async () => {
    const pick = vi.fn()
    const later = vi.fn()
    render(
      <>
        <QuickCreate onPick={pick} />
        <PermissionAsk kind="notifications" title="Tell you when a customer texts back?" line="One sentence." onLater={later} />
        <NewCustomerSheet value={{ name: "", mobile: "", street: "" }} onChange={() => undefined} />
        <InboxList items={[{ id: "1", kind: "reply", title: "Nick replied", line: "After 3?", time: "10:52 am", unread: true }]} />
      </>,
    )
    await userEvent.click(screen.getByRole("button", { name: "Send a quote" }))
    expect(pick).toHaveBeenCalledWith("quote")
    await userEvent.click(screen.getByRole("button", { name: "Not now" }))
    expect(later).toHaveBeenCalled()
    expect(screen.getByLabelText("Mobile")).toHaveAttribute("inputmode", "tel")
    expect(screen.getByLabelText("Unread")).toBeInTheDocument()
  })
  it("AppSignIn: email, then the code; Send link needs an address; UpdateRequired has one button", async () => {
    const send = vi.fn()
    const { rerender } = render(<AppSignIn onSend={send} />)
    expect(screen.getByRole("button", { name: "Send link" })).toBeDisabled()
    await userEvent.type(screen.getByLabelText("Work email"), "ryan@trailheadirrigation.com")
    await userEvent.click(screen.getByRole("button", { name: "Send link" }))
    expect(send).toHaveBeenCalledWith("ryan@trailheadirrigation.com")
    rerender(<AppSignIn step="code" email="ryan@trailheadirrigation.com" />)
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDisabled()
    await userEvent.type(screen.getByLabelText("Code"), "123456")
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled()
    rerender(<UpdateRequired />)
    expect(screen.getByRole("button", { name: "Update" })).toBeInTheDocument()
  })
})
