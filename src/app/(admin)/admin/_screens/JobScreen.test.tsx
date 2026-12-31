import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { UndoToastProvider } from "@/components/blocks/Toast"
import { SERVICE_LIST } from "@/lib/services"
import type { JobActions } from "./job-actions-types"
import type { AdminData } from "@/lib/admin/types"
import { VisitPanel } from "./VisitPanel"
import { JobScreen } from "./JobScreen"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import { ANA_PROPERTY, jobPageData, withLateVisit, withReturnVisit, withVisitToday } from "./job-page-fixture"
import type { VisitActions } from "./visit-actions-types"

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)" || query === "(min-width: 640px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

// The live job page on the Jobs screen's fixtures (the same jobs the old panel's tests used): every action the panel had is reached from the page.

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
const visitActions = (): Partial<VisitActions> => ({ sendBill: vi.fn().mockResolvedValue(ok), remindBill: vi.fn().mockResolvedValue(ok), refundPayment: vi.fn().mockResolvedValue(ok) })

const view = (jobId: string, props: Partial<React.ComponentProps<typeof JobScreen>> = {}) =>
  render(
    <UndoToastProvider>
      <JobScreen data={jobsData} today={JOBS_TODAY} jobId={jobId} {...props} />
    </UndoToastProvider>,
  )

const page = () => within(document.querySelector('[data-slot="record-page"]') as HTMLElement)
const card = (name: string) => within(page().getByRole("region", { name }))
const ask = () => within(screen.getAllByRole("dialog").at(-1)!)
const footerButtons = () => [...document.querySelectorAll('[data-slot="record-footer"] button, [data-slot="record-footer"] a')].map((b) => b.textContent)
const primary = () => document.querySelector<HTMLElement>('[data-slot="record-footer"] > :first-child')!
const header = () => within(document.querySelector('[data-slot="record-page-actions"]') as HTMLElement)
const more = async (name: string | RegExp) => {
  await userEvent.click(header().getByRole("button", { name: "More" }))
  await userEvent.click(await screen.findByRole("menuitem", { name }))
}

describe("the job page", () => {
  it("is titled with its service and who it is for, with the stage and money pills", () => {
    view("job-d")
    expect(page().getByRole("heading", { level: 1 })).toHaveTextContent("Sprinkler repair")
    expect(document.querySelector('[data-slot="record-page"]')).toHaveTextContent(/for .+ · Sold/)
    expect(page().getByRole("link", { name: /Jobs/ })).toHaveAttribute("href", "/admin/jobs")
    for (const name of ["What's included", "Billing", "Messages"]) expect(page().getByRole("region", { name })).toBeInTheDocument()
    // a one-visit job has no Visits card: the band is its visit's facts and the header acts on it
    expect(page().queryByRole("region", { name: "Visits" })).toBeNull()
  })

  it("a job with more than one visit has a Visits card", () => {
    view("job-d", { data: withReturnVisit(jobsData, "job-d") })
    expect(page().getByRole("region", { name: "Visits" })).toBeInTheDocument()
  })

  it("names a Season Pass with its season: its visits as rows, the season card, and its lines read-only", () => {
    view("job_p-office", { actions: jobActions() })
    expect(page().getByRole("heading", { level: 1 })).toHaveTextContent("Season Pass 2027")
    expect(page().getByRole("region", { name: "Visits" })).toBeInTheDocument()
    expect(page().getByRole("region", { name: "Season Pass" })).toBeInTheDocument()
    expect(page().getByRole("region", { name: "What's included" })).toBeInTheDocument()
    expect(page().queryByRole("button", { name: "Add a line" })).toBeNull()
  })

  it("has one CustomerCard that links to the customer", () => {
    view("job-e")
    expect(document.querySelectorAll('a[href*="/customers"]').length).toBe(1)
  })

  it("a scheduled job acts on its visit from the page: Move leads, Mark complete is not offered before the visit's day, and Collect payment is one menu away", async () => {
    view("job-a", { actions: jobActions(), visitActions: visitActions() as VisitActions })
    const names = footerButtons()
    expect(names[0]).toBe("Move")
    expect(names).not.toContain("Mark complete")
    await userEvent.click(header().getByRole("button", { name: "More" }))
    expect((await screen.findAllByRole("menuitem")).map((i) => i.textContent)).toEqual(["Edit", "Send a text", "Add a line", "New visit", "Collect payment", "Cancel job"])
    await userEvent.keyboard("{Escape}")
    expect(primary()).toHaveClass("bg-primary-dark")
    expect(names.some((n) => n?.startsWith("Collect"))).toBe(false)
    await userEvent.click(primary())
    expect(await ask().findByRole("heading", { name: "Move" })).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await more("Collect payment")
    expect(ask().getByRole("heading", { name: "How is this paid?" })).toBeInTheDocument()
  })

  it("lists every visit with its day, who has it and its pills, and a row opens that visit in place on the page, one at a time", async () => {
    view("job-a", { data: withReturnVisit(jobsData, "job-a"), actions: jobActions(), visitActions: visitActions() as VisitActions })
    const rows = [...document.querySelectorAll<HTMLElement>('[data-slot="trip-row"] > button[aria-expanded]')]
    expect(rows).toHaveLength(2)
    const row = card("Visits").getByRole("button", { name: /Sprinkler repair.*Thu, Nov 19/ })
    expect(row).toHaveTextContent(/Thu, Nov 19, (Any time|\d+(:\d+)? to \d+(:\d+)? [ap]m), Ryan Garner/)
    expect(row).toHaveTextContent("Scheduled")
    // the visit that leads is open to begin with: its facts and its own buttons, and no panel over the page
    const open = () => document.querySelector<HTMLElement>('[data-slot="trip-row"][data-open="true"]')!
    expect(within(open()).getByText("When")).toBeInTheDocument()
    expect(within(open()).getByRole("button", { name: "Move" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "At the property" })).toBeNull()
    // the other row opens in its place, and the first shuts
    const other = rows.find((r) => r.getAttribute("aria-expanded") === "false")!
    await userEvent.click(other)
    expect(other).toHaveAttribute("aria-expanded", "true")
    expect(document.querySelectorAll('[data-slot="trip-row"][data-open="true"]')).toHaveLength(1)
    // pressing an open row shuts it
    await userEvent.click(other)
    expect(document.querySelectorAll('[data-slot="trip-row"][data-open="true"]')).toHaveLength(0)
  })

  it("an open visit's Move opens the visit's own Move dialog, and the header holds the job's buttons, not the visit's", async () => {
    view("job-a", { data: withReturnVisit(jobsData, "job-a"), actions: jobActions(), visitActions: visitActions() as VisitActions })
    expect(header().queryByRole("button", { name: "Move" })).toBeNull()
    expect(header().queryByRole("button", { name: "Open visit" })).toBeNull()
    const open = document.querySelector<HTMLElement>('[data-slot="trip-row"][data-open="true"]')!
    await userEvent.click(within(open).getByRole("button", { name: "Move" }))
    expect(await ask().findByRole("heading", { name: "Move" })).toBeInTheDocument()
  })

  it("a visit of this job named in ?visit= opens its row in place, not the panel", () => {
    const data = withReturnVisit(jobsData, "job-a")
    const ids = data.visits.filter((v) => v.jobId === "job-a").map((v) => v.id)
    const later = ids.find((id) => id !== ids[0])!
    view("job-a", { data, defaultVisitId: later })
    expect(screen.queryByRole("heading", { name: "At the property" })).toBeNull()
    const open = document.querySelectorAll('[data-slot="trip-row"][data-open="true"]')
    expect(open).toHaveLength(1)
  })

  it("a done job that is unpaid leads with Collect $145; it opens How is this paid? and Record sends the amount owed", async () => {
    const actions = jobActions()
    view("job-d", { actions, visitActions: visitActions() as VisitActions })
    expect(footerButtons()[0]).toBe("Collect $145")
    await userEvent.click(primary())
    expect(ask().getByRole("heading", { name: "How is this paid?" })).toBeInTheDocument()
    expect(ask().getByRole("radio", { name: /^Send an invoice/ })).toBeInTheDocument()
    await userEvent.type(ask().getByLabelText(/Check number/), "1042")
    await userEvent.click(ask().getByRole("button", { name: "Record $145 paid" }))
    expect(actions.recordPayment).toHaveBeenCalledWith("job-d", { method: "check", amount: 145, reference: "1042" })
  })

  it("a visit's Collect takes that visit, not the rest of the job: the button says the amount the visit's said", async () => {
    const two = withReturnVisit(jobsData, "job-d")
    const data: AdminData = {
      ...two,
      visits: two.visits.map((v) => (v.id === "job-d-return" ? { ...v, status: "completed", completedOn: "2026-11-11" } : v)),
      jobs: (two.jobs ?? []).map((j) => (j.id === "job-d" ? { ...j, total: 240, money: { ...j.money!, total: 240, owed: 240 } } : j)),
    }
    const actions = jobActions()
    const acts = { ...visitActions(), recordPayment: vi.fn().mockResolvedValue(ok) } as unknown as VisitActions
    view("job-d", { data, actions, visitActions: acts, defaultVisitId: "office-owed" })
    await userEvent.click(page().getByRole("button", { name: "Collect $145" }))
    await userEvent.click(ask().getByRole("button", { name: "Record $145 paid" }))
    expect(acts.recordPayment).toHaveBeenCalledWith("office-owed", expect.objectContaining({ method: "check" }))
    expect(actions.recordPayment).not.toHaveBeenCalled()
  })

  // The action's fresh data arrives after the question does: `data` never changes here, as on the live page in that moment.
  // Mark complete is offered on the visit's day (and after), so these use the job's visit moved to the fixtures' today.
  const onItsDay = withVisitToday(jobsData, "job-a")
  const markComplete = async (within_ = header()) => {
    await userEvent.click(within_.getByRole("button", { name: "Mark complete" }))
    await userEvent.click(ask().getByRole("button", { name: /^Mark complete/ }))
    await waitFor(() => expect(ask().getByRole("heading", { name: "How is this paid?" })).toBeInTheDocument())
  }
  const marking = () => ({ ...visitActions(), markDone: vi.fn().mockResolvedValue(ok) }) as unknown as VisitActions

  it("right after Mark complete the visit counts as complete: Send an invoice is offered with no reload", async () => {
    view("job-a", { data: onItsDay, actions: jobActions(), visitActions: marking() })
    await markComplete()
    expect(ask().getByRole("radio", { name: /^Send an invoice/ })).toBeEnabled()
    expect(ask().queryByText(/Other visits of this job are ahead/)).toBeNull()
  })

  it("the visit panel gives the same answer: complete at once, Send an invoice offered, and the server's own data wins when it comes", async () => {
    const visitId = jobsData.visits.find((v) => v.jobId === "job-a")!.id
    const panel = (data: AdminData) => <VisitPanel data={data} today={JOBS_TODAY} visitId={visitId} open onOpenChange={() => undefined} onOpenVisit={() => undefined} actions={marking()} />
    const { rerender } = render(<UndoToastProvider>{panel(onItsDay)}</UndoToastProvider>)
    await markComplete(within(screen.getByRole("dialog")))
    expect(ask().getByRole("radio", { name: /^Send an invoice/ })).toBeEnabled()
    expect(ask().getByText("Complete")).toBeInTheDocument()
    // undone before it was seen: the fresh data says scheduled, and so does the panel
    rerender(<UndoToastProvider>{panel({ ...onItsDay })}</UndoToastProvider>)
    expect(ask().queryByText("Complete")).toBeNull()
  })

  it("right after Mark complete on a job with a return visit still ahead, the invoice waits for the last visit", async () => {
    view("job-a", { data: withReturnVisit(onItsDay, "job-a"), actions: jobActions(), visitActions: marking() })
    await markComplete(within(document.querySelector<HTMLElement>('[data-slot="trip-row"][data-open="true"]')!))
    expect(ask().getByText(/Other visits of this job are ahead/)).toBeInTheDocument()
  })

  it("Send an invoice sits inside How is this paid? and goes only on its own button", async () => {
    const visits = visitActions()
    view("job-d", { actions: jobActions(), visitActions: visits as VisitActions })
    await userEvent.click(primary())
    await userEvent.click(ask().getByRole("radio", { name: /^Send an invoice/ }))
    expect(visits.sendBill).not.toHaveBeenCalled()
    // unticking "Include the visit report" sends the invoice without "What we did"
    await userEvent.click(ask().getByRole("checkbox", { name: "Include the visit report (the checklist and photos)" }))
    await userEvent.click(ask().getByRole("button", { name: "Send the invoice" }))
    expect(visits.sendBill).toHaveBeenCalledWith("job-d", { report: false })
  })

  it("a done job with its invoice out says so in Billing, links the invoice's page once, and offers only the money in hand", async () => {
    view("job-f", { actions: jobActions(), visitActions: visitActions() as VisitActions })
    expect(card("Billing").getAllByText(/Past due since/).length).toBeGreaterThan(0)
    expect(card("Billing").getAllByRole("link", { name: /INV-2026-0002/ })[0]).toHaveAttribute("href", "/admin/invoices/inv-kim")
    await userEvent.click(primary())
    expect(ask().queryByRole("radio", { name: /^Send an invoice/ })).toBeNull()
    expect(ask().getByRole("radio", { name: /^Check/ })).toBeInTheDocument()
  })

  it("an invoice that is out can be reminded from the job's Billing, with the effect said first, and its pay page is under More", async () => {
    const visits = visitActions()
    view("job-f", { actions: jobActions(), visitActions: visits as VisitActions })
    await userEvent.click(card("Billing").getByRole("button", { name: "Remind" }))
    expect(ask().getByRole("heading", { name: "Send a payment reminder" })).toBeInTheDocument()
    expect(visits.remindBill).not.toHaveBeenCalled()
    await userEvent.click(ask().getByRole("button", { name: /^Send/ }))
    await waitFor(() => expect(visits.remindBill).toHaveBeenCalledWith("inv-kim"))
    await userEvent.click(page().getByRole("button", { name: "More" }))
    expect(await screen.findByRole("menuitem", { name: /Open pay page/ })).toHaveAttribute("href", expect.stringContaining("/pay/inv-kim"))
  })

  it("one job, one money word: a past-due job's visit row says Past due like the header, the band and Billing", () => {
    view("job-f", { data: withReturnVisit(jobsData, "job-f"), actions: jobActions(), visitActions: visitActions() as VisitActions })
    expect(card("Visits").getByText("Past due")).toBeInTheDocument()
    expect(card("Visits").queryByText("Invoice sent")).toBeNull()
    expect(document.querySelector('[data-slot="record-page-badges"]')).toHaveTextContent("Past due")
    expect(document.querySelector('[data-slot="summary-band"]')).toHaveTextContent(/Past due/)
    expect(card("Billing").getAllByText(/Past due/).length).toBeGreaterThan(0)
  })

  it("the When cell keeps its time line on a phone", () => {
    view("job-a")
    const sub = document.querySelector('[data-slot="summary-cell"] p.type-admin-body') as HTMLElement
    expect(sub.className).not.toContain("hidden")
    expect(sub).toHaveTextContent(/Any time|\d+(:\d+)? to \d+(:\d+)? [ap]m/)
  })

  it("a done and paid job reads Paid in full with its payment and has no primary button", async () => {
    view("job-e", { actions: jobActions(), visitActions: visitActions() as VisitActions })
    expect(card("Billing").getByText("Paid in full")).toBeInTheDocument()
    expect(card("Billing").getByText(/Check #?1038/)).toBeInTheDocument()
    expect(primary().textContent).toBe("More")
    await more("New visit")
    expect(ask().getByRole("heading", { name: "New visit" })).toBeInTheDocument()
  })

  it("strikes a canceled line through and adds up only the live ones; an unpriced line says $0", () => {
    view("job-install", { actions: jobActions() })
    const lines = card("What's included")
    expect(lines.getByText("Drip zone").closest("div")).toHaveClass("line-through")
    expect(lines.getByText("$1,310")).toBeInTheDocument()
    view("job-b")
    expect(screen.getAllByText("$0").length).toBeGreaterThan(0)
  })

  it("changes a line's price and quantity in place and says the API's refusal", async () => {
    const actions = jobActions({ updateLine: vi.fn().mockResolvedValue({ ok: false, message: "That visit is complete and paid, so its line cannot change" }) })
    view("job-install", { actions })
    await userEvent.click(card("What's included").getByRole("button", { name: "Edit Controller" }))
    const qty = ask().getByLabelText("Quantity")
    await userEvent.clear(qty)
    await userEvent.type(qty, "2")
    const price = ask().getByLabelText("Price each")
    await userEvent.clear(price)
    await userEvent.type(price, "250")
    await userEvent.click(ask().getByRole("button", { name: "Save" }))
    expect(actions.updateLine).toHaveBeenCalledWith("l-2", { name: "Controller", description: null, quantity: 2, unitPrice: 250 })
    expect(await ask().findByText("That visit is complete and paid, so its line cannot change")).toBeInTheDocument()
  })

  it("offers Open quote on a job that waits on one to the office, never to a tech", () => {
    const openQuote = vi.fn()
    const { unmount } = view("job-b", { actions: jobActions({ openQuote }) })
    expect(screen.getByRole("region", { name: "Quote" })).toBeInTheDocument()
    unmount()
    view("job-b", { actions: jobActions({ openQuote }), tech: true })
    expect(screen.queryByRole("region", { name: "Quote" })).toBeNull()
  })

  it("a job that needs a quote leads with Add a line, which opens the line form, and adds a free line", async () => {
    const actions = jobActions()
    view("job-b", { actions })
    expect(footerButtons()[0]).toBe("Add a line")
    expect(screen.getAllByRole("button", { name: "Add a line" })).toHaveLength(1)
    await userEvent.click(primary())
    await userEvent.type(ask().getByRole("combobox"), "Valve box")
    await userEvent.click(ask().getByRole("option", { name: 'Add "Valve box"' }))
    await userEvent.clear(ask().getByLabelText("Quantity"))
    await userEvent.type(ask().getByLabelText("Quantity"), "3")
    await userEvent.type(ask().getByLabelText("Price each"), "40")
    await userEvent.click(ask().getByRole("button", { name: "Add a line" }))
    expect(actions.addLine).toHaveBeenCalledWith({ jobId: "job-b", name: "Valve box", description: null, quantity: 3, unitPrice: 40 })
  })

  it("adds a saved service from Settings to the job, with its price and what it includes", async () => {
    const actions = jobActions()
    view("job-b", { actions })
    await userEvent.click(primary())
    await userEvent.type(ask().getByRole("combobox"), "blowout")
    await userEvent.click(ask().getByRole("option", { name: /^Fall blowout/ }))
    const price = Number((ask().getByLabelText("Price each") as HTMLInputElement).value)
    expect(price).toBeGreaterThan(0)
    await userEvent.click(ask().getByRole("button", { name: "Add a line" }))
    expect(actions.addLine).toHaveBeenCalledWith({ jobId: "job-b", serviceKey: expect.stringMatching(/^blowout/), name: "Fall blowout", description: expect.any(String), quantity: 1, unitPrice: price })
  })

  it("cancels a line from Edit and shows the API's refusal", async () => {
    const actions = jobActions({ cancelLine: vi.fn().mockResolvedValue({ ok: false, message: "This line is already canceled" }) })
    view("job-install", { actions })
    await userEvent.click(card("What's included").getByRole("button", { name: "Edit Controller" }))
    // a sold line keeps its item
    expect(ask().queryByRole("button", { name: "Change the item" })).toBeNull()
    await userEvent.click(ask().getByRole("button", { name: "Cancel line" }))
    expect(actions.cancelLine).toHaveBeenCalledWith("l-2")
    expect(await ask().findByText("This line is already canceled")).toBeInTheDocument()
  })

  it("adds a visit to the job from the catalogue (New visit under More)", async () => {
    const actions = jobActions()
    view("job-a", { actions })
    await more("New visit")
    await userEvent.selectOptions(ask().getByLabelText("What is the visit for?"), "repair")
    await userEvent.click(ask().getByRole("button", { name: "New visit" }))
    expect(actions.addVisit).toHaveBeenCalledWith("job-a", { serviceKey: "repair" })
  })

  it("New visit and Add a line list every service Settings holds, an added one included", async () => {
    const actions = jobActions()
    const services = [...SERVICE_LIST.map((s) => ({ ...s, id: s.key })), { id: "drip-check", key: "drip-check", name: "Drip check", description: null, kind: "other", price: 80, slotMinutes: 60, quoteOnly: false }]
    view("job-a", { actions, data: { ...jobPageData, services } as unknown as AdminData })
    await more("New visit")
    const names = within(ask().getByLabelText("What is the visit for?")).getAllByRole("option").map((o) => o.textContent)
    for (const name of ["Water efficiency and drip", "Christmas lights", "Drip check"]) expect(names).toContain(name)
    expect(names.filter((n) => /zones/.test(n ?? ""))).toEqual([])
    await userEvent.keyboard("{Escape}")
    await more("Add a line")
    const items = ask().getAllByRole("option").map((o) => o.textContent ?? "")
    // the Rachio install is sold in two sizes at two prices, so Add a line names each; every other service is there once, with no zone band
    expect(items.filter((i) => i.startsWith("Rachio smart controller install, "))).toHaveLength(2)
    expect(items.filter((i) => !i.startsWith("Rachio"))).toHaveLength(names.slice(1).filter((n) => !n?.startsWith("Rachio")).length)
    for (const name of ["Spring turn-on", "Water efficiency and drip", "Christmas lights", "Drip check"]) expect(items.filter((i) => i.startsWith(name))).toHaveLength(1)
  })

  it("a job with one visit has ONE cancel under More, Cancel job: the visit's own dialog, and it cancels the whole job, told or not", async () => {
    const actions = jobActions()
    const cancelVisit = vi.fn().mockResolvedValue(ok)
    view("job-a", { actions, visitActions: { ...visitActions(), cancel: cancelVisit } as VisitActions })
    await userEvent.click(header().getByRole("button", { name: "More" }))
    const items = (await screen.findAllByRole("menuitem")).map((i) => i.textContent)
    expect(items.filter((i) => i === "Cancel job")).toHaveLength(1)
    expect(items).not.toContain("Cancel visit")
    await userEvent.click(screen.getByRole("menuitem", { name: "Cancel job" }))
    expect(ask().getByRole("heading", { name: /^Cancel .+'s sprinkler repair/ })).toBeInTheDocument()
    await userEvent.click(ask().getByRole("button", { name: /^Cancel and (text|email) the customer$/ }))
    await waitFor(() => expect(actions.cancelJob).toHaveBeenCalledWith("job-a", { notify: true }))
    expect(cancelVisit).not.toHaveBeenCalled()
  })

  it("a job with a return visit keeps both: Cancel job in the header (the plain confirm, nobody told) and Cancel visit on the visit", async () => {
    const actions = jobActions()
    view("job-a", { actions, data: withReturnVisit(jobsData, "job-a") })
    await more("Cancel job")
    expect(ask().getByRole("heading", { name: "Cancel this job?" })).toBeInTheDocument()
    await userEvent.click(ask().getByRole("button", { name: "Cancel job" }))
    await waitFor(() => expect(actions.cancelJob).toHaveBeenCalledWith("job-a"))
    const open = document.querySelector<HTMLElement>('[data-slot="trip-row"][data-open="true"]')!
    await userEvent.click(within(open).getByRole("button", { name: "More" }))
    expect(await screen.findByRole("menuitem", { name: "Cancel visit" })).toBeInTheDocument()
  })

  it("says why in the dialog when the job holds a payment, and offers no way to cancel it", async () => {
    const actions = jobActions()
    view("job-install", { actions })
    await more("Cancel job")
    expect(ask().getByText("This job has a payment. Refund it first.")).toBeInTheDocument()
    expect(ask().queryByRole("button", { name: "Cancel job" })).toBeNull()
  })

  it("a Season Pass keeps its own buttons: Change the pass, Send card link, Resend confirmation, Cancel pass", async () => {
    const actions = jobActions()
    view("job_p-office", { actions })
    // the pass's own buttons are the header's; each visit's are on its row
    await userEvent.click(header().getByRole("button", { name: "Change the pass" }))
    expect(await ask().findByRole("heading", { name: "Change the pass" })).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await userEvent.click(header().getByRole("button", { name: "More" }))
    for (const name of ["Send card link", "Resend confirmation", "Cancel pass"]) expect(await screen.findByRole("menuitem", { name })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("menuitem", { name: "Send card link" }))
    await waitFor(() => expect(actions.pass!.sendCardUpdateLink).toHaveBeenCalled())
  })

  it("a canceled job has no buttons", () => {
    view("job-h", { actions: jobActions() })
    expect(footerButtons()).toEqual([])
  })

  it("a tech reads the same job with no job buttons and no line editor", () => {
    view("job-d", { readOnly: true, actions: jobActions() })
    for (const name of ["Collect $145", "New visit", "Add a line", "Remind"]) expect(page().queryByRole("button", { name })).toBeNull()
    expect(document.querySelector('a[href*="/customers"]')).toBeInTheDocument()
  })

  it("a visit named in ?visit= opens over the page", async () => {
    const id = jobsData.visits.find((v) => v.jobId === "job-a")!.id
    view("job-a", { defaultVisitId: id })
    expect(await screen.findByRole("heading", { name: "At the property" })).toBeInTheDocument()
  })

  it("shows each line's description under its name, as the prototype does", () => {
    view("job-d", { data: jobPageData })
    const included = card("What's included")
    expect(included.getByText(/A visit to find the problem/)).toBeInTheDocument()
  })

  it("draws the Property card with the gate code, must be home and the access note, and a manager's Edit opens the yard's fields", async () => {
    const updateProperty = vi.fn().mockResolvedValue(ok)
    view("job-d", { data: jobPageData, actions: jobActions(), visitActions: { ...visitActions(), updateProperty } as unknown as VisitActions })
    const property = card("Property")
    expect(property.getByText("Gate code")).toBeInTheDocument()
    expect(property.getByText("5102")).toBeInTheDocument()
    expect(property.getByText("Must be home")).toBeInTheDocument()
    expect(property.getByText("Side gate by the garage, dog is friendly.")).toBeInTheDocument()
    expect(property.getByText("Zones")).toBeInTheDocument()
    await userEvent.click(property.getByRole("button", { name: "Edit" }))
    const zones = await property.findByLabelText(/zones/i)
    await userEvent.clear(zones)
    await userEvent.type(zones, "10")
    await userEvent.click(property.getByRole("button", { name: /^Save/ }))
    await waitFor(() => expect(updateProperty).toHaveBeenCalledWith(ANA_PROPERTY, { zones: 10 }))
  })

  it("a tech sees the Property card with no Edit, and a read key sees no gate code or access note", () => {
    const { unmount } = view("job-d", { data: jobPageData, tech: true, visitActions: visitActions() as VisitActions })
    expect(card("Property").queryByRole("button", { name: "Edit" })).toBeNull()
    expect(card("Property").getByText("5102")).toBeInTheDocument()
    unmount()
    view("job-d", { data: jobPageData, readOnly: true })
    expect(card("Property").queryByText("Gate code")).toBeNull()
    expect(card("Property").queryByText("Side gate by the garage, dog is friendly.")).toBeNull()
  })

  it("lists the property's earlier complete visits as Past visits, a row opening that visit's job, and says First visit here when there are none", () => {
    const { unmount } = view("job-d", { data: jobPageData })
    const past = within(page().getByRole("region", { name: /^Past visits at / }))
    expect(past.getByRole("link", { name: /Sprinkler repair/ })).toHaveAttribute("href", "/admin/jobs/job-ana-past")
    expect(document.body).toHaveTextContent("Replaced a cracked head in zone 5")
    unmount()
    view("job-a", { data: jobPageData })
    expect(page().getByText("First visit here.")).toBeInTheDocument()
  })
})

describe("a Late visit on the job page", () => {
  it("shows the prototype's banner and Late beside the pill, with Mark complete leading", () => {
    view("job-a", { data: withLateVisit(jobsData, "job-a"), visitActions: visitActions() as VisitActions })
    expect(screen.getByText("This visit was Tue, Nov 10 and was never marked complete.")).toBeInTheDocument()
    expect(document.querySelector('[data-slot="late-note"]')).toHaveTextContent("Late")
    expect(primary()).toHaveTextContent("Mark complete")
  })
  it("has no banner while the visit is ahead", () => {
    view("job-a", { visitActions: visitActions() as VisitActions })
    expect(screen.queryByText(/was never marked complete/)).toBeNull()
  })
})
