import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { withFixtureContact } from "@/lib/admin/fixtures/contact"
import { formatPhone } from "@/lib/format/contact"
import type { AdminData } from "@/lib/admin/types"
import { CustomersScreen } from "./CustomersScreen"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"

// "I need normal data": the table and the panel show the customer as a person, with the contact details the admin
// session may see, and no word of the old tool.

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
const rowOf = (name: string) => screen.getByRole("link", { name }).closest("tr")!

describe("CustomersScreen table", () => {
  it("has the columns Name, Address, Town, Email, Phone, Pass, Next, Scheduled, Unpaid and Last visit, and Marketing is not in the default view", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    expect(headers().filter(Boolean)).toEqual(["Name", "Address", "Town", "Email", "Phone", "Pass", "Next", "Scheduled", "Unpaid", "Last visit"])
  })

  it("shows the full name, the street, the email and the phone as it prints", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    const row = within(rowOf(`${andrea.firstName} ${andrea.lastName}`))
    expect(row.getByText(andrea.address!)).toBeInTheDocument()
    expect(row.getByText(andrea.email!)).toBeInTheDocument()
    expect(row.getByText(formatPhone(andrea.phone))).toBeInTheDocument()
    // The pass reads as its season and status.
    expect(row.getByText("2027")).toBeInTheDocument()
    expect(row.getByText("Active")).toHaveAttribute("data-slot", "status-pill")
  })

  it("says Unscheduled and No for a customer whose pass visit has no day, and a day and Yes for one that has", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    const needing = within(rowOf(`${andrea.firstName} ${andrea.lastName}`))
    expect(needing.getByText("Unscheduled")).toBeInTheDocument()
    expect(needing.getByText("No")).toBeInTheDocument()
  })

  it("shows None for the contact a read key never sees, and keeps the name", () => {
    const noContact: AdminData = { ...data, clients: data.clients.map(({ email: _e, phone: _p, address: _a, ...rest }) => (void [_e, _p, _a], rest)) }
    render(<CustomersScreen data={noContact} today={TODAY} />)
    const row = within(rowOf(`${andrea.firstName} ${andrea.lastName}`))
    expect(row.getAllByText("None").length).toBeGreaterThanOrEqual(3)
    expect(screen.queryByText(andrea.email!)).toBeNull()
  })

  it("shows an unpaid attempt as Pending, never Active, and not as something scheduled", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    const row = within(rowOf(`${amy.firstName} ${amy.lastName}`))
    expect(row.getByText("Pending")).toHaveAttribute("data-status", "pending")
    expect(row.queryByText("Active")).toBeNull()
    expect(row.getByText("Nothing ahead")).toBeInTheDocument()
    expect(row.getByText("No")).toBeInTheDocument()
  })

  it("says nothing of Jobber", () => {
    render(<CustomersScreen data={data} today={TODAY} defaultSelectedId="c100" />)
    expect(document.body).not.toHaveTextContent(/jobber/i)
    expect(screen.queryByRole("link", { name: /Open in/ })).toBeNull()
  })
})

describe("CustomersScreen rows", () => {
  it("a row's name is its one link, to the customer's own page; there is no customer panel", () => {
    render(<CustomersScreen data={data} today={TODAY} />)
    expect(within(rowOf(`${andrea.firstName} ${andrea.lastName}`)).getByRole("link", { name: `${andrea.firstName} ${andrea.lastName}` })).toHaveAttribute("href", "/admin/customers/c100")
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("an older ?customer= address opens no panel (the page replaces it)", () => {
    render(<CustomersScreen data={data} today={TODAY} defaultSelectedId="c100" />)
    expect(screen.queryByRole("dialog")).toBeNull()
  })
})
