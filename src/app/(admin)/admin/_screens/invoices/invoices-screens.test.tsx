import { beforeAll, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { InvoiceScreenStandalone } from "./InvoiceScreen"
import { InvoicesScreenStandalone } from "./InvoicesScreen"
import { INVOICE_ROWS, INVOICE_TOTALS, NO_TOTALS, fakeActions, invoicePageFixture } from "./invoices-fixture"
import { INVOICE_PILL, listContext, paymentRowsOf, settledOf } from "./invoices-model"

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)" || query === "(min-width: 768px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
})

describe("the model", () => {
  it("says each status in the money words", () => {
    expect(Object.values(INVOICE_PILL).map((p) => p.label)).toEqual(["Invoice sent", "Past due", "Paid", "Refunded", "Canceled"])
    expect(listContext(INVOICE_ROWS, INVOICE_TOTALS)).toBe("4 out, $580 unpaid.")
    expect(listContext([], NO_TOTALS)).toBe("No invoices yet.")
  })
  it("reads what the payment and its refunds add up to", () => {
    const pay = { id: "p1", amount: 100, method: "card_now" as const, reference: null, status: "succeeded", paidOn: "2026-11-03", createdAt: "2026-11-03T15:00:00Z", receiptUrl: null, refundsPaymentId: null }
    const refund = { ...pay, id: "r1", amount: -40, refundsPaymentId: "p1" }
    expect(settledOf({ paymentId: "p1" }, [pay, refund])).toBe(60)
    expect(settledOf({ paymentId: null }, [pay])).toBeNull()
    const rows = paymentRowsOf({ paymentId: "p1" }, [pay, refund], { first: "Dana", card: { brand: "visa", last4: "4242" } })
    expect(rows.map((r) => [r.methodLabel, r.amount, Boolean(r.refund)])).toEqual([["Visa ending 4242", "$100", false], ["Visa ending 4242", "-$40", true]])
    expect(rows[0]!.by).toBe("Dana, online")
  })
})

describe("the Invoices list", () => {
  it("opens on Unpaid, with Paid and canceled ones a view away", () => {
    render(<InvoicesScreenStandalone rows={INVOICE_ROWS} totals={INVOICE_TOTALS} monthName="November" actions={fakeActions()} />)
    expect(screen.getByRole("tab", { name: /^Unpaid/ })).toHaveAttribute("aria-selected", "true")
    expect(screen.getAllByRole("row")).toHaveLength(INVOICE_ROWS.filter((r) => r.status === "sent" || r.status === "past-due").length + 1)
  })

  it("lists every invoice with one link a row, to the invoice's own page, and Remind only on the ones that are out", async () => {
    render(<InvoicesScreenStandalone rows={INVOICE_ROWS} totals={INVOICE_TOTALS} monthName="November" actions={fakeActions()} />)
    await userEvent.click(screen.getByRole("tab", { name: /^All/ }))
    expect(screen.getAllByRole("row")).toHaveLength(INVOICE_ROWS.length + 1)
    const first = screen.getAllByRole("row")[1]!
    const links = within(first).getAllByRole("link")
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveTextContent("INV-2026-0035")
    expect(links[0]).toHaveAttribute("href", "/admin/invoices/i35")
    expect(within(first).getByText("Past due", { selector: "[data-slot=status-pill]" })).toBeInTheDocument()
    expect(within(first).getByRole("button", { name: "Remind" })).toBeEnabled()
    const reminded = screen.getAllByRole("row").find((r) => r.textContent?.includes("INV-2026-0041"))!
    expect(within(reminded).getByRole("button", { name: "Reminded today" })).toBeDisabled()
    const paid = screen.getAllByRole("row").find((r) => r.textContent?.includes("INV-2026-0040"))!
    expect(within(paid).queryByRole("button")).toBeNull()
  })

  it("marks a customer who is Do not service beside the name in the Customer cell, as the prototype does", () => {
    const rows = INVOICE_ROWS.map((r, i) => (i === 0 ? { ...r, doNotService: true } : r))
    render(<InvoicesScreenStandalone rows={rows} totals={INVOICE_TOTALS} monthName="November" actions={fakeActions()} />)
    expect(document.querySelectorAll("[data-slot=do-not-service-dot]").length).toBeGreaterThan(0)
    expect(screen.getAllByText(", Do not service").length).toBeGreaterThan(0)
  })
  it("reads the four tiles and says so when there is nothing", () => {
    render(<InvoicesScreenStandalone rows={[]} totals={NO_TOTALS} monthName="November" actions={fakeActions()} />)
    expect(screen.getByText("No invoices yet.")).toBeInTheDocument()
    expect(screen.getByText("Nothing past due")).toBeInTheDocument()
    expect(screen.getByText("An invoice shows here when a done job is sent to be paid.")).toBeInTheDocument()
  })

  it("confirms a reminder with its exact effect, then sends it", async () => {
    const remind = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<InvoicesScreenStandalone rows={INVOICE_ROWS} totals={INVOICE_TOTALS} monthName="November" actions={fakeActions({ remind })} contacts={{ "c-i35": { first: "Joe", channel: "text", phone: "(970) 555-0123", email: "joe@example.com" } }} />)
    await userEvent.click(within(screen.getAllByRole("row")[1]!).getByRole("button", { name: "Remind" }))
    const dialog = await screen.findByRole("dialog", { name: "Send a payment reminder" })
    expect(dialog).toHaveTextContent("INV-2026-0035 by text at (970) 555-0123. Nothing else changes.")
    await userEvent.click(within(dialog).getByRole("button", { name: "Send the reminder" }))
    await waitFor(() => expect(remind).toHaveBeenCalledWith("i35", "INV-2026-0035"))
  })

  it("shows no Remind to a person who may not send one", () => {
    render(<InvoicesScreenStandalone rows={INVOICE_ROWS} totals={INVOICE_TOTALS} monthName="November" actions={fakeActions()} canRemind={false} />)
    expect(screen.queryByRole("button", { name: "Remind" })).toBeNull()
  })
})

describe("the invoice page", () => {
  it("shows a sent invoice with Send a payment reminder as the one primary and Collect payment beside it", async () => {
    const remind = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<InvoiceScreenStandalone invoice={invoicePageFixture("sent")} actions={fakeActions({ remind })} />)
    expect(screen.getByRole("heading", { level: 1, name: "INV-2026-0042" })).toBeInTheDocument()
    expect(screen.getByText("Invoice sent", { selector: "[data-slot=status-pill]" })).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Collect payment" }).length).toBeGreaterThan(0)
    await userEvent.click(screen.getAllByRole("button", { name: "Send a payment reminder" })[0]!)
    await userEvent.click(await screen.findByRole("button", { name: "Send the reminder" }))
    await waitFor(() => expect(remind).toHaveBeenCalledWith("i42", "INV-2026-0042"))
  })

  it("says Reminded today and keeps the button off once a reminder went", () => {
    render(<InvoiceScreenStandalone invoice={{ ...invoicePageFixture("sent"), remindedToday: true }} actions={fakeActions()} />)
    expect(screen.getAllByRole("button", { name: "Reminded today" })[0]).toBeDisabled()
  })

  it("records a check from Collect payment on the invoice's job", async () => {
    const record = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<InvoiceScreenStandalone invoice={invoicePageFixture("sent")} actions={fakeActions({ record })} />)
    await userEvent.click(screen.getAllByRole("button", { name: "Collect payment" })[0]!)
    const dialog = await screen.findByRole("dialog", { name: "How is this paid?" })
    expect(within(dialog).queryByText(/Charge/)).toBeNull()
    await userEvent.type(within(dialog).getByLabelText(/check number/i), "2210")
    await userEvent.click(within(dialog).getByRole("button", { name: "Record the check" }))
    await waitFor(() => expect(record).toHaveBeenCalledWith("j-i42", { method: "check", amount: 145, reference: "2210" }))
  })

  it("charges the card on file from Collect payment for exactly the invoice's total, and says a decline in the API's words", async () => {
    const chargeCard = vi.fn().mockResolvedValueOnce({ ok: false, message: "The card didn't go through. Pick another way." }).mockResolvedValue({ ok: true, data: undefined })
    render(<InvoiceScreenStandalone invoice={{ ...invoicePageFixture("sent"), card: { brand: "visa", last4: "4242" } }} actions={fakeActions({ chargeCard })} />)
    await userEvent.click(screen.getAllByRole("button", { name: "Collect payment" })[0]!)
    const dialog = await screen.findByRole("dialog", { name: "How is this paid?" })
    // the card is the first way and preselected; the effect is said before anything moves
    expect(within(dialog).getByText(/Invoice INV-2026-0042 is settled and its pay link stops working/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Charge $145 to the Visa ending 4242" }))
    await waitFor(() => expect(chargeCard).toHaveBeenCalledWith("i42"))
    expect(await within(dialog).findByText("The card didn't go through. Pick another way.")).toBeInTheDocument()
  })

  it("offers no card when the page has none or no charge action (a tech, or the list)", async () => {
    render(<InvoiceScreenStandalone invoice={{ ...invoicePageFixture("sent"), card: { brand: "visa", last4: "4242" } }} actions={fakeActions()} />)
    await userEvent.click(screen.getAllByRole("button", { name: "Collect payment" })[0]!)
    const dialog = await screen.findByRole("dialog", { name: "How is this paid?" })
    expect(within(dialog).queryByText(/Charge/)).toBeNull()
  })

  it("resends the invoice from More with the prototype's words: the same pay link, by the customer's channel", async () => {
    const resend = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<InvoiceScreenStandalone invoice={invoicePageFixture("sent")} actions={fakeActions({ resend })} />)
    const more = screen.getAllByRole("button", { name: /More/ })[0]!
    fireEvent.pointerDown(more, { button: 0, ctrlKey: false })
    fireEvent.click(more)
    await userEvent.click(await screen.findByRole("menuitem", { name: "Resend the invoice" }))
    const dialog = await screen.findByRole("dialog", { name: "Resend the invoice" })
    expect(within(dialog).getByText(/Send invoice INV-2026-0042 for \$145 to the customer again .*with the same pay link\./)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Resend the invoice" }))
    await waitFor(() => expect(resend).toHaveBeenCalledWith("i42"))
  })

  it("cancels through a destructive confirmation that says nobody is notified", async () => {
    const cancel = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<InvoiceScreenStandalone invoice={invoicePageFixture("past-due")} actions={fakeActions({ cancel })} />)
    expect(screen.getByText("Past due", { selector: "[data-slot=status-pill]" })).toBeInTheDocument()
    const more = screen.getAllByRole("button", { name: /More/ })[0]!
    fireEvent.pointerDown(more, { button: 0, ctrlKey: false })
    fireEvent.click(more)
    await userEvent.click(await screen.findByRole("menuitem", { name: "Cancel invoice" }))
    const dialog = await screen.findByRole("dialog", { name: "Cancel invoice" })
    expect(dialog).toHaveTextContent("Nobody is notified.")
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel invoice" }))
    await waitFor(() => expect(cancel).toHaveBeenCalledWith("i38"))
  })

  it("shows a paid invoice with its payment and no actions", () => {
    render(<InvoiceScreenStandalone invoice={invoicePageFixture("paid")} actions={fakeActions()} />)
    expect(screen.getAllByText("Paid", { selector: "[data-slot=status-pill]" }).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Check #2210/).length).toBeGreaterThan(0)
    expect(screen.queryByRole("button", { name: "Collect payment" })).toBeNull()
    expect(screen.queryByRole("button", { name: /payment reminder/ })).toBeNull()
  })

  it("shows a canceled invoice kept on record with nothing to do", () => {
    render(<InvoiceScreenStandalone invoice={invoicePageFixture("canceled")} actions={fakeActions()} />)
    expect(screen.getAllByText("Canceled", { selector: "[data-slot=status-pill]" }).length).toBeGreaterThan(0)
    expect(screen.queryByRole("button", { name: "Collect payment" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Cancel invoice" })).toBeNull()
  })

  it("links the customer once and the job once, and offers no note form", () => {
    render(<InvoiceScreenStandalone invoice={invoicePageFixture("sent")} actions={fakeActions()} />)
    expect(document.querySelectorAll("a[href^='/admin/customers/']")).toHaveLength(1)
    expect(document.querySelectorAll("a[href*='/admin/jobs/']")).toHaveLength(1)
    expect(screen.queryByRole("button", { name: "Add note" })).toBeNull()
  })
})
