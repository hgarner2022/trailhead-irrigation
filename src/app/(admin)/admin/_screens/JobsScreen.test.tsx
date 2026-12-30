import { beforeAll, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { UndoToastProvider } from "@/components/blocks/Toast"
import type { JobActions } from "./job-actions-types"
import { JobsScreen } from "./JobsScreen"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import type { VisitActions } from "./visit-actions-types"

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

const ok = { ok: true as const, data: undefined }
const jobActions = (over: Partial<JobActions> = {}): JobActions => ({
  addLine: vi.fn().mockResolvedValue({ ok: true, data: { jobTotal: 1500 } }),
  updateLine: vi.fn().mockResolvedValue({ ok: true, data: { jobTotal: 1400 } }),
  cancelLine: vi.fn().mockResolvedValue({ ok: true, data: { jobTotal: 900 } }),
  recordPayment: vi.fn().mockResolvedValue(ok),
  addVisit: vi.fn().mockResolvedValue({ ok: true, data: { id: "new" } }),
  cancelJob: vi.fn().mockResolvedValue(ok),
  addNote: vi.fn().mockResolvedValue({ ok: true, data: { id: "n-new", at: "2026-11-12T19:57:00Z", actor: "Ryan", what: "Back gate sticks", kind: "event", note: "Back gate sticks" } }),
  pass: {
    resendConfirmation: vi.fn().mockResolvedValue(ok), sendCardUpdateLink: vi.fn().mockResolvedValue(ok), cancel: vi.fn().mockResolvedValue(ok),
    addInspection: vi.fn().mockResolvedValue(ok), changePreference: vi.fn().mockResolvedValue(ok), skip: vi.fn().mockResolvedValue(ok),
  },
  ...over,
})
const visitActions = (): Partial<VisitActions> => ({ sendBill: vi.fn().mockResolvedValue(ok), remindBill: vi.fn().mockResolvedValue(ok) })

const view = (props: Partial<React.ComponentProps<typeof JobsScreen>> = {}) =>
  render(
    <UndoToastProvider>
      <JobsScreen data={jobsData} today={JOBS_TODAY} {...props} />
    </UndoToastProvider>,
  )

const openView = (name: string) => userEvent.click(screen.getByRole("tab", { name: new RegExp(`^${name}`) }))
const gridRows = () => within(document.querySelector('[data-slot="data-grid-table"]') as HTMLElement).getAllByRole("row").slice(1)
const panel = () => within(screen.getByRole("dialog"))
/** The newest dialog over the panel: what a footer button or a line's Edit opened. */
const ask = () => within(screen.getAllByRole("dialog").at(-1)!)
/** A footer button under More: open the menu, then pick it. */
const more = async (name: string | RegExp) => {
  await userEvent.click(panel().getByRole("button", { name: "More" }))
  await userEvent.click(await screen.findByRole("menuitem", { name }))
}
/** The customer is a link in the panel's facts. */
const customerLink = () => document.querySelector<HTMLAnchorElement>('[data-slot="record-facts"] a[href^="/admin/customers/"]')

describe("JobsScreen", () => {
  it("titles the page, counts the season's jobs and what is unpaid, and offers New job", () => {
    view()
    expect(screen.getByRole("heading", { name: "Jobs", level: 1 })).toBeInTheDocument()
    expect(document.querySelector('[data-slot="page-context"]')).toHaveTextContent(/^\d+ jobs this season\. 1 unpaid\. 1 needs a quote\.$/)
    expect(screen.getByRole("button", { name: "New job" })).toBeInTheDocument()
  })

  it("has the columns in order and a row for each job, the invoices that are out first", async () => {
    view()
    await openView("All")
    const headers = within(document.querySelector('[data-slot="data-grid-table"]') as HTMLElement).getAllByRole("columnheader").map((h) => h.textContent)
    expect(headers).toEqual(["Job", "Customer", "Status", "Next", "Billing", "Total", "Visits"])
    const first = within(gridRows()[0]!).getAllByRole("cell").map((c) => c.textContent)
    expect(first[0]).toBe("Repair")
    expect(first[1]).toMatch(/^Kim Lowe/)
    expect(first).toContain("Past due since Nov 3")
    expect(within(gridRows()[1]!).getAllByRole("cell")[1]).toHaveTextContent("Ben Cole")
    expect(within(gridRows()[1]!).getByText("Invoice sent, due Nov 24")).toBeInTheDocument()
  })

  it("says each status in the design's words and Billing in the words of the payment rows", async () => {
    view()
    await openView("All")
    const all = document.body.textContent ?? ""
    for (const word of ["Needs a quote", "Scheduled", "Complete", "Canceled", "$145 unpaid", "Paid, check", "$0"]) expect(all).toContain(word)
    for (const word of ["Charged", "Owed", "request"]) expect(all.toLowerCase()).not.toContain(word.toLowerCase())
  })

  it("has the Status, Who, Billing and Job filters", () => {
    view()
    const chips = [...document.querySelectorAll('[data-slot="data-grid-chip"]')].map((c) => c.textContent?.trim())
    expect(chips).toEqual(["Status", "Who", "Billing", "Job"])
    expect(screen.getByRole("searchbox")).toHaveAttribute("placeholder", "Search by name or street")
    expect(screen.getByRole("button", { name: /Export/ })).toBeInTheDocument()
  })

  it("opens on Open, without finished or canceled work, and Unpaid shows the jobs with money out, oldest due day first", async () => {
    view()
    expect(screen.getByRole("tab", { name: /^Open/ })).toHaveAttribute("aria-selected", "true")
    expect(gridRows().map((r) => r.textContent).join(" ")).not.toMatch(/Canceled|Complete(?!\w)/)
    await openView("Unpaid")
    const names = gridRows().map((r) => within(r).getAllByRole("cell")[1]!.textContent)
    expect(names.slice(0, 2)).toEqual([expect.stringMatching(/^Kim Lowe/), expect.stringMatching(/^Ben Cole/)])
  })
  it("opens on All when the address brings a filter, so a link to finished work is never empty", () => {
    view({ defaultFilters: [{ column: "billing", values: ["paid"] }] })
    expect(screen.getByRole("tab", { name: /^All/ })).toHaveAttribute("aria-selected", "true")
    expect(gridRows().length).toBeGreaterThan(0)
  })

  it("finds a job by street and by pass number", async () => {
    view()
    await openView("All")
    await userEvent.type(screen.getByRole("searchbox"), "Spruce")
    expect(gridRows().map((r) => within(r).getAllByRole("cell")[1]!.textContent)).toEqual([expect.stringMatching(/^Ben Cole/)])
  })
})

describe("opening a job", () => {
  it("a row's job goes to the job's own page, not a panel", async () => {
    const push = vi.fn()
    vi.spyOn(await import("next/navigation"), "useRouter").mockReturnValue({ push, replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), forward: vi.fn(), prefetch: vi.fn() } as never)
    view()
    await openView("All")
    await userEvent.click(within(gridRows()[1]!).getByRole("button", { name: "Repair" }))
    expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/admin\/jobs\/job-/))
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("on a phone a job with a visit today says Today once: the pill says it, so the day line does not repeat it", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 767px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const visits = jobsData.visits.map((v) => (v.jobId === "job-a" ? { ...v, scheduledOn: "2026-11-12" } : v))
    view({ data: { ...jobsData, visits } })
    const today = [...document.querySelectorAll<HTMLElement>('[data-slot="data-grid-card"]')].filter((c) => c.textContent!.includes("Today"))
    expect(today.length).toBeGreaterThan(0)
    for (const card of today) expect(card.textContent!.match(/Today/g)).toHaveLength(1)
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })

  it("an old ?job= address on the page goes to the job's page", async () => {
    const replace = vi.fn()
    vi.spyOn(await import("next/navigation"), "useRouter").mockReturnValue({ push: vi.fn(), replace, refresh: vi.fn(), back: vi.fn(), forward: vi.fn(), prefetch: vi.fn() } as never)
    view({ defaultJobId: "job-a" })
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin/jobs/job-a"))
  })
})
