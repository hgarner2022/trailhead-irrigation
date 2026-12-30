import { beforeAll, describe, expect, it, onTestFinished, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { withFixtureContact } from "@/lib/admin/fixtures/contact"
import type { AdminData } from "@/lib/admin/types"
import { CustomersScreen } from "./CustomersScreen"

// The live Customers list is the reviewed prototype's: Customer, Status, Property, Next visit, Unpaid, Season Pass and the row's New job; views over the list.

const full = withFixtureContact(snapshot as AdminData)
// Three customers on the first page: Andrea (an active pass, two jobs needing a day), Reese (a day set) and Amy (an unpaid attempt).
const data: AdminData = { ...full, clients: full.clients.filter((c) => ["c100", "c121", "c1"].includes(c.id)) }
const TODAY = "2026-11-12T19:56:30Z"
const andrea = data.clients.find((c) => c.id === "c100")!
const amy = data.clients.find((c) => c.id === "c1")!

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

const headers = () => screen.getAllByRole("columnheader").map((h) => h.textContent?.replace(/,? sorted.*$/, "").trim())
const openView = (name: string) => userEvent.click(screen.getByRole("tab", { name: new RegExp(`^${name}`) }))
const rowOf = (name: string) => screen.getByRole("link", { name }).closest("tr")!

describe("CustomersScreen table", () => {
  it("has the prototype's columns: Customer, Status, Property, Next visit, Unpaid, Season Pass and the row's actions", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    expect(headers().filter(Boolean)).toEqual(["Customer", "Status", "Property", "Next visit", "Unpaid", "Season Pass", "Actions"])
  })

  it("finds a customer by the street of a second property, and shows that property while it is searched", async () => {
    const twoHomes: AdminData = { ...data, clients: data.clients.map((c) => (c.id === andrea.id ? { ...c, properties: [{ id: "pr-1", mustBeHome: false, address: andrea.address!, town: andrea.town }, { id: "pr-2", mustBeHome: false, address: "675 Moffat St", town: "Lafayette" }] } : c)) }
    render(<CustomersScreen data={twoHomes} today={TODAY} />)
    const row = () => within(rowOf(`${andrea.firstName} ${andrea.lastName}`))
    expect(row().getByText(`${andrea.address}, ${andrea.town}`)).toBeInTheDocument()
    await userEvent.type(screen.getByRole("searchbox", { name: "Search by name or street" }), "moffat")
    expect(row().getByText("675 Moffat St, Lafayette")).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: `${amy.firstName} ${amy.lastName}` })).toBeNull()
  })

  it("has the views with their counts, Current open, and says the count and the passes in the header", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([expect.stringMatching(/^Current3$/), expect.stringMatching(/^Active/), expect.stringMatching(/^New/), expect.stringMatching(/^Past customer/), "Archived0"])
    expect(screen.getByRole("tab", { name: /^Current/ })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByText(/3 customers, \d+ with a pass\./)).toBeInTheDocument()
  })

  it("keeps an archived customer under Archived, and leaves them out of the header's count", async () => {
    const marked: AdminData = { ...data, clients: data.clients.map((c) => (c.id === amy.id ? { ...c, archivedAt: "2026-11-06T17:00:00Z" } : c)) }
    render(<CustomersScreen data={marked} today={TODAY} />)
    expect(screen.queryByRole("link", { name: `${amy.firstName} ${amy.lastName}` })).toBeNull()
    expect(screen.getByText(/2 customers, \d+ with a pass\./)).toBeInTheDocument()
    await openView("Archived")
    expect(within(rowOf(`${amy.firstName} ${amy.lastName}`)).getByText("Archived")).toBeInTheDocument()
  })

  it("marks a Do not service customer with the tag beside the name, the reason as its tooltip", () => {
    const marked: AdminData = { ...data, clients: data.clients.map((c) => (c.id === andrea.id ? { ...c, doNotService: { reason: "Two unpaid invoices" } } : c)) }
    render(<CustomersScreen data={marked} today={TODAY} />)
    // the tag is part of the row's one link, so a screen reader hears the mark with the name
    const link = screen.getByRole("link", { name: new RegExp(`^${andrea.firstName} ${andrea.lastName}\\s*Do not service$`) })
    expect(within(link.closest("tr")!).getByTitle("Do not service: Two unpaid invoices")).toHaveTextContent("Do not service")
    expect(screen.getAllByText("Do not service")).toHaveLength(1)
  })

  it("shows the name, the status pill, the property and the Season Pass chip of a pass holder", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    const row = within(rowOf(`${andrea.firstName} ${andrea.lastName}`))
    expect(row.getByText(`${andrea.address!}, ${andrea.town}`)).toBeInTheDocument()
    expect(row.getByText("Active")).toHaveAttribute("data-slot", "status-pill")
    expect(row.getByText("Season Pass 2027")).toHaveAttribute("data-slot", "status-pill")
  })

  it("reads the property as the town alone and the next visit as None when nothing more is known, never as an old status word", () => {
    const noContact: AdminData = { ...data, clients: data.clients.map(({ email: _e, phone: _p, address: _a, ...rest }) => (void [_e, _p, _a], rest)) }
    render(<CustomersScreen data={noContact} today={TODAY} />)
    const row = within(rowOf(`${andrea.firstName} ${andrea.lastName}`))
    expect(row.getByText(andrea.town)).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/Scheduled|Nothing ahead|Last visit|Marketing/)
  })

  it("shows an unpaid attempt as no Season Pass chip and a New or Active customer with nothing ahead", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    const row = within(rowOf(`${amy.firstName} ${amy.lastName}`))
    expect(row.queryByText(/Season Pass 20/)).toBeNull()
    expect(row.getByText("None")).toBeInTheDocument()
  })

  it("says nothing of Jobber", () => {
    render(<CustomersScreen data={data} today={TODAY} defaultSelectedId="c100" />)
    expect(document.body).not.toHaveTextContent(/jobber/i)
    expect(screen.queryByRole("link", { name: /Open in/ })).toBeNull()
  })

  it("leaves out the Unpaid column for a tech", () => {
    render(<CustomersScreen data={data} today={TODAY} tech />)
    expect(headers()).not.toContain("Unpaid")
  })

  it("leaves out the row's New job for a read-only caller", () => {
    render(<CustomersScreen data={data} today={TODAY} readOnly />)
    expect(headers()).not.toContain("Actions")
    expect(screen.queryByRole("button", { name: /^New job for/ })).toBeNull()
  })
})

describe("CustomersScreen on a phone", () => {
  it("draws each customer as a card: the name, the property, the status pill, the next day, and no bare None or $0", () => {
    const media = (match: string) => (query: string) => ({ matches: query === match, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })
    vi.stubGlobal("matchMedia", media("(max-width: 767px)"))
    onTestFinished(() => void vi.stubGlobal("matchMedia", media("(min-width: 1024px)")))
    render(<CustomersScreen data={data} today={TODAY} />)
    const cards = screen.getAllByRole("link").filter((a) => a.getAttribute("data-slot") === "data-grid-card")
    expect(cards).toHaveLength(3)
    const card = within(cards.find((c) => c.textContent?.includes(andrea.lastName!))!)
    expect(card.getByText("Active")).toHaveAttribute("data-slot", "status-pill")
    expect(card.getByText(`${andrea.address!}, ${andrea.town}`)).toBeInTheDocument()
    for (const c of cards) expect(c).not.toHaveTextContent(/\bNone\b|\$0/)
  })
})

describe("CustomersScreen rows", () => {
  it("a row's name is its one link, to the customer's own page; there is no customer panel", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    expect(within(rowOf(`${andrea.firstName} ${andrea.lastName}`)).getByRole("link", { name: `${andrea.firstName} ${andrea.lastName}` })).toHaveAttribute("href", "/admin/customers/c100")
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("the row's New job opens the New job sheet with that customer chosen", async () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    await userEvent.click(within(rowOf(`${andrea.firstName} ${andrea.lastName}`)).getByRole("button", { name: `New job for ${andrea.firstName} ${andrea.lastName}` }))
    const sheet = await screen.findByRole("dialog")
    expect(within(sheet).getByText(`${andrea.firstName} ${andrea.lastName}`)).toBeInTheDocument()
  })

  it("an older ?customer= address opens no panel (the page replaces it)", () => {
    render(<CustomersScreen data={data} today={TODAY} defaultSelectedId="c100" />)
    expect(screen.queryByRole("dialog")).toBeNull()
  })
})
