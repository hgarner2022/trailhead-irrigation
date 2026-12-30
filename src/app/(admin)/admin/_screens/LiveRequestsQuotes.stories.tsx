import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen, userEvent, within } from "storybook/test"
import type { QuoteOutType } from "@/api/v1/quotes/schemas"
import type { RequestOutType } from "@/api/v1/requests/schemas"
import type { RequestPhotoOutType } from "@/api/v1/photos/schemas"
import { photo } from "./design/job-fixtures"
import { knownCustomersOf, quoteRecordOf, requestDataOf, type QuoteParty } from "@/lib/admin/requests-quotes"
import type { QuotePageData } from "@/lib/admin/requests-quotes-data"
import { timelineOf } from "@/lib/events/timeline"
import { DesignShell } from "./design/DesignShell"
import { WALK_DATA } from "./design/walkthrough/walk-new-job"
import { QuoteScreen } from "./QuoteScreen"
import { savedItemsOf } from "./saved-items"
import { SERVICE_LIST } from "@/lib/services"
import { QuotesScreen } from "./QuotesScreen"
import { RequestScreen } from "./RequestScreen"
import { RequestsScreen } from "./RequestsScreen"

// The live Requests, Request, Quotes and Quote pages: the reviewed screens (Admin / Requests, Admin / Quotes) over the API's own shapes, through the adapters the live routes use, with pretend actions.
// Each state at a laptop and at a phone, so the live pages can be held side by side with the prototype's. Nothing here is the prototype's fixtures: it is what `requests.*` and `quotes.*` answer.

const meta = { title: "Admin/Requests and Quotes (live)", component: RequestsScreen, args: { requests: [], known: [], now: "2026-11-12T18:00:00Z" }, parameters: { layout: "fullscreen" }, tags: ["!dev", "!autodocs"] } satisfies Meta<typeof RequestsScreen>
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }
const NOW = "2026-11-12T18:00:00Z"

const request = (id: string, over: Partial<RequestOutType> = {}): RequestOutType => ({
  id, firstName: "Rosa", lastName: "Delgado", phone: "(970) 555-0166", email: "rosa.delgado@example.com", contact: "both", street: "212 Spruce Ct", town: "Louisville", zip: "80027", serviceKey: null,
  serviceName: "Christmas lights", words: "We would like the roofline and the two front trees done for the first weekend of December. The house is two stories.", source: "booking-quote",
  receivedAt: "2026-11-12T16:02:00.000Z", state: "new", archiveReason: null, becameQuoteId: null, becameJobId: null, customerId: null, ...over,
})
const REQUESTS: RequestOutType[] = [
  request("rq-rosa"),
  request("rq-andrea", { firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "(970) 555-0123", street: "480 Briggs St", town: "Erie", serviceName: "Larger sprinkler repair", contact: "text", words: "The back bed by the fence has no water at all.", receivedAt: "2026-11-12T13:12:00.000Z" }),
  request("rq-kevin", { firstName: "Kevin", lastName: "Marsh", street: "18 Wren Ln", town: "Firestone", serviceName: "Larger sprinkler repair", state: "seen", contact: "text", receivedAt: "2026-11-11T21:30:00.000Z" }),
  request("rq-ben", { firstName: "Ben", lastName: "Harlan", phone: null, street: null, town: null, serviceName: null, words: "Hello, we can put your website at the top of Google in 7 days.", state: "archived", archiveReason: "spam", contact: "email", receivedAt: "2026-11-10T09:10:00.000Z" }),
]
const KNOWN = knownCustomersOf([{ id: "c-andrea", firstName: "Andrea", lastName: "Dalton", email: "andrea.dalton@example.com", phone: "(970) 555-0123", address: "480 Briggs St", town: "Erie" }])

const quote = (id: string, number: string, over: Partial<QuoteOutType> = {}): QuoteOutType => ({
  id, number, state: "draft", customerId: "c-rosa", propertyId: "p-rosa", requestId: "rq-rosa", jobId: null, createdBy: "ryan@example.com", serviceName: "Christmas lights", words: "We would like the roofline and the two front trees done for the first weekend of December.",
  lines: [{ name: "Christmas lights", description: null, quantity: 1, unitPrice: 0, taxable: false, serviceKey: null }], amount: 0, tax: 0, total: 0, deposit: null, createdOn: "2026-11-12", sentOn: null, sentVia: null, decidedOn: null, outcome: null, decidedBy: null,
  replacedByQuoteId: null, replacesQuoteId: null, archivedAt: null, archiveReason: null, createdAt: "2026-11-12T15:00:00.000Z", ...over,
})
const priced = { lines: [{ name: "Roofline lights", description: "Front of the house.", quantity: 1, unitPrice: 900, taxable: false, serviceKey: null }, { name: "Porch columns", description: null, quantity: 1, unitPrice: 300, taxable: false, serviceKey: null }], amount: 1200, total: 1200 }
const out = { sentOn: "2026-11-10", sentVia: "text" as const, quoteUrl: "https://trailheadirrigation.com/quote/Q-2026-0007?token=abc" }
const party: QuoteParty = { customerName: "Rosa Delgado", first: "Rosa", phone: "(970) 555-0166", email: "rosa.delgado@example.com", street: "212 Spruce Ct", town: "Louisville" }
const QUOTES: QuoteOutType[] = [
  quote("q-draft", "Q-2026-0009"),
  quote("q-sent", "Q-2026-0007", { state: "sent", ...priced, ...out }),
  quote("q-approved", "Q-2026-0006", { state: "approved", ...priced, ...out, outcome: "approved", decidedOn: "2026-11-11", decidedBy: "customer", jobId: "j-rosa" }),
  quote("q-declined", "Q-2026-0005", { state: "declined", ...priced, ...out, outcome: "declined", decidedOn: "2026-11-11", decidedBy: "customer" }),
  quote("q-archived", "Q-2026-0004", { state: "archived", archivedAt: "2026-11-09T12:00:00.000Z", archiveReason: "no-answer" }),
]
/** What `events.list` answers for a quote, as the live page turns it into its story: made, sent, then what the customer did. A Draft has only "started", never an empty story. */
const storyOf = (q: QuoteOutType) =>
  timelineOf(
    [
      { id: `${q.id}-e1`, kind: "quote.created", who: "ryan@example.com", whoName: "Ryan", at: q.createdAt, detail: { number: q.number } },
      ...(q.sentOn ? [{ id: `${q.id}-e2`, kind: "quote.sent", who: "ryan@example.com", whoName: "Ryan", at: `${q.sentOn}T16:00:00.000Z`, detail: { number: q.number, total: q.total } }] : []),
      ...(q.outcome === "approved" ? [{ id: `${q.id}-e3`, kind: "quote.approved", who: "customer", whoName: null, at: `${q.decidedOn}T17:00:00.000Z`, detail: { number: q.number, total: q.total } }] : []),
      ...(q.outcome === "declined" ? [{ id: `${q.id}-e3`, kind: "quote.declined", who: "customer", whoName: null, at: `${q.decidedOn}T17:00:00.000Z`, detail: { number: q.number } }] : []),
    ],
    [],
  )
const data = (q: QuoteOutType, extra: Partial<QuotePageData> = {}): QuotePageData => ({ id: q.id, propertyId: q.propertyId, quote: quoteRecordOf(q, party, { numberOf: (id) => (id === "q-new" ? "Q-2026-0010" : id === "q-old" ? "Q-2026-0003" : undefined) }), others: [], job: undefined, timeline: storyOf(q), savedItems: savedItemsOf(SERVICE_LIST), ...extra })
const quotes = QUOTES.map((q) => quoteRecordOf(q, party))
const ids = Object.fromEntries(QUOTES.map((q) => [q.number, q.id]))

const shell = (section: "requests" | "quotes", children: React.ReactNode) => <DesignShell current={section}>{children}</DesignShell>
const list = () => shell("requests", <RequestsScreen requests={REQUESTS.map((r) => requestDataOf(r))} known={KNOWN} now={NOW} />)
const emptyList = () => shell("requests", <RequestsScreen requests={[]} known={[]} now={NOW} />)
const requestStory = (r: RequestOutType) => timelineOf([{ id: `${r.id}-e1`, kind: "request.received", who: "customer", whoName: null, at: r.receivedAt, detail: { source: r.source } }], [])
const page = (r: RequestOutType, o: Parameters<typeof requestDataOf>[1] = {}) => () => shell("requests", <RequestScreen request={requestDataOf(r, o)} known={KNOWN} timeline={requestStory(r)} now={NOW} />)
const qlist = () => shell("quotes", <QuotesScreen quotes={quotes} ids={ids} now={NOW} />)
const qempty = () => shell("quotes", <QuotesScreen quotes={[]} ids={{}} now={NOW} />)
const qpage = (q: QuoteOutType, extra: Partial<QuotePageData> = {}) => () => shell("quotes", <QuoteScreen data={data(q, extra)} now={NOW} />)

// A quote with a deposit, as `quotes.get` answers it: a Draft typed as 25 percent, the same quote out and waiting, and approved with the deposit paid by card.
const draftDeposit = qpage(quote("q-dep-draft", "Q-2026-0011", { ...priced, deposit: { amount: 300, percent: 25, paymentId: null, paid: null } }))
const sentDeposit = qpage(quote("q-dep-sent", "Q-2026-0012", { state: "sent", ...priced, ...out, deposit: { amount: 300, percent: 25, paymentId: null, paid: null } }))
const paidDeposit = qpage(quote("q-dep-paid", "Q-2026-0013", { state: "approved", ...priced, ...out, outcome: "approved", decidedOn: "2026-11-11", decidedBy: "customer", jobId: "j-rosa", deposit: { amount: 300, percent: 25, paymentId: "pay_dep", paid: { how: "card", paidOn: "2026-11-11", refunded: false } } }))

const heading = (name: string) => async ({ canvasElement }: { canvasElement: HTMLElement }) => void (await expect(await within(canvasElement).findByRole("heading", { level: 1, name: new RegExp(name) })).toBeInTheDocument())

export const RequestsListLaptop: Story = { render: list, parameters: laptop, play: heading("Requests") }
export const RequestsListPhone: Story = { render: list, parameters: phone, play: heading("Requests") }
export const RequestsEmptyLaptop: Story = { render: emptyList, parameters: laptop }
export const RequestsEmptyPhone: Story = { render: emptyList, parameters: phone }

const newReq = page(REQUESTS[1]!)
export const RequestNewLaptop: Story = { render: newReq, parameters: laptop, play: heading("Andrea Dalton") }
export const RequestNewPhone: Story = { render: newReq, parameters: phone, play: heading("Andrea Dalton") }
/** A request that came with two photos (`requests.photos`): the prototype's Photos card, "From Andrea", each "Added when booked", no Remove. */
const sentPhoto = (n: number): RequestPhotoOutType => ({ id: `rphoto_${n}`, requestId: REQUESTS[1]!.id, url: photo(n, {}).url, contentType: "image/jpeg", bytes: 2_000_000, addedBy: "customer", addedByName: null, byCustomer: true, createdAt: REQUESTS[1]!.receivedAt })
const photosReq = page(REQUESTS[1]!, { photos: [sentPhoto(1), sentPhoto(2)] })
const photosCard = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const c = within(canvasElement)
  await expect(await c.findByRole("heading", { name: "Photos" })).toBeInTheDocument()
  await expect(c.getAllByRole("img", { name: /Added when booked/ })).toHaveLength(2)
  await expect(c.queryByRole("button", { name: "Remove" })).toBeNull()
}
export const RequestWithPhotosLaptop: Story = { render: photosReq, parameters: laptop, play: photosCard }
export const RequestWithPhotosPhone: Story = { render: photosReq, parameters: phone, play: photosCard }
const seenReq = page(REQUESTS[2]!)
export const RequestSeenLaptop: Story = { render: seenReq, parameters: laptop }
export const RequestSeenPhone: Story = { render: seenReq, parameters: phone }
const archivedReq = page(REQUESTS[3]!, { events: [{ kind: "request.archived", at: "2026-11-10T13:00:00.000Z" }] })
export const RequestArchivedLaptop: Story = { render: archivedReq, parameters: laptop }
export const RequestArchivedPhone: Story = { render: archivedReq, parameters: phone }
const becameReq = page(request("rq-b", { state: "seen", becameQuoteId: "q-sent", customerId: "c-rosa" }), { quoteNumber: "Q-2026-0007", events: [{ kind: "request.became-quote", at: "2026-11-12T17:00:00.000Z" }] })
export const RequestBecameQuoteLaptop: Story = { render: becameReq, parameters: laptop, play: heading("This request became a quote") }
export const RequestBecameQuotePhone: Story = { render: becameReq, parameters: phone }

// A request for a service with a set price (a sprinkler repair visit): Create job leads, Send a quote and Archive beside it. The dialog states the exact effect and its "What is this for?" starts on the request's own service; the API picks the customer.
const pricedReq = () => shell("requests", <RequestScreen request={requestDataOf(request("rq-tom", { firstName: "Tom", lastName: "Ellis", email: "tom.ellis@example.com", phone: "(303) 555-0142", street: "77 Linden Ct", town: "Lafayette", serviceKey: "repair", serviceName: "Sprinkler repair visit", state: "seen", contact: "text", words: "Zone 3 will not shut off. I turned the water off at the backflow for now." }))} known={KNOWN} timeline={[]} now={NOW} initialPick={{ key: "repair", other: "" }} />)
const createJobDialog = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  await userEvent.click(await within(canvasElement).findByRole("button", { name: "Create job" }))
  await expect(await within(await screen.findByRole("dialog")).findByText("Add Tom Ellis as a customer and create a Sprinkler repair job. Nothing is sent to Tom.")).toBeInTheDocument()
}
export const RequestPricedLaptop: Story = { render: pricedReq, parameters: laptop, play: heading("Tom Ellis") }
export const RequestPricedPhone: Story = { render: pricedReq, parameters: phone, play: heading("Tom Ellis") }
export const RequestCreateJobLaptop: Story = { render: pricedReq, parameters: laptop, play: createJobDialog }
export const RequestCreateJobPhone: Story = { render: pricedReq, parameters: phone, play: createJobDialog }

// A post on the website's contact form: the service is the person's own word ("Repair"), not a catalogue service, so Send a quote leads (the one filled button) and Create job is an outline beside it; its dialog asks "What is this for?" before the button works;
// a service with no set price says the prototype's own line and stays off.
const typedReq = () => shell("requests", <RequestScreen request={requestDataOf(request("rq-gwen", { firstName: "Gwen", lastName: "Price", email: "gwen.price@example.com", phone: "(303) 555-0177", street: "9 Aspen Way", town: "Erie", zip: "80516", serviceName: "Repair", state: "seen", contact: "both", source: "contact-form", words: "Two heads by the driveway are not popping up." }))} known={KNOWN} timeline={[]} now={NOW} />)
const openCreateJob = async (canvasElement: HTMLElement) => {
  await userEvent.click(await within(canvasElement).findByRole("button", { name: "Create job" }))
  return within(await screen.findByRole("dialog"))
}
const pickerEmpty = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const dialog = await openCreateJob(canvasElement)
  await expect(await dialog.findByLabelText("What is this for?")).toHaveValue("")
  await expect(dialog.getByText("Choose what this is for.")).toBeInTheDocument()
  await expect(dialog.getByRole("button", { name: "Create job" })).toBeDisabled()
}
const pickerChosen = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const dialog = await openCreateJob(canvasElement)
  await userEvent.selectOptions(await dialog.findByLabelText("What is this for?"), "repair")
  await expect(dialog.getByText("Add Gwen Price as a customer and create a Sprinkler repair job. Nothing is sent to Gwen.")).toBeInTheDocument()
  await expect(dialog.getByRole("button", { name: "Create job" })).toBeEnabled()
}
const pickerUnpriced = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const dialog = await openCreateJob(canvasElement)
  await userEvent.selectOptions(await dialog.findByLabelText("What is this for?"), "lights")
  await expect(dialog.getByText("Needs a price. Use Send a quote.")).toBeInTheDocument()
  await expect(dialog.getByRole("button", { name: "Create job" })).toBeDisabled()
}
/** The header's buttons in the order they are drawn (a phone folds the outlines under More, still in the document). */
const leads = (first: string, second: string) => async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  await within(canvasElement).findByRole("heading", { level: 1 })
  const names = [...canvasElement.querySelectorAll('[data-slot="record-footer"] button')].map((b) => b.textContent)
  await expect(names.slice(0, 3)).toEqual([first, second, "Archive"])
}
export const RequestContactFormLaptop: Story = { render: typedReq, parameters: laptop, play: leads("Send a quote", "Create job") }
export const RequestContactFormPhone: Story = { render: typedReq, parameters: phone, play: heading("Gwen Price") }
export const RequestPricedLeadsLaptop: Story = { render: pricedReq, parameters: laptop, play: leads("Create job", "Send a quote") }
export const RequestCreateJobPickerLaptop: Story = { render: typedReq, parameters: laptop, play: pickerEmpty }
export const RequestCreateJobPickerPhone: Story = { render: typedReq, parameters: phone, play: pickerEmpty }
export const RequestCreateJobChosenLaptop: Story = { render: typedReq, parameters: laptop, play: pickerChosen }
export const RequestCreateJobChosenPhone: Story = { render: typedReq, parameters: phone, play: pickerChosen }
export const RequestCreateJobNeedsPriceLaptop: Story = { render: typedReq, parameters: laptop, play: pickerUnpriced }
export const RequestCreateJobNeedsPricePhone: Story = { render: typedReq, parameters: phone, play: pickerUnpriced }
const becameJobReq = page(request("rq-j", { firstName: "Tom", lastName: "Ellis", serviceName: "Sprinkler repair visit", state: "seen", becameJobId: "j-tom", customerId: "c-tom" }), { events: [{ kind: "request.became-job", at: "2026-11-12T17:00:00.000Z" }] })
export const RequestBecameJobLaptop: Story = { render: becameJobReq, parameters: laptop, play: heading("This request became a job") }
export const RequestBecameJobPhone: Story = { render: becameJobReq, parameters: phone }

// New quote: the Quotes list with the sheet open (`?new=1`), from the list's own button (a customer to find) and from a customer's page (the customer fixed).
const qnew = (customerId?: string) => () => shell("quotes", <QuotesScreen quotes={quotes} ids={ids} now={NOW} newQuote={{ data: WALK_DATA, customerId }} />)
const sheetOpen = async () => void (await expect(await within(await screen.findByRole("dialog")).findByRole("button", { name: "New quote" })).toBeDisabled())
export const NewQuoteLaptop: Story = { render: qnew(), parameters: laptop, play: sheetOpen }
export const NewQuotePhone: Story = { render: qnew(), parameters: phone, play: sheetOpen }
export const NewQuoteForCustomerLaptop: Story = { render: qnew("andrea"), parameters: laptop, play: sheetOpen }
export const NewQuoteForCustomerPhone: Story = { render: qnew("andrea"), parameters: phone, play: sheetOpen }

export const QuotesListLaptop: Story = { render: qlist, parameters: laptop, play: heading("Quotes") }
export const QuotesListPhone: Story = { render: qlist, parameters: phone, play: heading("Quotes") }
export const QuotesEmptyLaptop: Story = { render: qempty, parameters: laptop }
export const QuotesEmptyPhone: Story = { render: qempty, parameters: phone }

const draft = qpage(QUOTES[0]!)
export const QuoteDraftLaptop: Story = { render: draft, parameters: laptop, play: heading("Q-2026-0009") }
export const QuoteDraftPhone: Story = { render: draft, parameters: phone, play: heading("Q-2026-0009") }
const ready = qpage(quote("q-ready", "Q-2026-0008", priced))
export const QuoteReadyLaptop: Story = { render: ready, parameters: laptop }
export const QuoteReadyPhone: Story = { render: ready, parameters: phone }
const sent = qpage(QUOTES[1]!)
export const QuoteSentLaptop: Story = { render: sent, parameters: laptop, play: async ({ canvasElement }) => void (await expect(await within(canvasElement).findByRole("link", { name: "Open the quote page" })).toBeInTheDocument()) }
export const QuoteSentPhone: Story = { render: sent, parameters: phone }
const approved = qpage(QUOTES[2]!, { job: { jobId: "j-rosa", quoteId: "Q-2026-0006", customerId: "c-rosa", customer: "Rosa Delgado", first: "Rosa", phone: party.phone, email: party.email, contact: "both", service: "Christmas lights", street: party.street, town: party.town, lines: [], approvedTotal: 1200, soldOn: "2026-11-11T12:00:00Z", decidedBy: "customer", history: [] } })
export const QuoteApprovedLaptop: Story = { render: approved, parameters: laptop }
export const QuoteApprovedPhone: Story = { render: approved, parameters: phone }
const declined = qpage(QUOTES[3]!)
export const QuoteDeclinedLaptop: Story = { render: declined, parameters: laptop }
export const QuoteDeclinedPhone: Story = { render: declined, parameters: phone }
const replaced = qpage(quote("q-old", "Q-2026-0003", { state: "replaced", ...priced, ...out, replacedByQuoteId: "q-new" }), { others: [quoteRecordOf(quote("q-new", "Q-2026-0010", { replacesQuoteId: "q-old", ...priced }), party)] })
export const QuoteReplacedLaptop: Story = { render: replaced, parameters: laptop }
export const QuoteReplacedPhone: Story = { render: replaced, parameters: phone }
const archived = qpage(QUOTES[4]!)
export const QuoteArchivedLaptop: Story = { render: archived, parameters: laptop }
export const QuoteArchivedPhone: Story = { render: archived, parameters: phone }

/** The deposit on the live quote page: the editor's control on a Draft (saved with the lines), read-only once the quote is out, and paid once the customer approved and paid. */
const depositControl = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const c = within(canvasElement)
  await expect(await c.findByLabelText("Deposit as a percent of the total")).toHaveValue("25")
  await expect(c.getByText("$300 of $1,200. Frozen as dollars when you send.")).toBeInTheDocument()
}
const depositDue = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const c = within(canvasElement)
  await expect(await c.findByText("$300 (25%), due when Rosa approves")).toBeInTheDocument()
  await expect(c.queryByLabelText("Deposit as a percent of the total")).toBeNull()
}
const depositPaidFact = async ({ canvasElement }: { canvasElement: HTMLElement }) => void (await expect(await within(canvasElement).findByText("$300 (25%), paid by card")).toBeInTheDocument())
export const QuoteDraftDepositLaptop: Story = { render: draftDeposit, parameters: laptop, play: depositControl }
export const QuoteDraftDepositPhone: Story = { render: draftDeposit, parameters: phone, play: depositControl }
export const QuoteSentDepositLaptop: Story = { render: sentDeposit, parameters: laptop, play: depositDue }
export const QuoteSentDepositPhone: Story = { render: sentDeposit, parameters: phone, play: depositDue }
export const QuoteDepositPaidLaptop: Story = { render: paidDeposit, parameters: laptop, play: depositPaidFact }
export const QuoteDepositPaidPhone: Story = { render: paidDeposit, parameters: phone, play: depositPaidFact }
