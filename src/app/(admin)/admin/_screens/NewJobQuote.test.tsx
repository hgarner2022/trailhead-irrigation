import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { withFixtureContact } from "@/lib/admin/fixtures/contact"
import type { AdminData } from "@/lib/admin/types"
import { NewJob } from "./NewJob"
import { EMPTY_PERSON, type CustomerChoice } from "./CustomerPicker"
import { quoteFor, quoteInputOf } from "./NewJobQuote"
import type { VisitActions } from "./visit-actions-types"

// New job's New quote in the live admin: on when the host's actions can make a quote, the customer (chosen or typed in) carried to the reviewed New quote sheet in memory, one `createQuote`,
// then the quote's page. A service with no catalogue price has New quote alone (the reviewed design: no job exists until the quote is approved).
const push = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/admin/jobs" }))

const data = withFixtureContact(snapshot as AdminData)
const TODAY = "2026-11-12T19:56:30Z"

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})
beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(window, "matchMedia", { writable: true, value: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) })
})

const typed: CustomerChoice = { chosen: undefined, isNew: true, query: "", email: "", person: { ...EMPTY_PERSON, firstName: "Rosa", lastName: "Delgado", address: "212 Spruce Ct", town: "Louisville", phone: "(970) 555-0166" } }

function openLive(over: { customerId?: string; customer?: CustomerChoice; onOpenChange?: (o: boolean) => void } = {}) {
  const actions = {
    createVisit: vi.fn(async () => ({ ok: true as const, data: { id: "v1", jobId: "j1" } })),
    sellPass: vi.fn(),
    createQuote: vi.fn<(input: unknown) => Promise<{ ok: true; data: { id: string; number: string; customerId: string } } | { ok: false; message: string }>>(async () => ({ ok: true as const, data: { id: "q-made", number: "Q-2027-0009", customerId: "c9" } })),
  }
  const onOpenChange = over.onOpenChange ?? vi.fn()
  render(<NewJob data={data} today={TODAY} open onOpenChange={onOpenChange} customerId={over.customerId} initial={over.customer ? { customer: over.customer } : {}} actions={actions as unknown as VisitActions} />)
  return { actions, onOpenChange }
}
const choose = (value: string) => userEvent.selectOptions(screen.getByLabelText("What are we doing?"), value)
const actionNames = () => Array.from(document.querySelectorAll("[data-slot=new-job-actions] button")).map((b) => b.textContent)

describe("New job's New quote in the live admin", () => {
  it("is on when the host can make a quote: Add job and New quote for a priced service, New quote alone for one with no price", async () => {
    openLive({ customerId: "c100" })
    await choose("repair")
    expect(actionNames()).toEqual(["Add job", "New quote"])
    await choose("lights")
    expect(actionNames()).toEqual(["New quote"])
  })

  it("opens the New quote sheet with the customer and the service, makes one Draft quote and goes to its page; no job is made", async () => {
    const { actions } = openLive({ customerId: "c100" })
    await choose("lights")
    await userEvent.click(screen.getByRole("button", { name: "New quote" }))
    const sheet = await screen.findByRole("dialog", { name: "New quote" })
    await userEvent.click(within(sheet).getByRole("button", { name: "New quote" }))
    await waitFor(() => expect(actions.createQuote).toHaveBeenCalledTimes(1))
    expect(actions.createQuote).toHaveBeenCalledWith(expect.objectContaining({ customerId: "c100", serviceName: expect.stringMatching(/lights/i) }))
    expect(actions.createVisit).not.toHaveBeenCalled()
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/quotes/q-made?new=1"))
  })

  it("carries a customer typed in New job to the quote in memory: created with the quote, never put in the address", async () => {
    const { actions } = openLive({ customer: typed })
    await choose("lights")
    await userEvent.click(screen.getByRole("button", { name: "New quote" }))
    const sheet = await screen.findByRole("dialog", { name: "New quote" })
    await userEvent.click(within(sheet).getByRole("button", { name: "New quote" }))
    await waitFor(() => expect(actions.createQuote).toHaveBeenCalledWith(expect.objectContaining({ newCustomer: expect.objectContaining({ firstName: "Rosa", lastName: "Delgado", phone: "(970) 555-0166", property: { address: "212 Spruce Ct", town: "Louisville" } }) })))
    expect(push).toHaveBeenCalledTimes(1)
    expect(push.mock.calls[0]![0]).not.toMatch(/Rosa|Delgado|Spruce|555/)
  })

  it("a refusal keeps the New quote sheet open with the API's words; closing it closes New job", async () => {
    const onOpenChange = vi.fn()
    const { actions } = openLive({ customerId: "c100", onOpenChange })
    actions.createQuote.mockResolvedValueOnce({ ok: false, message: "Customer not found" })
    await choose("lights")
    await userEvent.click(screen.getByRole("button", { name: "New quote" }))
    const sheet = await screen.findByRole("dialog", { name: "New quote" })
    await userEvent.click(within(sheet).getByRole("button", { name: "New quote" }))
    expect(await within(sheet).findByText("Customer not found")).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalled()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})

describe("quoteInputOf and quoteFor", () => {
  it("a customer on file is sent by id, one typed in as a new customer; the toast names them", () => {
    const pick = { key: "lights", other: "" }
    expect(quoteInputOf({ chosen: "c100", isNew: false, person: EMPTY_PERSON, query: "", email: "" }, { name: "Christmas lights" }, pick, data.clients)).toMatchObject({ customerId: "c100", serviceName: "Christmas lights" })
    expect(quoteInputOf(typed, { name: "Christmas lights" }, pick, data.clients)).toMatchObject({ newCustomer: { firstName: "Rosa", lastName: "Delgado" }, serviceName: "Christmas lights" })
    expect(quoteFor(typed, data)).toBe("Rosa Delgado")
  })
})
