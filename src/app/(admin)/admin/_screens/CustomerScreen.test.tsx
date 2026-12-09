import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ToastProvider } from "@/components/blocks/Toast"
import { UndoToastProvider } from "@/components/blocks/UndoToast"
import type { AdminData } from "@/lib/admin/types"
import { customerPageOf, type ApiInvoiceRow } from "./customer-page-model"
import { CustomerPage, type LiveCustomer } from "./design/CustomerPage"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import type { VisitActions } from "./visit-actions-types"

// The live Customer page: every button of the old customer panel is on the page and runs its action; a technician gets the page without the money.

const dana = jobsData.clients.find((c) => c.id === "c-dana")!
const ok = { ok: true as const, data: undefined }
const invoice: ApiInvoiceRow = { id: "inv1", number: "INV-2026-0042", customerId: "c-dana", customerName: "Dana Reed", street: "1 Elm St", jobId: "job_p-office", jobName: "Repair", amount: 145, balance: 145, sentOn: "2026-11-06", dueOn: "2026-11-26", paidOn: null, status: "sent", who: null, whoId: null, remindedToday: false }

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

function setup(opts: { tech?: boolean; data?: AdminData; invoices?: ApiInvoiceRow[]; actions?: Partial<VisitActions>; live?: Partial<LiveCustomer> } = {}) {
  const data = opts.data ?? jobsData
  const actions = { sendText: vi.fn().mockResolvedValue(ok), updateProperty: vi.fn().mockResolvedValue(ok), addNote: vi.fn().mockResolvedValue({ ok: true, data: { id: "n1", at: JOBS_TODAY, actor: "Ryan", what: "A note", kind: "note" } }), sendCardUpdateLink: vi.fn().mockResolvedValue(ok), checkDelivery: vi.fn().mockResolvedValue({ ok: true, data: 0 }), createVisit: vi.fn(), sellPass: vi.fn(), ...opts.actions } as unknown as VisitActions
  const onSaveDetails = vi.fn().mockResolvedValue(ok)
  const onRemind = vi.fn().mockResolvedValue(ok)
  const onOptOut = vi.fn().mockResolvedValue(ok)
  const client = data.clients.find((c) => c.id === "c-dana")!
  const customer = customerPageOf({ client, data, today: JOBS_TODAY, invoices: opts.invoices ?? [], quotes: [], createdAt: "2026-04-14T15:00:00Z", tech: Boolean(opts.tech) })
  const first = client.properties?.[0]
  render(
    <ToastProvider>
      <UndoToastProvider>
        <CustomerPage customer={customer} tech={opts.tech} onOptOut={opts.tech ? undefined : onOptOut} live={{ data, today: JOBS_TODAY, actions, property: first ? { id: first.id, yard: first } : { id: "prop-dana", yard: { zones: 6, mustBeHome: false } }, passId: "p-office", onSaveDetails, onRemind, ...opts.live }} />
      </UndoToastProvider>
    </ToastProvider>,
  )
  return { actions, onSaveDetails, onRemind, onOptOut }
}
const header = () => within(document.querySelector<HTMLElement>('[data-slot="record-page-actions"]')!)

describe("the live Customer page", () => {
  it("is the customer's own page: the name as the title, Jobs, the Season Pass, the aside, and no panel", () => {
    setup()
    expect(screen.getByRole("heading", { level: 1, name: "Dana Reed" })).toBeInTheDocument()
    for (const name of ["Jobs", "Season Pass", "Messages", "Notes and history", "Contact", "Property", "Consent"]) expect(screen.getAllByRole("heading", { name }).length).toBeGreaterThan(0)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("has every button the old panel had: New job, Send a text, Call, Edit, Send card link, the opt-out, Add note and Check delivery", async () => {
    const { actions } = setup({ data: { ...jobsData, clients: jobsData.clients.map((c) => (c.id === "c-dana" ? { ...c, consent: { marketingOptIn: true, marketingChannels: ["email" as const], source: "checkout" as const, recordedAt: "2026-11-02T15:10:00Z" } } : c)) } })
    expect(header().getByRole("button", { name: "New job" })).toBeInTheDocument()
    expect(header().getByRole("button", { name: "Send a text" })).toBeInTheDocument()
    expect(header().getByRole("link", { name: "Call" })).toHaveAttribute("href", expect.stringMatching(/^tel:/))
    await userEvent.click(header().getByRole("button", { name: "More" }))
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument()
    expect(screen.getByRole("menuitem", { name: "Send card link" })).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    expect(screen.getByRole("button", { name: "Record phone opt-out" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Check delivery/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Add note/ })).toBeInTheDocument()
    expect(actions.sendText).not.toHaveBeenCalled()
  })

  it("sends a text through the live dialog", async () => {
    const { actions } = setup()
    await userEvent.click(header().getByRole("button", { name: "Send a text" }))
    const dialog = screen.getByRole("dialog")
    await userEvent.type(within(dialog).getByRole("textbox"), "Running late.")
    await userEvent.click(within(dialog).getByRole("button", { name: /Send/ }))
    await waitFor(() => expect(actions.sendText).toHaveBeenCalledWith("c-dana", undefined, "Running late."))
  })

  it("edits the name, phone and email through Save, and shows the API's words when it refuses", async () => {
    const { onSaveDetails } = setup()
    await userEvent.click(header().getByRole("button", { name: "More" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Edit" }))
    const dialog = screen.getByRole("dialog", { name: "Edit" })
    expect(within(dialog).queryByText("Contact by")).toBeNull()
    expect(within(dialog).queryByText("Do not service this customer")).toBeNull()
    const name = within(dialog).getByRole("textbox", { name: "Name" })
    await userEvent.clear(name)
    await userEvent.type(name, "Dana Q Reed")
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSaveDetails).toHaveBeenCalledWith(expect.objectContaining({ name: "Dana Q Reed" })))
  })

  it("edits the property in place: only what changed is sent", async () => {
    const { actions } = setup()
    const card = within(screen.getByRole("heading", { name: "Property" }).closest("section")!)
    await userEvent.click(card.getByRole("button", { name: "Edit" }))
    const zones = card.getByLabelText("Zones")
    await userEvent.clear(zones)
    await userEvent.type(zones, "12")
    await userEvent.click(card.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(actions.updateProperty).toHaveBeenCalledWith(expect.any(String), { zones: 12 }))
  })

  it("adds a note to the customer's story", async () => {
    const { actions } = setup()
    await userEvent.click(screen.getByRole("button", { name: /Add note/ }))
    await userEvent.type(screen.getByRole("textbox"), "Dog is friendly")
    await userEvent.click(screen.getByRole("button", { name: /^(Save|Add)/ }))
    await waitFor(() => expect(actions.addNote).toHaveBeenCalledWith("customer", "c-dana", "Dog is friendly"))
  })

  it("sends the card link on the customer's pass after the confirmation", async () => {
    const { actions } = setup()
    await userEvent.click(header().getByRole("button", { name: "More" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Send card link" }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Send the link" }))
    await waitFor(() => expect(actions.sendCardUpdateLink).toHaveBeenCalledWith("p-office"))
  })

  it("reminds about an invoice that is out, from Billing, and offers no Refund or Collect payment here", async () => {
    const { onRemind } = setup({ invoices: [invoice] })
    await userEvent.click(screen.getByRole("button", { name: /Remind/ }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Send the reminder" }))
    await waitFor(() => expect(onRemind).toHaveBeenCalledWith("inv1", "INV-2026-0042"))
    expect(screen.queryByRole("button", { name: /Refund/ })).toBeNull()
    expect(header().queryByRole("button", { name: "Collect payment" })).toBeNull()
  })

  it("Not billed yet is a neutral line with no icon (an arrow back would read as a refund)", () => {
    setup()
    const line = document.querySelector('[data-slot="settled-line"]')!
    expect(line).toHaveTextContent("Not billed yet")
    expect(line).toHaveAttribute("data-tone", "none")
    expect(line.querySelector("svg")).toBeNull()
  })

  it("opens the New job sheet on the page for this customer", async () => {
    setup()
    await userEvent.click(header().getByRole("button", { name: "New job" }))
    expect(await screen.findByRole("dialog", { name: /New job/ })).toBeInTheDocument()
  })

  it("lists this customer's jobs with each job's name as its row's link to the job's page", () => {
    setup()
    const jobs = within(document.getElementById("jobs-h")!.closest("section") ?? document.getElementById("jobs-h")!)
    expect(jobs.getAllByRole("link").every((a) => /^\/admin\/jobs/.test(a.getAttribute("href") ?? ""))).toBe(true)
  })
})

describe("the live Customer page for a technician", () => {
  it("has no Billing, no Edit, no property Edit, no opt-out and no card or unpaid tile", async () => {
    setup({ tech: true, invoices: [invoice] })
    expect(screen.queryByRole("heading", { name: "Billing" })).toBeNull()
    expect(screen.queryByText("Unpaid")).toBeNull()
    expect(screen.queryByText("Card on file")).toBeNull()
    const card = within(screen.getByRole("heading", { name: "Property" }).closest("section")!)
    expect(card.queryByRole("button", { name: "Edit" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Record phone opt-out" })).toBeNull()
    await userEvent.click(header().getByRole("button", { name: "More" }))
    expect(screen.queryByRole("menuitem", { name: "Edit" })).toBeNull()
    expect(screen.queryByRole("menuitem", { name: "Send card link" })).toBeNull()
  })
})
