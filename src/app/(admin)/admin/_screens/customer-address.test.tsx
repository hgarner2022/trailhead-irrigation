import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, renderHook } from "@testing-library/react"
import { UndoToastProvider } from "@/components/blocks/Toast"
import { CustomersScreen } from "./CustomersScreen"
import { HomeScreen } from "./HomeScreen"
import { ScheduleScreen } from "./ScheduleScreen"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import { recordFromAddress } from "@/lib/admin/record-url"
import { useRecordInAddress } from "./use-record"

// Every screen that used to open the customer in a panel now sends `?customer=<id>` (a link, a bookmark, an old email) to the customer's own page, and anything that opens a
// customer (the Messages drawer's Open customer, Cmd+K, a Customer line) goes there through the same hook. The other admin pages (Invoices, Quotes, Requests, Reports, Settings)
// are covered by the proxy's redirect (`legacy-customer.test.ts`).
const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn(), back: vi.fn(), forward: vi.fn(), prefetch: vi.fn() }))
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), useRouter: () => router }))

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

const id = jobsData.clients[0]!.id
const wrap = (node: React.ReactNode) => render(<UndoToastProvider>{node}</UndoToastProvider>)

describe("?customer= reaches the customer's page", () => {
  it.each([
    ["Home", () => <HomeScreen data={jobsData} today={JOBS_TODAY} defaultCustomerId={id} />],
    ["Schedule", () => <ScheduleScreen data={jobsData} today={JOBS_TODAY} defaultCustomerId={id} />],
    ["Customers", () => <CustomersScreen data={jobsData} today={JOBS_TODAY} defaultSelectedId={id} />],
  ])("on %s", (_name, node) => {
    router.replace.mockClear()
    wrap(node())
    expect(router.replace).toHaveBeenCalledWith(`/admin/customers/${id}`)
  })

  it("does not take New quote for a customer (?new=1&customer=) for a customer to open", () => {
    router.replace.mockClear()
    window.history.replaceState(null, "", `/admin/quotes?new=1&customer=${id}`)
    renderHook(() => useRecordInAddress(recordFromAddress()))
    expect(router.replace).not.toHaveBeenCalled()
    window.history.replaceState(null, "", "/")
  })

  it("opening a customer from anywhere (a Customer line, Cmd+K, the Messages drawer) pushes the page, not a panel", () => {
    router.push.mockClear()
    const { result } = renderHook(() => useRecordInAddress())
    result.current.open("customer", id)
    expect(router.push).toHaveBeenCalledWith(`/admin/customers/${id}`)
  })
})
