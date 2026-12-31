import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import userEvent from "@testing-library/user-event"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import type { QuotePageData } from "@/lib/admin/requests-quotes-data"
import { approvedJobOf, quoteRecordOf, requestDataOf, type QuoteParty } from "@/lib/admin/requests-quotes"
import type { QuoteOutType } from "@/api/v1/quotes/schemas"
import type { RequestOutType } from "@/api/v1/requests/schemas"

// The live Request, Request list, Quote and Quote list screens over the API's own shapes, with the server actions replaced: what each press asks of the API, what the page does with the answer, and what the
// live page leaves out (a channel to choose) because the API does not have it. The note box on a request and a quote is `events.note` about it.
const push = vi.fn()
const replace = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace, refresh: vi.fn() }), usePathname: () => "/admin/quotes/q1" }))
const actions = vi.hoisted(() => ({
  markRequestSeen: vi.fn(async () => ({ ok: true, data: undefined })),
  startQuote: vi.fn(async () => ({ ok: true, data: { id: "q-new", number: "Q-2027-0003", customerId: "c-new" } }) as { ok: true; data: { id: string; number: string; customerId: string } } | { ok: false; message: string }),
  archiveRequest: vi.fn(async () => ({ ok: true, data: undefined }) as { ok: true; data: undefined } | { ok: false; message: string }),
  createJobFromRequest: vi.fn(async () => ({ ok: true, data: { jobId: "j-new", customerId: "c-new" } }) as { ok: true; data: { jobId: string; customerId: string } } | { ok: false; message: string }),
  createQuote: vi.fn(async (_o: unknown) => ({ ok: true, data: { id: "q-made", number: "Q-2027-0009", customerId: "c9" } }) as { ok: true; data: { id: string; number: string; customerId: string } } | { ok: false; message: string }),
  saveQuoteLines: vi.fn(async () => ({ ok: true, data: undefined }) as { ok: true; data: undefined } | { ok: false; message: string }),
  saveQuoteDeposit: vi.fn(async (_id: string, _deposit: unknown) => ({ ok: true, data: undefined }) as { ok: true; data: undefined } | { ok: false; message: string }),
  changeQuoteService: vi.fn(async () => ({ ok: true, data: undefined })),
  sendQuote: vi.fn(async () => ({ ok: true, data: undefined }) as { ok: true; data: undefined } | { ok: false; message: string }),
  remindQuote: vi.fn(async () => ({ ok: true, data: undefined })),
  reviseQuote: vi.fn(async () => ({ ok: true, data: { id: "q-rev", number: "Q-2027-0004" } })),
  markQuoteApproved: vi.fn(async (_id: string, _tell: boolean, _deposit?: unknown) => ({ ok: true, data: { jobId: "j1" } })),
  archiveQuote: vi.fn(async () => ({ ok: true, data: undefined })),
  addRecordNote: vi.fn(async (_about: string, _id: string, text: string) => ({ ok: true, data: { id: "evt-n", at: "2027-05-07T20:00:00.000Z", actor: "Ryan", what: text, kind: "event", note: text } }) as { ok: true; data: { id: string; at: string; actor: string; what: string; kind: "event"; note: string } } | { ok: false; message: string }),
}))
vi.mock("../(shell)/requests-quotes-actions", () => actions)

import { RequestScreen } from "./RequestScreen"
import { RequestsScreen } from "./RequestsScreen"
import { QuoteScreen } from "./QuoteScreen"
import { QuotesScreen } from "./QuotesScreen"

const NOW = "2027-05-07T20:00:00Z"
const request = (over: Partial<RequestOutType> = {}): RequestOutType => ({
  id: "rq1", firstName: "Rosa", lastName: "Delgado", phone: "(970) 555-0166", email: "rosa@example.com", contact: "text", street: "212 Spruce Ct", town: "Louisville", zip: "80027", serviceKey: null,
  serviceName: "Christmas lights", words: "The roofline and two front trees.", source: "contact-form", receivedAt: "2027-05-07T16:00:00.000Z", state: "new", archiveReason: null, becameQuoteId: null, becameJobId: null, customerId: null, ...over,
})
const quote = (over: Partial<QuoteOutType> = {}): QuoteOutType => ({
  id: "q1", number: "Q-2027-0001", state: "draft", customerId: "c1", propertyId: "p1", requestId: null, jobId: null, createdBy: "ryan@example.com", serviceName: "Christmas lights", words: null,
  lines: [{ name: "Roofline", description: null, quantity: 1, unitPrice: 0, taxable: false, serviceKey: null }], amount: 0, tax: 0, total: 0, deposit: null, createdOn: "2027-05-07", sentOn: null, sentVia: null, decidedOn: null,
  outcome: null, decidedBy: null, replacedByQuoteId: null, replacesQuoteId: null, archivedAt: null, archiveReason: null, createdAt: "2027-05-07T15:00:00.000Z", ...over,
})
const party: QuoteParty = { customerName: "Rosa Delgado", first: "Rosa", phone: "(970) 555-0166", email: "rosa@example.com", street: "212 Spruce Ct", town: "Louisville" }
const SAVED = [
  { key: "turn-on-12", name: "Spring turn-on", group: "Services" as const, description: "Every zone checked.", price: 165, priceWords: "$145 up to 8 zones, then $10 a zone", taxable: true },
  { key: "lights", name: "Christmas lights", group: "Services" as const, taxable: false },
]
const pageData = (over: Partial<QuoteOutType> = {}, extra: Partial<QuotePageData> = {}, next?: string): QuotePageData => {
  const q = quote(over)
  return { id: q.id, propertyId: q.propertyId, quote: quoteRecordOf(q, party, { numberOf: (id) => (id === "q2" ? next : undefined) }), others: [], job: undefined, timeline: [], savedItems: SAVED, ...extra }
}

beforeEach(() => {
  vi.clearAllMocks()
  // the item list keeps its chosen row in view, which jsdom does not do
  Element.prototype.scrollIntoView = () => undefined
  Object.defineProperty(window, "matchMedia", { writable: true, value: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) })
})
afterEach(() => vi.useRealTimers())

describe("the Request page", () => {
  const known = [{ id: "c9", name: "Rosa Delgado", email: "rosa@example.com", phone: "(970) 555-0166", street: "212 Spruce Ct, Louisville" }]
  it("a request for a service with a set price leads with Create job, whose picker starts on that service; it states the effect, makes the job once and takes Ryan to its page", async () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen", serviceKey: "repair", serviceName: "Sprinkler repair visit" }))} known={known} timeline={[]} now={NOW} initialPick={{ key: "repair", other: "" }} />)
    // its own service has a set price, so Create job is the one filled button and leads; Send a quote and Archive beside it
    const order = screen.getAllByRole("button").map((b) => b.textContent)
    expect(order.indexOf("Create job")).toBeLessThan(order.indexOf("Send a quote"))
    expect(order.indexOf("Send a quote")).toBeLessThan(order.indexOf("Archive"))
    expect(screen.getByRole("button", { name: "Create job" }).className).toContain("bg-primary-dark")
    expect(screen.getByRole("button", { name: "Send a quote" }).className).not.toContain("bg-primary-dark")
    expect(screen.getByRole("button", { name: "Send a quote" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Archive" })).toBeInTheDocument()
    expect(screen.getByText("A match is a hint. The request waits until you make a job of it.")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Create job" }))
    const dialog = screen.getByRole("dialog")
    // "What is this for?" is prefilled with the request's own service, and there is no customer to choose (the API finds them)
    expect(within(dialog).getByLabelText("What is this for?")).toHaveValue("repair")
    expect(within(dialog).getAllByRole("combobox")).toHaveLength(1)
    expect(within(dialog).getByText("Create a Sprinkler repair job for Rosa Delgado, who is already a customer. Nothing is sent to Rosa.")).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole("button", { name: "Create job" }))
    await waitFor(() => expect(actions.createJobFromRequest).toHaveBeenCalledWith("rq1", "repair"))
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/jobs/j-new"))
    expect(actions.createJobFromRequest).toHaveBeenCalledTimes(1)
    expect(actions.startQuote).not.toHaveBeenCalled()
  })
  it("Create job says why in the dialog when the API refuses, and goes nowhere", async () => {
    actions.createJobFromRequest.mockResolvedValueOnce({ ok: false, message: "Needs a price. Use Send a quote." })
    render(<RequestScreen request={requestDataOf(request({ state: "seen", serviceKey: "repair", serviceName: "Sprinkler repair visit" }))} known={[]} timeline={[]} now={NOW} />)
    fireEvent.click(screen.getByRole("button", { name: "Create job" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create job" }))
    expect(await screen.findByText("Needs a price. Use Send a quote.")).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })
  it("a request from the website's contact form (free text, no catalogue service) has Create job too: the dialog asks what it is for before the button works", async () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen", serviceName: "Repair" }))} known={[]} timeline={[]} now={NOW} />)
    // nothing could be matched, so Send a quote is the one filled button and leads; Create job is an outline beside it, then Archive
    const names = screen.getAllByRole("button").map((b) => b.textContent)
    expect(names.indexOf("Send a quote")).toBeLessThan(names.indexOf("Create job"))
    expect(names.indexOf("Create job")).toBeLessThan(names.indexOf("Archive"))
    expect(screen.getByRole("button", { name: "Send a quote" }).className).toContain("bg-primary-dark")
    expect(screen.getByRole("button", { name: "Create job" }).className).not.toContain("bg-primary-dark")
    fireEvent.click(screen.getByRole("button", { name: "Create job" }))
    const dialog = screen.getByRole("dialog")
    const picker = within(dialog).getByLabelText("What is this for?")
    expect(picker).toHaveValue("")
    expect(within(dialog).getByText("Choose what this is for.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Create job" })).toBeDisabled()
    // a service with no set price is not made a job: the prototype's own line, and the button stays off
    fireEvent.change(picker, { target: { value: "lights" } })
    expect(within(dialog).getByText("Needs a price. Use Send a quote.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Create job" })).toBeDisabled()
    // Something else asks its name and has no price either
    fireEvent.change(picker, { target: { value: "else" } })
    expect(within(dialog).getByText("Name the job.")).toBeInTheDocument()
    fireEvent.change(within(dialog).getByLabelText("Name of the job"), { target: { value: "Stump grinding" } })
    expect(within(dialog).getByText("Needs a price. Use Send a quote.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Create job" })).toBeDisabled()
    // a priced service: the words name it and the job is made for its backend service (a service sold by zone band: its first band)
    fireEvent.change(picker, { target: { value: "spring-turn-on" } })
    expect(within(dialog).getByText("Add Rosa Delgado as a customer and create a Spring turn-on job. Nothing is sent to Rosa.")).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole("button", { name: "Create job" }))
    await waitFor(() => expect(actions.createJobFromRequest).toHaveBeenCalledWith("rq1", "turn-on-8"))
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/jobs/j-new"))
    expect(actions.createJobFromRequest).toHaveBeenCalledTimes(1)
  })
  it("a request for a known service with no set price (Christmas lights) leads with Send a quote; Create job opens the picker on it, with the button off", () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen", serviceKey: "lights" }))} known={[]} timeline={[]} now={NOW} initialPick={{ key: "lights", other: "" }} />)
    const names = screen.getAllByRole("button").map((b) => b.textContent)
    expect(names.indexOf("Send a quote")).toBeLessThan(names.indexOf("Create job"))
    expect(screen.getByRole("button", { name: "Send a quote" }).className).toContain("bg-primary-dark")
    expect(screen.getByRole("button", { name: "Create job" }).className).not.toContain("bg-primary-dark")
    fireEvent.click(screen.getByRole("button", { name: "Create job" }))
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByLabelText("What is this for?")).toHaveValue("lights")
    expect(within(dialog).getByText("Needs a price. Use Send a quote.")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Create job" })).toBeDisabled()
  })
  it("offers only the services the page was handed (the ones active in Settings), and a request that names one that is not among them starts empty", () => {
    const jobChoices = [{ key: "fall-blowout", name: "Fall blowout", serviceKey: "blowout", priced: true }]
    render(<RequestScreen request={requestDataOf(request({ state: "seen", serviceKey: "repair", serviceName: "Sprinkler repair visit" }))} known={[]} timeline={[]} now={NOW} jobChoices={jobChoices} initialPick={{ key: "repair", other: "" }} />)
    fireEvent.click(screen.getByRole("button", { name: "Create job" }))
    const picker = within(screen.getByRole("dialog")).getByLabelText("What is this for?")
    expect(picker).toHaveValue("")
    expect(within(picker).getAllByRole("option").map((o) => o.textContent)).toEqual(["Choose one", "Fall blowout", "Something else"])
  })
  it("makes a job of a service that was added in Settings", async () => {
    const jobChoices = [{ key: "drip-check", name: "Drip check", serviceKey: "drip-check", priced: true }]
    render(<RequestScreen request={requestDataOf(request({ state: "seen" }))} known={[]} timeline={[]} now={NOW} jobChoices={jobChoices} />)
    fireEvent.click(screen.getByRole("button", { name: "Create job" }))
    const dialog = within(screen.getByRole("dialog"))
    fireEvent.change(dialog.getByLabelText("What is this for?"), { target: { value: "drip-check" } })
    expect(dialog.queryByText("Choose what this is for.")).toBeNull()
    expect(dialog.getByRole("button", { name: "Create job" })).toBeEnabled()
  })
  it("a request that became a job opens the plain page that links the job", () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen", becameJobId: "j7", customerId: "c1", serviceName: "Sprinkler repair visit" }))} known={[]} timeline={[]} now={NOW} />)
    expect(screen.getByRole("heading", { level: 1, name: "This request became a job" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Open job" })).toHaveAttribute("href", "/admin/jobs/j7")
  })
  it("marks a New request seen once when it opens, with Create job and Send a quote both there", async () => {
    render(<RequestScreen request={requestDataOf(request())} known={[]} timeline={[]} now={NOW} />)
    await waitFor(() => expect(actions.markRequestSeen).toHaveBeenCalledWith("rq1"))
    expect(actions.markRequestSeen).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: "Send a quote" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Create job" })).toBeInTheDocument()
  })
  it("the note box adds a note about the request (`events.note`) and shows it in the story; a refusal keeps the words", async () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen" }))} known={[]} timeline={[]} now={NOW} />)
    await userEvent.type(screen.getByRole("textbox", { name: "Add a note" }), "Called back, no answer")
    await userEvent.click(screen.getByRole("button", { name: "Add note" }))
    await waitFor(() => expect(actions.addRecordNote).toHaveBeenCalledWith("request", "rq1", "Called back, no answer"))
    expect(await screen.findByText("Called back, no answer")).toBeInTheDocument()
    actions.addRecordNote.mockResolvedValueOnce({ ok: false, message: "Request not found" })
    await userEvent.type(screen.getByRole("textbox", { name: "Add a note" }), "Second try")
    await userEvent.click(screen.getByRole("button", { name: "Add note" }))
    expect(await screen.findByText("Request not found")).toBeInTheDocument()
    expect(screen.getByRole("textbox", { name: "Add a note" })).toHaveValue("Second try")
  })
  it("does not mark a request seen that already is", () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen" }))} known={[]} timeline={[]} now={NOW} />)
    expect(actions.markRequestSeen).not.toHaveBeenCalled()
  })
  it("Send a quote states the effect with no service to pick, makes the quote and takes Ryan to it", async () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen" }))} known={known} timeline={[]} now={NOW} />)
    fireEvent.click(screen.getByRole("button", { name: "Send a quote" }))
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).queryByRole("combobox")).toBeNull()
    expect(within(dialog).getByText(/Make a quote to price and send for Rosa Delgado, who is already a customer\. No job is made until it is approved\. Nothing is sent to Rosa yet\./)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole("button", { name: "Send a quote" }))
    await waitFor(() => expect(actions.startQuote).toHaveBeenCalledWith("rq1"))
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/quotes/q-new?new=1"))
  })
  it("says why in the dialog when the API refuses", async () => {
    actions.startQuote.mockResolvedValueOnce({ ok: false, message: "This request was archived" })
    render(<RequestScreen request={requestDataOf(request({ state: "seen" }))} known={[]} timeline={[]} now={NOW} />)
    fireEvent.click(screen.getByRole("button", { name: "Send a quote" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Send a quote" }))
    expect(await screen.findByText("This request was archived")).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })
  it("Archive asks why and sends the API's reason", async () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen" }))} known={[]} timeline={[]} now={NOW} />)
    fireEvent.click(screen.getByRole("button", { name: "Archive" }))
    const dialog = screen.getByRole("dialog")
    fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "Question answered" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Archive request" }))
    await waitFor(() => expect(actions.archiveRequest).toHaveBeenCalledWith("rq1", "question-answered"))
  })
  it("a request that became a quote opens the plain page that links the quote by its number", () => {
    render(<RequestScreen request={requestDataOf(request({ state: "seen", becameQuoteId: "q1", customerId: "c1" }), { quoteNumber: "Q-2027-0001" })} known={[]} timeline={[]} now={NOW} />)
    expect(screen.getByRole("heading", { level: 1, name: "This request became a quote" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Open quote" })).toHaveAttribute("href", "/admin/quotes?quote=Q-2027-0001")
  })
})

describe("New quote, on the Quotes list", () => {
  const data = { clients: [{ id: "c9", app: true, firstName: "Rosa", lastName: "Delgado", email: "rosa@example.com", phone: "9705550166", address: "212 Spruce Ct", town: "Louisville" }] } as never
  it("is the page's one filled button and opens the sheet by its address", () => {
    render(<QuotesScreen quotes={[]} ids={{}} now={NOW} />)
    expect(screen.queryByRole("dialog")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "New quote" }))
    expect(push).toHaveBeenCalledWith("/admin/quotes?new=1")
  })
  it("from a customer's page: the customer is fixed, a catalogue service goes by its key and plain name, and Ryan lands on the Draft", async () => {
    render(<QuotesScreen quotes={[]} ids={{}} now={NOW} newQuote={{ data, customerId: "c9" }} />)
    const sheet = screen.getByRole("dialog")
    expect(within(sheet).getByText("Rosa Delgado")).toBeInTheDocument()
    expect(within(sheet).queryByRole("button", { name: "Change" })).toBeNull()
    expect(within(sheet).getByRole("button", { name: "New quote" })).toBeDisabled()
    fireEvent.change(within(sheet).getByRole("combobox", { name: "What is this for?" }), { target: { value: "repair" } })
    fireEvent.click(within(sheet).getByRole("button", { name: "New quote" }))
    await waitFor(() => expect(actions.createQuote).toHaveBeenCalledWith({ customerId: "c9", serviceKey: "repair", serviceName: "Sprinkler repair" }))
    // replaced, not added, so Back never reopens a blank New quote
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/quotes/q-made?new=1"))
    // and the sheet closing after the quote is made does not send Ryan back to the list
    expect(replace).toHaveBeenCalledTimes(1)
    expect(push).not.toHaveBeenCalled()
  })
  it("with no customer chosen: search picks one, Something else is a name typed by hand, and a refusal stays in the sheet", async () => {
    actions.createQuote.mockResolvedValueOnce({ ok: false, message: "This customer has no property to quote for yet" })
    render(<QuotesScreen quotes={[]} ids={{}} now={NOW} newQuote={{ data }} />)
    const sheet = screen.getByRole("dialog")
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Find a customer" }), { target: { value: "spruce" } })
    fireEvent.click(within(sheet).getByRole("button", { name: /Rosa Delgado/ }))
    fireEvent.change(within(sheet).getByRole("combobox", { name: "What is this for?" }), { target: { value: "else" } })
    fireEvent.change(within(sheet).getByRole("textbox", { name: "Name of the job" }), { target: { value: "Fence line drip" } })
    fireEvent.click(within(sheet).getByRole("button", { name: "New quote" }))
    await waitFor(() => expect(actions.createQuote).toHaveBeenCalledWith({ customerId: "c9", serviceName: "Fence line drip" }))
    expect(await within(sheet).findByText("This customer has no property to quote for yet")).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })
  it("closing the sheet goes back to the plain list", async () => {
    render(<QuotesScreen quotes={[]} ids={{}} now={NOW} newQuote={{ data }} />)
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/quotes"))
  })
})

describe("the Requests list", () => {
  it("opens a request's own page", async () => {
    render(<RequestsScreen requests={[requestDataOf(request())]} known={[]} now={NOW} />)
    fireEvent.click(screen.getByRole("button", { name: "Rosa Delgado" }))
    expect(push).toHaveBeenCalledWith("/admin/requests/rq1")
  })
  it("says there are none yet", () => {
    render(<RequestsScreen requests={[]} known={[]} now={NOW} />)
    expect(screen.getByText("No requests yet")).toBeInTheDocument()
  })
})

describe("the Quote page, a Draft", () => {
  it("the note box adds a note about the quote by its id (`events.note`) and shows it in the story", async () => {
    render(<QuoteScreen data={pageData()} now={NOW} />)
    await userEvent.type(screen.getByRole("textbox", { name: "Add a note" }), "Wants white lights")
    await userEvent.click(screen.getByRole("button", { name: "Add note" }))
    await waitFor(() => expect(actions.addRecordNote).toHaveBeenCalledWith("quote", "q1", "Wants white lights"))
    expect(await screen.findByText("Wants white lights")).toBeInTheDocument()
  })
  it("saves a typed price a moment after the last keystroke, keeping the line's tax flag, and not before", async () => {
    vi.useFakeTimers()
    render(<QuoteScreen data={pageData({ lines: [{ name: "Roofline", description: null, quantity: 1, unitPrice: 0, taxable: true, serviceKey: "lights" }] })} now={NOW} />)
    const box = screen.getByRole("textbox", { name: "Price for Roofline" })
    fireEvent.change(box, { target: { value: "9" } })
    fireEvent.change(box, { target: { value: "90" } })
    fireEvent.change(box, { target: { value: "900" } })
    await act(async () => void (await vi.advanceTimersByTimeAsync(300)))
    expect(actions.saveQuoteLines).not.toHaveBeenCalled()
    await act(async () => void (await vi.advanceTimersByTimeAsync(400)))
    expect(actions.saveQuoteLines).toHaveBeenCalledTimes(1)
    expect(actions.saveQuoteLines).toHaveBeenCalledWith("q1", [{ name: "Roofline", description: null, quantity: 1, unitPrice: 900, taxable: true, serviceKey: "lights" }])
  })
  it("adds a saved item with its price, description, service and tax flag, and one typed by hand with neither", async () => {
    render(<QuoteScreen data={pageData()} now={NOW} />)
    await userEvent.click(screen.getByRole("button", { name: "Add a line" }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("option", { name: /^Spring turn-on/ }))
    expect(within(screen.getByRole("dialog")).getByText("$145 up to 8 zones, then $10 a zone")).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add a line" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await userEvent.click(screen.getByRole("button", { name: "Add a line" }))
    await userEvent.type(within(screen.getByRole("dialog")).getByRole("combobox"), "Fence")
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("option", { name: 'Add "Fence"' }))
    await userEvent.type(within(screen.getByRole("dialog")).getByLabelText("Price each"), "50")
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add a line" }))
    await waitFor(() => expect(actions.saveQuoteLines).toHaveBeenLastCalledWith("q1", [
      expect.objectContaining({ name: "Roofline" }),
      { name: "Spring turn-on", description: "Every zone checked.", quantity: 1, unitPrice: 165, taxable: true, serviceKey: "turn-on-12" },
      { name: "Fence", description: null, quantity: 1, unitPrice: 50, taxable: false },
    ]), { timeout: 3000 })
    expect(actions.changeQuoteService).not.toHaveBeenCalled()
  })
  it("Change on the quote's own service line changes what the quote is for, keeps the other lines, and says a refusal in the dialog", async () => {
    const own = { lines: [{ name: "Christmas lights", description: null, quantity: 1, unitPrice: 0, taxable: false, serviceKey: "lights" }, { name: "Timer", description: null, quantity: 2, unitPrice: 30, taxable: true, serviceKey: null }] }
    render(<QuoteScreen data={pageData(own)} now={NOW} />)
    await userEvent.click(screen.getByRole("button", { name: "Edit Christmas lights" }))
    const dialog = () => within(screen.getByRole("dialog"))
    await userEvent.click(dialog().getByRole("button", { name: "Change the item" }))
    await userEvent.click(dialog().getByRole("option", { name: /^Spring turn-on/ }))
    actions.changeQuoteService.mockResolvedValueOnce({ ok: false, message: "This quote was sent a moment ago." } as never)
    await userEvent.click(dialog().getByRole("button", { name: "Save" }))
    expect(await dialog().findByText("This quote was sent a moment ago.")).toBeInTheDocument()
    expect(screen.getByRole("textbox", { name: "Price for Christmas lights", hidden: true })).toBeInTheDocument()
    await userEvent.click(dialog().getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(actions.changeQuoteService).toHaveBeenLastCalledWith("q1", "Spring turn-on", [
      { name: "Spring turn-on", description: "Every zone checked.", quantity: 1, unitPrice: 165, taxable: true, serviceKey: "turn-on-12" },
      { name: "Timer", description: null, quantity: 2, unitPrice: 30, taxable: true },
    ])
    expect(screen.getByRole("textbox", { name: "Price for Spring turn-on" })).toHaveValue("165")
  })
  const priced = { lines: [{ name: "Roofline", description: null, quantity: 1, unitPrice: 1200, taxable: false, serviceKey: null }], total: 1200, amount: 1200 }
  it("draws the prototype's deposit control, None by default, and reads a saved deposit back as it was typed", () => {
    const { unmount } = render(<QuoteScreen data={pageData(priced)} now={NOW} />)
    expect(screen.getByRole("radio", { name: "None" })).toBeChecked()
    expect(screen.queryByLabelText("Deposit in dollars")).toBeNull()
    unmount()
    render(<QuoteScreen data={pageData({ ...priced, deposit: { amount: 300, percent: 25, paymentId: null, paid: null } })} now={NOW} />)
    expect(screen.getByRole("radio", { name: "Percent" })).toBeChecked()
    expect(screen.getByLabelText("Deposit as a percent of the total")).toHaveValue("25")
    expect(screen.getByText("$300 of $1,200. Frozen as dollars when you send.")).toBeInTheDocument()
  })
  it("saves a typed deposit with the lines, a moment after the last keystroke, and after them", async () => {
    vi.useFakeTimers()
    render(<QuoteScreen data={pageData(priced)} now={NOW} />)
    fireEvent.click(screen.getByRole("radio", { name: "Dollars" }))
    fireEvent.change(screen.getByLabelText("Deposit in dollars"), { target: { value: "300" } })
    await act(async () => void (await vi.advanceTimersByTimeAsync(300)))
    expect(actions.saveQuoteDeposit).not.toHaveBeenCalled()
    await act(async () => void (await vi.advanceTimersByTimeAsync(400)))
    expect(actions.saveQuoteDeposit).toHaveBeenCalledTimes(1)
    expect(actions.saveQuoteDeposit).toHaveBeenCalledWith("q1", { amount: 300 })
    expect(actions.saveQuoteLines.mock.invocationCallOrder.at(-1)!).toBeLessThan(actions.saveQuoteDeposit.mock.invocationCallOrder[0]!)
    // a percent is sent as a percent, and None takes the deposit away
    fireEvent.click(screen.getByRole("radio", { name: "Percent" }))
    fireEvent.change(screen.getByLabelText("Deposit as a percent of the total"), { target: { value: "25" } })
    await act(async () => void (await vi.advanceTimersByTimeAsync(700)))
    expect(actions.saveQuoteDeposit).toHaveBeenLastCalledWith("q1", { percent: 25 })
    fireEvent.click(screen.getByRole("radio", { name: "None" }))
    await act(async () => void (await vi.advanceTimersByTimeAsync(700)))
    expect(actions.saveQuoteDeposit).toHaveBeenLastCalledWith("q1", null)
  })
  it("never sends the API a deposit above the total: the editor says what is wrong and Send waits", async () => {
    vi.useFakeTimers()
    render(<QuoteScreen data={pageData(priced)} now={NOW} />)
    fireEvent.click(screen.getByRole("radio", { name: "Dollars" }))
    fireEvent.change(screen.getByLabelText("Deposit in dollars"), { target: { value: "1500" } })
    await act(async () => void (await vi.advanceTimersByTimeAsync(700)))
    expect(actions.saveQuoteDeposit).not.toHaveBeenCalled()
    expect(screen.getByText("A deposit cannot be more than the total, $1,200.")).toBeInTheDocument()
    for (const send of screen.getAllByRole("button", { name: "Send a quote" })) expect(send).toBeDisabled()
  })
  it("Send saves the deposit that is waiting before it sends, and the dialog says the customer pays it when approving", async () => {
    render(<QuoteScreen data={pageData(priced)} now={NOW} />)
    fireEvent.click(screen.getByRole("radio", { name: "Dollars" }))
    fireEvent.change(screen.getByLabelText("Deposit in dollars"), { target: { value: "300" } })
    fireEvent.click(screen.getAllByRole("button", { name: "Send a quote" })[0]!)
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText(/Rosa pays the \$300 deposit when approving\./)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole("button", { name: "Send the quote" }))
    await waitFor(() => expect(actions.sendQuote).toHaveBeenCalledWith("q1", true))
    expect(actions.saveQuoteDeposit).toHaveBeenCalledWith("q1", { amount: 300 })
    expect(actions.saveQuoteDeposit.mock.invocationCallOrder[0]!).toBeLessThan(actions.sendQuote.mock.invocationCallOrder[0]!)
  })
  it("Send saves what is waiting first, then sends, telling the customer", async () => {
    render(<QuoteScreen data={pageData({}, {})} now={NOW} />)
    fireEvent.change(screen.getByRole("textbox", { name: "Price for Roofline" }), { target: { value: "700" } })
    fireEvent.click(screen.getAllByRole("button", { name: "Send a quote" })[0]!)
    const dialog = screen.getByRole("dialog")
    // the API picks the channel: there is nothing to choose
    expect(within(dialog).queryByText("Send by")).toBeNull()
    fireEvent.click(within(dialog).getByRole("button", { name: "Send the quote" }))
    await waitFor(() => expect(actions.sendQuote).toHaveBeenCalledWith("q1", true))
    expect(actions.saveQuoteLines.mock.invocationCallOrder[0]!).toBeLessThan(actions.sendQuote.mock.invocationCallOrder[0]!)
    expect(actions.saveQuoteLines).toHaveBeenCalledWith("q1", [expect.objectContaining({ unitPrice: 700 })])
  })
  it("Send without telling sends nothing to the customer", async () => {
    render(<QuoteScreen data={pageData({ lines: [{ name: "Roofline", description: null, quantity: 1, unitPrice: 700, taxable: false, serviceKey: null }], total: 700, amount: 700 })} now={NOW} />)
    fireEvent.click(screen.getAllByRole("button", { name: "Send a quote" })[0]!)
    const dialog = screen.getByRole("dialog")
    await userEvent.click(within(dialog).getByRole("button", { name: "More ways" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: /Send without telling Rosa/ }))
    await waitFor(() => expect(actions.sendQuote).toHaveBeenCalledWith("q1", false))
  })
  it("shows the API's refusal in the dialog and does not claim the quote was sent", async () => {
    actions.sendQuote.mockResolvedValueOnce({ ok: false, message: "Rosa has no mobile or email to send the quote to." })
    render(<QuoteScreen data={pageData({ lines: [{ name: "Roofline", description: null, quantity: 1, unitPrice: 700, taxable: false, serviceKey: null }], total: 700, amount: 700 })} now={NOW} />)
    fireEvent.click(screen.getAllByRole("button", { name: "Send a quote" })[0]!)
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Send the quote" }))
    expect(await screen.findByText("Rosa has no mobile or email to send the quote to.")).toBeInTheDocument()
  })
})

describe("the Quote page, once it is out", () => {
  const sent = (over: Partial<QuoteOutType> = {}) => pageData({ state: "sent", sentOn: "2027-05-06", sentVia: "text", lines: [{ name: "Roofline", description: null, quantity: 1, unitPrice: 700, taxable: false, serviceKey: null }], total: 700, amount: 700, quoteUrl: "https://site.test/quote/Q-2027-0001?token=t", ...over })
  it("reminds with the API's fixed message: no channel to choose and no line to add", async () => {
    render(<QuoteScreen data={sent()} now={NOW} />)
    fireEvent.click(screen.getByRole("button", { name: "Send a quote reminder" }))
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).queryByText("Send by")).toBeNull()
    expect(within(dialog).queryByText("Add a line")).toBeNull()
    fireEvent.click(within(dialog).getByRole("button", { name: "Send the reminder" }))
    await waitFor(() => expect(actions.remindQuote).toHaveBeenCalledWith("q1"))
  })
  it("links the customer's own page with its signed address", () => {
    render(<QuoteScreen data={sent()} now={NOW} />)
    expect(screen.getByRole("link", { name: "Open the quote page" })).toHaveAttribute("href", "https://site.test/quote/Q-2027-0001?token=t")
  })
  it("Revise makes the new Draft and takes Ryan to it", async () => {
    render(<QuoteScreen data={sent()} now={NOW} />)
    fireEvent.click(screen.getByRole("button", { name: "Revise" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Revise the quote" }))
    await waitFor(() => expect(actions.reviseQuote).toHaveBeenCalledWith("q1"))
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/quotes/q-rev"))
  })
  it("Mark approved on a quote with a deposit asks how it was paid and records it with the approval", async () => {
    render(<QuoteScreen data={sent({ deposit: { amount: 200, percent: null, paymentId: null, paid: null } })} now={NOW} />)
    expect(screen.getByText("$200, due when Rosa approves")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Mark approved" }))
    const dialog = screen.getByRole("dialog")
    // the deposit was handed over some way: the button waits until it is said
    expect(within(dialog).getByRole("button", { name: /Mark approved and tell Rosa/ })).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText("How was the $200 deposit paid?"), { target: { value: "check" } })
    fireEvent.change(within(dialog).getByLabelText("Check number"), { target: { value: "2210" } })
    fireEvent.click(within(dialog).getByRole("button", { name: /Mark approved and tell Rosa/ }))
    await waitFor(() => expect(actions.markQuoteApproved).toHaveBeenCalledWith("q1", true, { how: "check", reference: "2210" }))
  })
  it("Mark approved with or without telling the customer", async () => {
    render(<QuoteScreen data={sent()} now={NOW} />)
    fireEvent.click(screen.getByRole("button", { name: "Mark approved" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Mark approved and tell Rosa/ }))
    await waitFor(() => expect(actions.markQuoteApproved).toHaveBeenCalledWith("q1", true))
  })
  it("Archive names its reason", async () => {
    render(<QuoteScreen data={sent()} now={NOW} />)
    fireEvent.pointerDown(screen.getByRole("button", { name: "More" }), { button: 0, ctrlKey: false })
    fireEvent.click(await screen.findByRole("menuitem", { name: "Archive" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive quote" }))
    await waitFor(() => expect(actions.archiveQuote).toHaveBeenCalledWith("q1", "no-answer"))
  })
  it("an approved quote can be archived only once its job is canceled", async () => {
    const data = pageData({ state: "approved", sentOn: "2027-05-06", outcome: "approved", decidedOn: "2027-05-07", decidedBy: "customer", jobId: "j1", total: 700, amount: 700 }, { job: undefined })
    const job = (status: string) => approvedJobOf(data.quote, { id: "j1", total: 700, status })
    const { unmount } = render(<QuoteScreen data={{ ...data, job: job("open") }} now={NOW} />)
    expect(screen.queryByRole("button", { name: "More" })).toBeNull()
    unmount()
    actions.archiveQuote.mockClear()
    render(<QuoteScreen data={{ ...data, job: job("cancelled") }} now={NOW} />)
    fireEvent.pointerDown(screen.getByRole("button", { name: "More" }), { button: 0, ctrlKey: false })
    fireEvent.click(await screen.findByRole("menuitem", { name: "Archive" }))
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive quote" }))
    await waitFor(() => expect(actions.archiveQuote).toHaveBeenCalledWith("q1", "no-answer"))
  })
  it("an approved quote links the job it made, and a replaced one links the new quote", () => {
    const { unmount } = render(<QuoteScreen data={pageData({ state: "approved", sentOn: "2027-05-06", outcome: "approved", decidedOn: "2027-05-07", decidedBy: "customer", jobId: "j1", total: 700, amount: 700 }, { job: undefined })} now={NOW} />)
    expect(screen.getByRole("link", { name: "Open job" })).toHaveAttribute("href", "/admin/jobs/j1")
    unmount()
    render(<QuoteScreen data={pageData({ state: "replaced", sentOn: "2027-05-06", replacedByQuoteId: "q2", total: 700, amount: 700 }, { others: [quoteRecordOf(quote({ id: "q2", number: "Q-2027-0002", replacesQuoteId: "q1" }), party)] }, "Q-2027-0002")} now={NOW} />)
    expect(screen.getByRole("link", { name: "Open the new quote" })).toBeInTheDocument()
  })
})

describe("the Quotes list", () => {
  it("opens a quote by its id and shows its deposit in the Deposit column", () => {
    const q = quoteRecordOf(quote({ state: "sent", sentOn: "2027-05-06", sentVia: "text", total: 700, amount: 700, deposit: { amount: 150, percent: null, paymentId: null, paid: null } }), party)
    render(<QuotesScreen quotes={[q]} ids={{ "Q-2027-0001": "q1" }} now={NOW} />)
    expect(screen.getByRole("link", { name: "Q-2027-0001" })).toHaveAttribute("href", "/admin/quotes/q1")
    expect(screen.getByRole("columnheader", { name: "Deposit" })).toBeInTheDocument()
    expect(screen.getAllByText("$150").length).toBeGreaterThan(0)
  })
  it("says there are none yet", () => {
    render(<QuotesScreen quotes={[]} ids={{}} now={NOW} />)
    expect(screen.getByText("No quotes yet")).toBeInTheDocument()
  })
})

describe("a tech on their own quote", () => {
  const sent = { state: "sent" as const, sentOn: "2027-05-07", sentVia: "text" as const, lines: [{ name: "Roofline", description: null, quantity: 1, unitPrice: 300, taxable: false, serviceKey: null }], amount: 300, total: 300 }
  it("is not offered Mark approved, which is the office's", () => {
    const { unmount } = render(<QuoteScreen data={pageData(sent)} now={NOW} />)
    expect(screen.getByRole("button", { name: "Mark approved" })).toBeInTheDocument()
    unmount()
    render(<QuoteScreen data={{ ...pageData(sent), tech: true }} now={NOW} />)
    expect(screen.queryByRole("button", { name: "Mark approved" })).toBeNull()
    expect(screen.getByRole("button", { name: "Revise" })).toBeInTheDocument()
  })
})
