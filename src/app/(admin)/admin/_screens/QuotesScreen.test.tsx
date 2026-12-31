import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { withFixtureContact } from "@/lib/admin/fixtures/contact"
import type { AdminData } from "@/lib/admin/types"

const push = vi.fn()
const replace = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace, refresh: vi.fn() }), usePathname: () => "/admin/quotes" }))
vi.mock("../(shell)/requests-quotes-actions", () => ({ createQuote: async () => ({ ok: true, data: { id: "q-made" } }), remindQuote: vi.fn() }))
vi.mock("../(shell)/bulk-actions", () => ({ archiveQuotes: vi.fn(), deleteQuotes: vi.fn() }))
import { QuotesScreen } from "./QuotesScreen"

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  Object.defineProperty(window, "matchMedia", { writable: true, value: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) })
})

describe("New quote from the Quotes list", () => {
  it("replaces the New quote address with the quote's page, so Back never reopens a blank New quote", async () => {
    render(<QuotesScreen quotes={[]} ids={{}} now="2026-11-12T19:56:30Z" newQuote={{ data: withFixtureContact(snapshot as AdminData), customerId: "c100" }} />)
    const sheet = await screen.findByRole("dialog", { name: "New quote" })
    await userEvent.selectOptions(within(sheet).getByLabelText("What is this for?"), "lights")
    await userEvent.click(within(sheet).getByRole("button", { name: "New quote" }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/quotes/q-made?new=1"))
    expect(push).not.toHaveBeenCalled()
    expect(replace).toHaveBeenCalledTimes(1)
  })
})
