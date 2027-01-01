import { beforeAll, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ToastProvider } from "@/components/blocks/Toast"
import { UndoToastProvider } from "@/components/blocks/Toast"
import type { AdminData, Client, Town } from "@/lib/admin/types"
import { customerPageOf, type ApiInvoiceRow, type ApiReply } from "./customer-page-model"
import { customerPhotosOf } from "./customer-photos"
import type { PhotoItem } from "@/lib/photos/types"
import { CustomerPage, type LiveCustomer } from "./design/CustomerPage"
import { JOBS_TODAY, jobsData, paidJobId } from "./jobs-fixture"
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

function setup(opts: { tech?: boolean; data?: AdminData; invoices?: ApiInvoiceRow[]; replies?: ApiReply[]; actions?: Partial<VisitActions>; live?: Partial<LiveCustomer> } = {}) {
  const data = opts.data ?? jobsData
  const actions = { sendText: vi.fn().mockResolvedValue(ok), updateProperty: vi.fn().mockResolvedValue(ok), addNote: vi.fn().mockResolvedValue({ ok: true, data: { id: "n1", at: JOBS_TODAY, actor: "Ryan", what: "A note", kind: "note" } }), sendCardUpdateLink: vi.fn().mockResolvedValue(ok), checkDelivery: vi.fn().mockResolvedValue({ ok: true, data: 0 }), createVisit: vi.fn(), sellPass: vi.fn(), ...opts.actions } as unknown as VisitActions
  const onSaveDetails = vi.fn().mockResolvedValue(ok)
  const onRemind = vi.fn().mockResolvedValue(ok)
  const onOptOut = vi.fn().mockResolvedValue(ok)
  const client = data.clients.find((c) => c.id === "c-dana")!
  const customer = customerPageOf({ client, data, today: JOBS_TODAY, invoices: opts.invoices ?? [], quotes: [], replies: opts.replies, createdAt: "2026-04-14T15:00:00Z", tech: Boolean(opts.tech) })
  render(
    <ToastProvider>
      <UndoToastProvider>
        <CustomerPage customer={customer} tech={opts.tech} onOptOut={opts.tech ? undefined : onOptOut} live={{ data, today: JOBS_TODAY, actions, passId: "p-office", onSaveDetails, onRemind, ...opts.live }} />
      </UndoToastProvider>
    </ToastProvider>,
  )
  return { actions, onSaveDetails, onRemind, onOptOut }
}
const header = () => within(document.querySelector<HTMLElement>('[data-slot="record-page-actions"]')!)

describe("the customer's properties", () => {
  const two = [{ id: "p1", town: "Erie" as const, address: "1 Elm St", zones: 6, mustBeHome: false }, { id: "p2", town: "Lafayette" as const, address: "311 S Public Rd", zones: 5, mustBeHome: true }]
  const withProperties = (properties: Client["properties"]): AdminData => ({ ...jobsData, clients: jobsData.clients.map((c) => (c.id === "c-dana" ? { ...c, address: properties?.[0]?.address, properties } : c)) })
  const addressOf = (p?: { address?: string; town: Town }) => ({ street: p?.address ?? "", town: p?.town ?? ("Erie" as const), provider: (async () => []) as never, save: vi.fn() })
  const cardOf = (name: string) => within(screen.getByRole("heading", { name }).closest("section")!)

  it("lists each one, one open at a time, and saves the Edit of the one it was pressed on", async () => {
    const { actions } = setup({ data: withProperties(two), live: { addressOf } })
    expect(screen.getByText(/· 2 properties$/)).toBeInTheDocument()
    const card = cardOf("Properties")
    await userEvent.click(card.getByRole("button", { name: /311 S Public Rd/ }))
    await userEvent.click(card.getByRole("button", { name: "Edit 311 S Public Rd" }))
    await userEvent.type(card.getByLabelText("Controller"), "Hunter")
    await userEvent.click(card.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(actions.updateProperty).toHaveBeenCalledWith("p2", { controller: "Hunter" }))
  })

  it("adds one with its address and what is known about the yard, and keeps the form open with the API's words when it is refused", async () => {
    const addProperty = vi.fn().mockResolvedValueOnce({ ok: false, message: "This customer already has that address." }).mockResolvedValue(ok)
    setup({ data: withProperties(two.slice(0, 1)), live: { addressOf }, actions: { addProperty } })
    const card = cardOf("Property")
    await userEvent.click(card.getByRole("button", { name: "Add property" }))
    const add = card.getByRole("button", { name: "Add property" })
    expect(add).toBeDisabled()
    await userEvent.type(card.getByRole("combobox", { name: "Address" }), "311 S Public Rd")
    await userEvent.type(card.getByLabelText("Zones"), "5")
    await userEvent.click(add)
    expect(await card.findByText("This customer already has that address.")).toBeInTheDocument()
    expect(addProperty).toHaveBeenCalledWith("c-dana", { address: "311 S Public Rd", town: "Erie" }, { zones: 5 })
    await userEvent.click(card.getByRole("button", { name: "Add property" }))
    await waitFor(() => expect(card.queryByRole("combobox", { name: "Address" })).toBeNull())
  })

  it("a customer with none can be given one, and one with no address still says so at the top", () => {
    const actions = { addProperty: vi.fn() }
    setup({ data: withProperties([]), live: { addressOf }, actions })
    expect(cardOf("Property").getByText("No property yet")).toBeInTheDocument()
    expect(cardOf("Property").getByRole("button", { name: "Add property" })).toBeInTheDocument()
    cleanup()
    setup({ data: withProperties([two[0]!, { ...two[1]!, address: "Address needed" }]), live: { addressOf }, actions })
    expect(screen.getByRole("button", { name: "Add address" })).toBeInTheDocument()
  })

  it("a technician reads them and changes nothing; a street they may not read is its city", () => {
    setup({ tech: true, data: withProperties([two[0]!, { ...two[1]!, address: undefined }]), actions: { addProperty: vi.fn() } })
    const card = cardOf("Properties")
    expect(card.getByRole("button", { name: /Lafayette/ })).toBeInTheDocument()
    expect(card.queryByText("Address needed")).toBeNull()
    expect(card.queryByRole("button", { name: /^(Edit|Add)/ })).toBeNull()
  })
})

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
    // Contact by is the Consent card's, once; the Do not service box is here
    expect(within(dialog).queryByText("Contact by")).toBeNull()
    expect(within(dialog).getByText("Do not service this customer")).toBeInTheDocument()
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

  it("sends the card link to a customer with no pass through the customer's own call", async () => {
    const sendCustomerCardLink = vi.fn().mockResolvedValue(ok)
    const { actions } = setup({ actions: { sendCustomerCardLink }, live: { passId: undefined } })
    await userEvent.click(header().getByRole("button", { name: "More" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Send card link" }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Send the link" }))
    await waitFor(() => expect(sendCustomerCardLink).toHaveBeenCalledWith("c-dana"))
    expect(actions.sendCardUpdateLink).not.toHaveBeenCalled()
  })

  it("offers no Send card link with neither a pass nor the customer's call", async () => {
    setup({ live: { passId: undefined } })
    await userEvent.click(header().getByRole("button", { name: "More" }))
    expect(screen.queryByRole("menuitem", { name: "Send card link" })).toBeNull()
  })

  it("reminds about an invoice that is out, from Billing; without the record action there is no Collect payment", async () => {
    const { onRemind } = setup({ invoices: [invoice] })
    await userEvent.click(screen.getByRole("button", { name: /Remind/ }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Send the reminder" }))
    await waitFor(() => expect(onRemind).toHaveBeenCalledWith("inv1", "INV-2026-0042"))
    expect(header().queryByRole("button", { name: "Collect payment" })).toBeNull()
  })

  it("Collect payment takes the invoice that is out: a check is one payment row on its job", async () => {
    const onRecordPayment = vi.fn().mockResolvedValue(ok)
    setup({ invoices: [invoice], live: { onRecordPayment } })
    // Collect payment takes the Call's place beside Send a text; Call is one menu away
    await userEvent.click(header().getByRole("button", { name: "Collect payment" }))
    const dialog = await screen.findByRole("dialog", { name: "How is this paid?" })
    expect(within(dialog).getByText("Invoice INV-2026-0042 · Repair · $145 unpaid")).toBeInTheDocument()
    await userEvent.type(within(dialog).getByLabelText(/check number/i), "2210")
    await userEvent.click(within(dialog).getByRole("button", { name: "Record the check" }))
    await waitFor(() => expect(onRecordPayment).toHaveBeenCalledWith("job_p-office", { method: "check", amount: 145, reference: "2210" }))
  })

  it("refunds a payment from its row after the job page's own confirmation (payments.refund)",async () => {
    const refundPayment = vi.fn().mockResolvedValue(ok)
    const data: AdminData = { ...jobsData, jobs: jobsData.jobs!.map((j) => (j.id === paidJobId ? { ...j, customerId: "c-dana" } : j)) }
    setup({ data, actions: { refundPayment } })
    await userEvent.click(screen.getByRole("button", { name: /More for the \$145 payment/ }))
    await userEvent.click(await screen.findByRole("menuitem", { name: /Refund \$145/ }))
    const dialog = await screen.findByRole("dialog", { name: "Refund $145?" })
    expect(within(dialog).getByText("Takes back the $145 recorded by Check #1038. It is a refund row on the job and nothing is deleted.")).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Refund $145" }))
    await waitFor(() => expect(refundPayment).toHaveBeenCalledWith("pay-joe"))
  })

  it("the Season Pass card says which season it was renewed from, as a link to that pass's job", () => {
    const now = jobsData.passes.find((p) => p.id === "p-office")!
    const last = { ...now, id: "p-2026", number: "TH-2026-0003", season: 2026, status: "lapsed" as const }
    setup({ data: { ...jobsData, passes: [...jobsData.passes, last], jobs: [...jobsData.jobs!, { id: "p-office", customerId: "c-dana", kind: "pass", status: "open", source: "renewal", visitIds: [], renewsJobId: "p-2026" }] } })
    const card = within(screen.getByRole("heading", { name: "Season Pass" }).closest("section")!)
    expect(card.getByText(/^Renewed from/)).toBeInTheDocument()
    expect(card.getAllByRole("link", { name: /Season Pass 2026, TH-2026-0003/ })[0]).toHaveAttribute("href", expect.stringContaining("p-2026"))
  })

  it("lists the customer's replies in the Messages card as Replied by text, beside what we sent", () => {
    setup({ replies: [{ id: "in1", direction: "in", body: "Gate will be unlocked.", at: "2026-11-12T16:00:00Z" }] })
    const card = within(screen.getByRole("heading", { name: "Messages" }).closest("section")!)
    expect(card.getAllByText("Replied by text").length).toBeGreaterThan(0)
    expect(card.getAllByText("Gate will be unlocked.").length).toBeGreaterThan(0)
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

  it("shows the Photos card with the photos the customer sent (their visits' and their request's), never ours or another customer's, and no Remove", () => {
    const photo = (id: string, customerId: string, o: Partial<PhotoItem>): PhotoItem => ({ id, visitId: "v-x", jobId: "job-x", customerId, url: `/api/photos/${id}`, contentType: "image/jpeg", bytes: 1000, addedBy: "customer", addedByName: null, byCustomer: true, shownToCustomer: false, canRemove: true, createdAt: "2026-11-06T20:00:00Z", ...o })
    const photos = [photo("ph-own", "c-dana", {}), photo("ph-req", "c-dana", { byCustomer: true, fromRequest: true, canRemove: false }), photo("ph-ours", "c-dana", { byCustomer: false, addedBy: "ryan@example.com" }), photo("ph-other", "c-other", {})]
    expect(customerPhotosOf({ photos }, "c-dana").map((p) => p.id)).toEqual(["ph-own", "ph-req"])
    setup({ data: { ...jobsData, photos } })
    const card = within(screen.getByRole("heading", { name: "Photos" }).closest("section")!)
    expect(card.getAllByRole("img")).toHaveLength(2)
    expect(card.queryByRole("button", { name: /Remove/ })).toBeNull()
  })
  it("has no Photos card when the customer sent none", () => {
    setup()
    expect(screen.queryByRole("heading", { name: "Photos" })).toBeNull()
  })

  it("lists this customer's jobs with each job's name as its row's link to the job's page", () => {
    setup()
    const jobs = within(document.getElementById("jobs-h")!.closest("section") ?? document.getElementById("jobs-h")!)
    expect(jobs.getAllByRole("link").every((a) => /^\/admin\/jobs/.test(a.getAttribute("href") ?? ""))).toBe(true)
  })
})

describe("archive, Do not service and Contact by on the live Customer page", () => {
  const nora = { id: "c-nora", firstName: "Nora", lastName: "Ortiz", town: "Erie" as const, address: "9 Oak St", email: "nora@example.com", phone: "+19705550188", jobberUrl: "", hasPass: false, app: true, properties: [{ id: "prop-nora", town: "Erie" as const, address: "9 Oak St", zones: 6, mustBeHome: false }] }
  function page(mark: Partial<AdminData["clients"][number]> = {}, opts: { tech?: boolean; id?: string } = {}) {
    const id = opts.id ?? "c-nora"
    const data: AdminData = { ...jobsData, clients: [...jobsData.clients, nora].map((c) => (c.id === id ? { ...c, ...mark } : c)) }
    const client = data.clients.find((c) => c.id === id)!
    const onArchive = vi.fn().mockResolvedValue(ok)
    const onUnarchive = vi.fn().mockResolvedValue(ok)
    const onContactBy = vi.fn().mockResolvedValue(ok)
    const onSaveDetails = vi.fn().mockResolvedValue(ok)
    const customer = customerPageOf({ client, data, today: JOBS_TODAY, invoices: [], quotes: [], createdAt: "2026-04-14T15:00:00Z", tech: Boolean(opts.tech) })
    render(
      <ToastProvider>
        <UndoToastProvider>
          <CustomerPage customer={customer} tech={opts.tech} live={{ data, today: JOBS_TODAY, actions: {} as VisitActions, onSaveDetails, onRemind: vi.fn(), ...(opts.tech ? {} : { onArchive, onUnarchive, onContactBy }) }} />
        </UndoToastProvider>
      </ToastProvider>,
    )
    return { onArchive, onUnarchive, onContactBy, onSaveDetails }
  }

  it("offers Sell a Season Pass to a customer whose pass was canceled, and not to one who holds a pass", async () => {
    const held = jobsData.passes.find((p) => p.status === "active")!
    const more = async (status: "active" | "cancelled") => {
      const data: AdminData = { ...jobsData, passes: jobsData.passes.filter((p) => p.clientId !== held.clientId || p.id === held.id).map((p) => (p.id === held.id ? { ...p, status } : p)) }
      const client = data.clients.find((c) => c.id === held.clientId)!
      const customer = customerPageOf({ client, data, today: JOBS_TODAY, invoices: [], quotes: [], createdAt: "2026-04-14T15:00:00Z", tech: false })
      const { unmount } = render(<ToastProvider><UndoToastProvider><CustomerPage customer={customer} live={{ data, today: JOBS_TODAY, actions: {} as VisitActions, onSaveDetails: vi.fn(), onRemind: vi.fn() }} /></UndoToastProvider></ToastProvider>)
      await userEvent.click(screen.getAllByRole("button", { name: "More" })[0]!)
      const items = (await screen.findAllByRole("menuitem")).map((i) => i.textContent)
      unmount()
      return items
    }
    expect(await more("active")).not.toContain("Sell a Season Pass")
    expect(await more("cancelled")).toContain("Sell a Season Pass")
  })

  it("records the customer's answer about tips and offers by email: on through the dialog with how they said yes, off at once; no switch for texts, none for a tech", async () => {
    const onEmailOffers = vi.fn().mockResolvedValue(ok)
    const data: AdminData = { ...jobsData, clients: [...jobsData.clients, nora] }
    const customer = customerPageOf({ client: nora, data, today: JOBS_TODAY, invoices: [], quotes: [], createdAt: "2026-04-14T15:00:00Z", tech: false })
    const { unmount } = render(
      <ToastProvider>
        <UndoToastProvider>
          <CustomerPage customer={customer} live={{ data, today: JOBS_TODAY, actions: {} as VisitActions, onSaveDetails: vi.fn(), onRemind: vi.fn(), onEmailOffers }} />
        </UndoToastProvider>
      </ToastProvider>,
    )
    expect(screen.queryByRole("switch", { name: "Marketing text" })).toBeNull()
    await userEvent.click(screen.getByRole("switch", { name: "Marketing email" }))
    const dialog = screen.getByRole("dialog", { name: "Opt Nora in to marketing email" })
    await userEvent.selectOptions(within(dialog).getByRole("combobox", { name: "How did they say yes?" }), "They asked me by phone")
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Note" }), "Wants the spring tips")
    await userEvent.click(within(dialog).getByRole("button", { name: "Opt in to email" }))
    await waitFor(() => expect(onEmailOffers).toHaveBeenCalledWith(true, "They asked me by phone. Wants the spring tips"))
    expect(await screen.findByText("Marketing email turned on for Nora")).toBeInTheDocument()
    unmount()
    // on: off is at once
    const onCustomer = customerPageOf({ client: { ...nora, consent: { marketingOptIn: true, marketingChannels: ["email"], source: "admin", recordedAt: "2026-11-10T15:00:00Z" } } as typeof nora, data, today: JOBS_TODAY, invoices: [], quotes: [], createdAt: "2026-04-14T15:00:00Z", tech: false })
    render(
      <ToastProvider>
        <UndoToastProvider>
          <CustomerPage customer={onCustomer} live={{ data, today: JOBS_TODAY, actions: {} as VisitActions, onSaveDetails: vi.fn(), onRemind: vi.fn(), onEmailOffers }} />
        </UndoToastProvider>
      </ToastProvider>,
    )
    await userEvent.click(screen.getByRole("switch", { name: "Marketing email" }))
    await waitFor(() => expect(onEmailOffers).toHaveBeenLastCalledWith(false))
    expect(await screen.findByText("Marketing email turned off for Nora")).toBeInTheDocument()
  })
  it("a tech gets no marketing switch", () => {
    page({}, { tech: true })
    expect(screen.queryByRole("switch")).toBeNull()
  })

  it("archives from More after the confirmation, in the page's words, with Undo", async () => {
    const { onArchive, onUnarchive } = page()
    await userEvent.click(header().getByRole("button", { name: "More" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Archive customer" }))
    const dialog = screen.getByRole("dialog", { name: "Archive customer" })
    expect(within(dialog).getByText("Archive Nora Ortiz? They leave the Customers list until Show archived is on. New work brings them back.")).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Archive customer" }))
    await waitFor(() => expect(onArchive).toHaveBeenCalledTimes(1))
    expect(await screen.findByText("Archived Nora Ortiz")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Undo" }))
    await waitFor(() => expect(onUnarchive).toHaveBeenCalledTimes(1))
  })

  it("shows the API's refusal in the dialog and archives nothing", async () => {
    const { onArchive } = page()
    onArchive.mockResolvedValue({ ok: false, message: "Open jobs: Repair. Finish or cancel them first." })
    await userEvent.click(header().getByRole("button", { name: "More" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Archive customer" }))
    await userEvent.click(within(screen.getByRole("dialog", { name: "Archive customer" })).getByRole("button", { name: "Archive customer" }))
    expect(await screen.findByText("Open jobs: Repair. Finish or cancel them first.")).toBeInTheDocument()
    expect(screen.queryByText("Archived Nora Ortiz")).toBeNull()
  })

  it("refuses in the dialog while a job is open, naming it, with nothing to confirm", async () => {
    const { onArchive } = page({}, { id: "c-dana" })
    await userEvent.click(header().getByRole("button", { name: "More" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Archive customer" }))
    const dialog = screen.getByRole("dialog", { name: "Archive customer" })
    expect(within(dialog).getByText(/^Open jobs: .*Finish or cancel them first\.$/)).toBeInTheDocument()
    expect(within(dialog).queryByRole("button", { name: "Archive customer" })).toBeNull()
    expect(onArchive).not.toHaveBeenCalled()
  })

  it("an archived customer reads Archived, with the day in the banner, Unarchive, and no Archive customer under More", async () => {
    const { onUnarchive } = page({ archivedAt: "2026-11-06T17:00:00Z" })
    expect(screen.getByText("Archived Nov 6. New work brings them back.")).toBeInTheDocument()
    expect(document.querySelector('[data-slot="status-pill"]')).toHaveTextContent("Archived")
    await userEvent.click(header().getByRole("button", { name: "More" }))
    expect(screen.queryByRole("menuitem", { name: "Archive customer" })).toBeNull()
    await userEvent.keyboard("{Escape}")
    await userEvent.click(screen.getByRole("button", { name: "Unarchive" }))
    await waitFor(() => expect(onUnarchive).toHaveBeenCalledTimes(1))
    expect(await screen.findByText("Nora is back on the Customers list")).toBeInTheDocument()
  })

  it("shows the Do not service tag, and Edit saves the box and its reason", async () => {
    const { onSaveDetails } = page({ doNotService: { reason: "Two unpaid invoices" } })
    expect(screen.getByTitle("Do not service: Two unpaid invoices")).toBeInTheDocument()
    await userEvent.click(header().getByRole("button", { name: "More" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Edit" }))
    const dialog = screen.getByRole("dialog", { name: "Edit" })
    expect(within(dialog).getByRole("checkbox")).toBeChecked()
    const reason = within(dialog).getByRole("textbox", { name: /Reason/ })
    await userEvent.clear(reason)
    await userEvent.type(reason, "Asked us not to come back")
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSaveDetails).toHaveBeenCalledWith(expect.objectContaining({ dns: { reason: "Asked us not to come back" } })))
  })

  it("Edit with the box unticked sends no mark", async () => {
    const { onSaveDetails } = page({ doNotService: {} })
    await userEvent.click(header().getByRole("button", { name: "More" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Edit" }))
    const dialog = screen.getByRole("dialog", { name: "Edit" })
    await userEvent.click(within(dialog).getByRole("checkbox"))
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(onSaveDetails).toHaveBeenCalledTimes(1))
    expect(onSaveDetails.mock.calls[0]![0]).not.toHaveProperty("dns")
  })

  it("Contact by shows what happens today for a customer never asked, and saves a change at once", async () => {
    const { onContactBy } = page()
    const select = screen.getByRole("combobox", { name: /Contact by/ })
    expect(select).toHaveValue("both")
    await userEvent.selectOptions(select, "email")
    await waitFor(() => expect(onContactBy).toHaveBeenCalledWith("email"))
    expect(await screen.findByText("Nora will be contacted by email")).toBeInTheDocument()
  })

  it("Contact by shows the stored answer, and goes back when the API refuses", async () => {
    const { onContactBy } = page({ contactBy: "email" })
    onContactBy.mockResolvedValue({ ok: false, message: "This is for an admin" })
    const select = screen.getByRole("combobox", { name: /Contact by/ })
    expect(select).toHaveValue("email")
    await userEvent.selectOptions(select, "text")
    expect(await screen.findByText("This is for an admin")).toBeInTheDocument()
    expect(select).toHaveValue("email")
  })

  it("a technician reads the mark, the banner and Contact by, and changes none of them", async () => {
    page({ archivedAt: "2026-11-06T17:00:00Z", doNotService: {}, contactBy: "email" }, { tech: true })
    expect(screen.getByText("Archived Nov 6. New work brings them back.")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Unarchive" })).toBeNull()
    expect(screen.getByTitle("Do not service")).toBeInTheDocument()
    expect(screen.queryByRole("combobox", { name: /Contact by/ })).toBeNull()
    expect(document.querySelector('[data-slot="contact-by"]')).toHaveTextContent("Contact byEmail")
    await userEvent.click(header().getByRole("button", { name: "More" }))
    expect(screen.queryByRole("menuitem", { name: "Archive customer" })).toBeNull()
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

  it("has no Collect payment even with an invoice out (docs/ROLES.md)", () => {
    setup({ tech: true, invoices: [invoice], live: { onRecordPayment: vi.fn() } })
    expect(header().queryByRole("button", { name: "Collect payment" })).toBeNull()
  })
})
