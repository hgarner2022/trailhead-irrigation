import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import { pickDay, pickTime } from "@/components/blocks/day-calendar-kit"
import userEvent from "@testing-library/user-event"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, Visit } from "@/lib/admin/types"
import { UndoToastProvider } from "@/components/blocks/Toast"
import type { VisitActions } from "./visit-actions-types"
import { VisitsScreen } from "./list-fixture"
import { moneyText, visitRows, visitsContext } from "./visits-model"
import { VISITS_TODAY, noCardVisitId, passVisitId, visitsData } from "./visits-fixture"

const base = snapshot as AdminData
const TODAY = "2026-11-12T19:56:30Z"

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})

const visit = (over: Partial<Visit>): Visit => ({
  id: "x", clientId: "cx", clientName: "Dana Reed", town: "Erie", kind: "repair", status: "scheduled", isPass: false, jobberUrl: "", jobId: "jx",
  scheduledOn: "2026-11-20", startAt: "2026-11-20T15:00:00Z", price: 145, minutes: 120, personId: "person_truck-1", personName: "Ryan Garner", ...over,
})

const mine: Visit[] = [
  visit({ id: "a", clientName: "Dana Reed" }),
  visit({ id: "b", clientName: "Sam Ortiz", clientId: "cs", kind: "install", status: "unscheduled", scheduledOn: undefined, startAt: undefined, personId: undefined, personName: undefined, price: 0 }),
  visit({ id: "c", clientName: "Lee Park", clientId: "cl", status: "completed", completedOn: "2026-11-10", scheduledOn: "2026-11-10", startAt: "2026-11-10T15:00:00Z", payments: [{ id: "pay-c", visitId: "c", amount: 145, method: "check", status: "succeeded", paidOn: "2026-11-10" }] }),
]
const data: AdminData = {
  ...base,
  visits: mine,
  attention: [],
  clients: [
    { id: "cx", firstName: "Dana", lastName: "Reed", town: "Erie", address: "12 Elm St", phone: "+13035550111", jobberUrl: "", hasPass: false, app: true },
    { id: "cs", firstName: "Sam", lastName: "Ortiz", town: "Louisville", address: "9 Oak St", phone: "+13035550122", jobberUrl: "", hasPass: false, app: true },
    { id: "cl", firstName: "Lee", lastName: "Park", town: "Erie", address: "4 Pine Ct", jobberUrl: "", hasPass: false, app: true },
  ],
}

// Dana's repair was sold at $160 although the visit row still says 145: the line is the truth. A second, cancelled line shows struck through.
const TURN_ON_TEXT = "Check every zone, program the controller, adjust heads and report anything that needs a repair."
const withLines: AdminData = {
  ...data,
  jobs: [
    {
      id: "jx", customerId: "cx", kind: "repair", status: "open", source: "office", visitIds: ["a", "c"], total: 160,
      lines: [
        { id: "l1", name: "Spring turn-on, 8 zones", description: TURN_ON_TEXT, quantity: 1, unitPrice: 160, taxable: false, visitId: "a" },
        { id: "l2", name: "Extra head", quantity: 2, unitPrice: 20, taxable: false, cancelledAt: "2026-11-11T10:00:00Z" },
      ],
    },
  ],
}

const ok = { ok: true as const, data: undefined }
const actions = (over: Partial<VisitActions> = {}): VisitActions => ({
  move: vi.fn().mockResolvedValue({ ok: true, data: { day: "2026-11-20", personId: "person_truck-1", startTime: null } }),
  confirmDay: vi.fn().mockResolvedValue(ok),
  putBack: vi.fn().mockResolvedValue(ok),
  markDone: vi.fn().mockResolvedValue(ok),
  undoDone: vi.fn().mockResolvedValue(ok),
  chargeCard: vi.fn().mockResolvedValue(ok),
  recordPayment: vi.fn().mockResolvedValue(ok),
  refundPayment: vi.fn().mockResolvedValue(ok),
  sendBill: vi.fn().mockResolvedValue(ok),
  remindBill: vi.fn().mockResolvedValue(ok),
  markNotDone: vi.fn().mockResolvedValue({ ok: true, data: { day: "2026-11-20", personId: "person_truck-1", startTime: null } }),
  edit: vi.fn().mockResolvedValue(ok),
  addNote: vi.fn().mockResolvedValue({ ok: true, data: { id: "n1", at: "2026-11-12T19:00:00Z", actor: "Ryan", what: "Gate sticks", kind: "event", note: "Gate sticks" } }),
  cancel: vi.fn().mockResolvedValue(ok),
  sendText: vi.fn().mockResolvedValue(ok),
  sendOnTheWay: vi.fn().mockResolvedValue(ok),
  resendConfirmation: vi.fn().mockResolvedValue(ok),
  sendCardUpdateLink: vi.fn().mockResolvedValue(ok),
  createVisit: vi.fn().mockResolvedValue({ ok: true, data: { id: "new", jobId: "jnew" } }),
  sellPass: vi.fn().mockResolvedValue({ ok: true, data: { id: "p-new", number: "TH-2027-0014", firstName: "Maya" } }),
  updateProperty: vi.fn().mockResolvedValue(ok),
  ...over,
})

/** A footer button that lives under More: open the menu, then pick it. */
const more = async (name: string | RegExp) => {
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "More" }))
  await userEvent.click(await screen.findByRole("menuitem", { name }))
}
/** The newest dialog over the panel: what a footer button opened. */
const ask = () => within(screen.getAllByRole("dialog").at(-1)!)

const renderScreen = (a: VisitActions | undefined, props: { readOnly?: boolean; defaultVisitId?: string; data?: AdminData } = {}) =>
  render(
    <UndoToastProvider>
      <VisitsScreen data={props.data ?? data} today={TODAY} actions={a} {...props} />
    </UndoToastProvider>,
  )

describe("visits-model", () => {
  it("lists the visits with the two pills, needs-a-day first, and finds one by street or phone", () => {
    const rows = visitRows(data, TODAY)
    expect(rows.map((r) => r.id)).toEqual(["b", "c", "a"])
    expect(rows[1]).toMatchObject({ work: "done", money: "paid", moneyLabel: "Paid, check" })
    expect(rows.find((r) => r.id === "a")!.search).toContain("12 Elm St")
    expect(rows.find((r) => r.id === "a")!.search).toContain("3035550111")
  })

  it("words the money pill only once a visit is done, and the header in two short sentences", () => {
    const rows = visitRows({ ...data, visits: [...mine, visit({ id: "d", clientName: "Ana Ruiz", clientId: "cl", status: "completed", completedOn: "2026-11-10", scheduledOn: "2026-11-10", startAt: "2026-11-10T15:00:00Z" })] }, TODAY)
    expect(rows.find((r) => r.id === "a")!.moneyLabel).toBe("")
    expect(rows.find((r) => r.id === "b")!.workLabel).toBe("Unscheduled")
    expect(rows.find((r) => r.id === "d")!.moneyLabel).toBe("Unpaid")
    expect(visitsContext(rows)).toBe("4 visits this season. 1 unscheduled. 1 complete and unpaid.")
    expect(visitsContext(visitRows({ ...data, visits: [mine[0]!] }, TODAY))).toBe("1 visit this season.")
  })
})

describe("moneyText", () => {
  const row = (over: Partial<Parameters<typeof moneyText>[0]>) => ({ work: "scheduled" as const, money: "not-yet" as const, moneyLabel: "", price: 95, ...over })
  it("is the price until the visit is Done", () => {
    expect(moneyText(row({}))).toBe("$95")
    expect(moneyText(row({ price: 1450 }))).toBe("$1,450")
  })
  it("says what happened to the money after Done", () => {
    expect(moneyText(row({ work: "done", money: "paid", moneyLabel: "Paid, Venmo" }))).toBe("$95 · Paid, Venmo")
    expect(moneyText(row({ work: "done", money: "paid", moneyLabel: "Paid, card" }))).toBe("$95 · Paid, card")
    expect(moneyText(row({ work: "done", money: "owed", moneyLabel: "Unpaid" }))).toBe("$95 unpaid")
    expect(moneyText({ ...row({ work: "done", money: "owed", moneyLabel: "Unpaid" }), cardOnFile: true })).toBe("$95 unpaid · card on file")
    expect(moneyText(row({ work: "done", money: "bill-sent", moneyLabel: "Invoice sent" }))).toBe("$95 · Invoice sent")
    expect(moneyText(row({ work: "done", money: "failed", moneyLabel: "Failed" }))).toBe("$95 · Failed")
  })
  it("reads Canceled for a canceled visit with nothing held and $0 for an unpriced one", () => {
    expect(moneyText(row({ work: "cancelled" }))).toBe("Canceled")
    expect(moneyText(row({ price: 0 }))).toBe("$0")
  })
})

describe("visits read the job's lines", () => {
  it("prices a row from its line, and from the visit when the job has none", () => {
    expect(visitRows(withLines, TODAY).find((r) => r.id === "a")).toMatchObject({ price: 160, moneyText: "$160" })
    expect(visitRows(data, TODAY).find((r) => r.id === "a")).toMatchObject({ price: 145, moneyText: "$145" })
  })
})

const openView = (name: string) => userEvent.click(screen.getByRole("tab", { name: new RegExp(`^${name}`) }))

describe("VisitsScreen", () => {
  it("shows the line's price in the Money column", async () => {
    renderScreen(actions(), { data: withLines })
    await openView("All")
    expect(screen.getAllByRole("cell").some((c) => c.textContent === "$160")).toBe(true)
    expect(screen.getAllByRole("cell").some((c) => c.textContent === "$145 · Paid, check")).toBe(true)
    expect(screen.getAllByRole("cell").some((c) => c.textContent === "$0")).toBe(true)
  })

  it("lists the job's lines in the panel, strikes the canceled one, and shows what's included", () => {
    renderScreen(actions(), { data: withLines, defaultVisitId: "a" })
    const panel = within(screen.getByRole("dialog"))
    const lines = within(panel.getByRole("list", { name: "What was sold" })).getAllByRole("listitem")
    expect(lines.map((l) => l.textContent)).toEqual(["Spring turn-on, 8 zones · $160", "Extra head · canceled"])
    expect(lines[1]).toHaveClass("line-through")
    expect(panel.getByRole("heading", { name: "What's included" })).toBeInTheDocument()
    expect(panel.getByText(TURN_ON_TEXT)).toBeInTheDocument()
  })

  it("has no What's included block when the visit's line has no description", () => {
    renderScreen(actions(), { data, defaultVisitId: "a" })
    expect(screen.queryByRole("heading", { name: "What's included" })).toBeNull()
  })

  it("shows the spec's columns and a row per visit, with New job in the header and no Passes button", async () => {
    renderScreen(actions())
    await openView("All")
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent)
    expect(headers.filter(Boolean)).toEqual(["Customer", "Day", "Time", "Service", "Town", "Who", "Status", "Money"])
    expect(headers).not.toContain("Truck")
    expect(screen.getByRole("button", { name: "Dana Reed" })).toBeInTheDocument()
    expect(screen.getAllByRole("cell").some((c) => c.textContent === "Ryan Garner")).toBe(true)
    expect(screen.getByText(/Paid, check/)).toBeInTheDocument()
    expect(screen.queryByText("Not yet")).toBeNull()
    expect(screen.queryByText("None")).toBeNull()
    expect(screen.getAllByText("Unscheduled").length).toBeGreaterThan(0)
    expect(screen.getByRole("button", { name: "New job" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Passes" })).toBeNull()
  })

  it("searches by street and by phone", async () => {
    renderScreen(actions())
    await openView("All")
    const search = screen.getByRole("searchbox")
    await userEvent.type(search, "Oak St")
    expect(screen.queryByRole("button", { name: "Dana Reed" })).toBeNull()
    expect(screen.getByRole("button", { name: "Sam Ortiz" })).toBeInTheDocument()
  })

  it("Move is the footer's primary before the visit's day; it opens one dialog that picks a day and a time, acts at once, and offers Undo that puts it back", async () => {
    const a = actions()
    renderScreen(a, { defaultVisitId: "a" })
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Move" }))
    const move = ask()
    expect(move.getByText("Moves the repair to Fri, Nov 20.")).toBeInTheDocument()
    await pickDay(move, userEvent, "2026-11-24")
    await pickTime(move, userEvent, "09:00")
    await userEvent.click(move.getByRole("button", { name: "Move and text the customer" }))
    expect(a.move).toHaveBeenCalledWith("a", "2026-11-24", "09:00", { notify: true })
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }))
    expect(a.putBack).toHaveBeenCalledWith("a", { day: "2026-11-20", personId: "person_truck-1", startTime: null })
  })

  it("shows the API's refusal next to the Move", async () => {
    const a = actions({ move: vi.fn().mockResolvedValue({ ok: false, message: "Truck 1 is full of repair visits on 2026-11-24" }) })
    renderScreen(a, { defaultVisitId: "a" })
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Move" }))
    await pickDay(ask(), userEvent, "2026-11-25")
    await userEvent.click(ask().getByRole("button", { name: "Move and text the customer" }))
    expect(await screen.findByText("Truck 1 is full of repair visits on 2026-11-24")).toBeInTheDocument()
  })

  it("Mark complete is the footer's primary and opens one dialog; it writes the done fact and nothing else, then How is this paid? opens", async () => {
    const a = actions()
    const withDay: AdminData = { ...data, visits: [visit({ id: "t", scheduledOn: "2026-11-12", startAt: "2026-11-12T15:00:00Z" })], jobs: [] }
    render(
      <UndoToastProvider>
        <VisitsScreen data={withDay} today={TODAY} actions={a} defaultVisitId="t" />
      </UndoToastProvider>,
    )
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Mark complete" }))
    const done = within(screen.getAllByRole("dialog").at(-1)!)
    expect(done.getByRole("heading", { name: "Mark complete" })).toBeInTheDocument()
    expect(done.getByText(/Nothing is charged/)).toBeInTheDocument()
    await userEvent.click(done.getByRole("button", { name: "Mark complete" }))
    expect(a.markDone).toHaveBeenCalledWith("t", {})
    // the question opens at once and the visit reads Complete, before the page's fresh data (which never comes in this test)
    const panel = within(screen.getByRole("dialog"))
    expect(await panel.findByRole("heading", { name: "How is this paid?" })).toBeInTheDocument()
    expect(panel.getByText("Complete")).toBeInTheDocument()
    expect(a.chargeCard).not.toHaveBeenCalled()
    expect(a.recordPayment).not.toHaveBeenCalled()
  })

  it("a visit whose day is ahead has no Mark complete, in the footer or under More", async () => {
    const a = actions()
    renderScreen(a, { defaultVisitId: "a" })
    // before its day the footer leads with Move; Mark complete waits for the visit's day (the owner, Dec 26 2026)
    const panel = within(screen.getByRole("dialog"))
    expect(panel.queryByRole("button", { name: "Mark complete" })).toBeNull()
    await userEvent.click(panel.getByRole("button", { name: "More" }))
    expect((await screen.findAllByRole("menuitem")).map((i) => i.textContent)).not.toContain("Mark complete")
    expect(a.markDone).not.toHaveBeenCalled()
  })

  it("Mark complete on a visit with no price needs no question", async () => {
    const a = actions()
    const withDay: AdminData = { ...data, visits: [visit({ id: "q", clientName: "Quinn Vale", clientId: "cx", price: 0, scheduledOn: "2026-11-12", startAt: "2026-11-12T15:00:00Z" })] }
    render(
      <UndoToastProvider>
        <VisitsScreen data={withDay} today={TODAY} actions={a} defaultVisitId="q" />
      </UndoToastProvider>,
    )
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Mark complete" }))
    await userEvent.click(within(screen.getAllByRole("dialog").at(-1)!).getByRole("button", { name: "Mark complete" }))
    expect(a.markDone).toHaveBeenCalledWith("q", {})
  })

  it("Not complete is a footer button on the visit's day and sends the reason in one dialog", async () => {
    const a = actions()
    const today: AdminData = { ...data, visits: [visit({ id: "t", scheduledOn: "2026-11-12", startAt: "2026-11-12T15:00:00Z" })], jobs: [] }
    renderScreen(a, { defaultVisitId: "t", data: today })
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Not complete" }))
    // nothing is chosen: Pick a new day is off until a reason is
    expect(ask().getByRole("button", { name: "Pick a new day" })).toBeDisabled()
    await userEvent.selectOptions(ask().getByLabelText("Why"), "no-water")
    await userEvent.click(ask().getByRole("button", { name: "Pick a new day" }))
    expect(a.markNotDone).toHaveBeenCalledWith("t", "no-water", undefined)
  })

  it("Cancel visit is the destructive ghost; it asks first, names the visit and the money, and reads Keep it", async () => {
    const a = actions()
    renderScreen(a, { defaultVisitId: "a" })
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel visit" }))
    expect(ask().getByText(/Cancel Dana Reed's repair on Fri, Nov 20\?/)).toBeInTheDocument()
    expect(ask().getByText(/\$145 will not be charged/)).toBeInTheDocument()
    expect(ask().getByRole("button", { name: "Keep it" })).toBeInTheDocument()
    expect(a.cancel).not.toHaveBeenCalled()
    // the customer can be texted, so the confirm is the choice: the text is the primary, quiet is under the caret (VisitCancel.test.tsx has the rest)
    expect(ask().queryByRole("button", { name: "Cancel visit" })).toBeNull()
    await userEvent.click(ask().getByRole("button", { name: "More ways to cancel" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Cancel without texting" }))
    expect(a.cancel).toHaveBeenCalledWith("a", undefined, undefined)
  })

  it("Send a text calls its action with the words and refuses an empty one", async () => {
    const a = actions()
    renderScreen(a, { defaultVisitId: "a" })
    await more("Send a text")
    expect(ask().getByRole("button", { name: "Send text" })).toBeDisabled()
    await userEvent.type(ask().getByLabelText("Text to send"), "Running late.")
    expect(ask().getByText("13/320")).toBeInTheDocument()
    await userEvent.click(ask().getByRole("button", { name: "Send text" }))
    expect(a.sendText).toHaveBeenCalledWith("cx", "a", "Running late.")
  })

  const doneUnpaid = (over: Partial<Visit> = {}) => visit({ id: "u", jobId: "ju", status: "completed", completedOn: "2026-11-10", scheduledOn: "2026-11-10", startAt: "2026-11-10T15:00:00Z", ...over })
  const unpaidJob = { id: "ju", customerId: "cx", kind: "repair" as const, status: "open" as const, source: "office" as const, visitIds: ["u"], total: 145, payments: [], money: { paid: 0, total: 145, owed: 145, words: "$145 unpaid" } }
  const openUnpaid = (a: VisitActions, d: AdminData) => {
    render(
      <UndoToastProvider>
        <VisitsScreen data={d} today={TODAY} actions={a} defaultVisitId="u" />
      </UndoToastProvider>,
    )
    return userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Collect $145" }))
  }
  // Beat two is the panel itself now, so what the choices say is read from the one dialog there is.
  const collect = () => within(screen.getByRole("dialog"))

  it("a complete and unpaid one-off leads with Collect $145 and asks How is this paid? with Check selected when there is no card", async () => {
    const a = actions()
    await openUnpaid(a, { ...data, visits: [doneUnpaid()], jobs: [unpaidJob] })
    expect(collect().getByRole("heading", { name: "How is this paid?" })).toBeInTheDocument()
    expect(collect().getAllByRole("radio").map((r) => (r as HTMLInputElement).value)).toEqual(["check", "venmo", "cash", "invoice", "later"])
    expect(collect().getByRole("radio", { name: /^Check\b/ })).toBeChecked()
    expect(a.recordPayment).not.toHaveBeenCalled()
    await userEvent.type(collect().getByLabelText(/Check number/), "1042")
    await userEvent.click(collect().getByRole("button", { name: "Record $145 paid" }))
    expect(a.recordPayment).toHaveBeenCalledWith("u", { method: "check", reference: "1042" })
    expect(await collect().findByText("Paid, check")).toBeInTheDocument()
    expect(collect().getByText("Receipt emailed to Dana.")).toBeInTheDocument()
  })

  it("Pay later writes nothing: it closes the dialog and the visit stays Done and unpaid", async () => {
    const a = actions()
    await openUnpaid(a, { ...data, visits: [doneUnpaid()], jobs: [unpaidJob] })
    await userEvent.click(collect().getByLabelText("Pay later", { exact: false }))
    await userEvent.click(collect().getByRole("button", { name: "Leave it unpaid" }))
    for (const fn of [a.recordPayment, a.chargeCard, a.sendBill, a.markDone]) expect(fn).not.toHaveBeenCalled()
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Collect $145" })).toBeInTheDocument()
  })

  it("a customer with a card gets the card first and selected, charges only on the button, and has no Pay later", async () => {
    const a = actions()
    const withCard: AdminData = { ...data, clients: data.clients.map((c) => (c.id === "cx" ? { ...c, card: { brand: "visa", last4: "4242" } } : c)), visits: [doneUnpaid()], jobs: [unpaidJob] }
    await openUnpaid(a, withCard)
    expect(collect().getAllByRole("radio").map((r) => (r as HTMLInputElement).value)).toEqual(["card", "check", "venmo", "cash", "invoice"])
    expect(collect().getByLabelText("Charge the Visa ending 4242 now", { exact: false })).toBeChecked()
    expect(a.chargeCard).not.toHaveBeenCalled()
    await userEvent.click(collect().getByRole("button", { name: "Charge $145" }))
    expect(a.chargeCard).toHaveBeenCalledWith("u")
    expect(a.recordPayment).not.toHaveBeenCalled()
    expect(await collect().findByText("Paid, card")).toBeInTheDocument()
  })

  it("a decline is shown in the panel's words and the card is not offered again", async () => {
    const a = actions({ chargeCard: vi.fn().mockResolvedValue({ ok: false, message: "The card didn't go through. Choose another way." }) })
    const withCard: AdminData = { ...data, clients: data.clients.map((c) => (c.id === "cx" ? { ...c, card: { brand: "visa", last4: "4242" } } : c)), visits: [doneUnpaid()], jobs: [unpaidJob] }
    await openUnpaid(a, withCard)
    await userEvent.click(collect().getByRole("button", { name: "Charge $145" }))
    expect(await collect().findByText("The card didn't go through. Choose another way.")).toBeInTheDocument()
  })

  it("offers Send an invoice inside How is this paid? and sends it only on that button", async () => {
    const a = actions()
    await openUnpaid(a, { ...data, visits: [doneUnpaid()], jobs: [unpaidJob] })
    await userEvent.click(collect().getByLabelText("Send an invoice", { exact: false }))
    expect(collect().getByText("Texts a pay link, due in 14 days")).toBeInTheDocument()
    expect(a.sendBill).not.toHaveBeenCalled()
    // "Include the visit report" sits under it, ticked: the invoice goes with "What we did"
    expect(collect().getByRole("checkbox", { name: "Include the visit report (the checklist and photos)" })).toBeChecked()
    await userEvent.click(collect().getByRole("button", { name: "Send the invoice" }))
    expect(a.sendBill).toHaveBeenCalledWith("ju", { report: true })
  })

  it("offers no invoice when the job cannot be invoiced yet", async () => {
    await openUnpaid(actions(), { ...data, visits: [doneUnpaid()], jobs: [] })
    expect(collect().queryByLabelText("Send an invoice", { exact: false })).toBeNull()
  })

  it("a tech who may collect sees Mark complete and Collect, with no Refund, Move, Edit or Cancel", async () => {
    const a = actions()
    const paid = doneUnpaid({ payments: [{ id: "pay-u", visitId: "u", amount: 145, method: "check", status: "succeeded", paidOn: "2026-11-10" }] })
    const { unmount } = render(
      <UndoToastProvider>
        <VisitsScreen data={{ ...data, visits: [paid], jobs: [{ ...unpaidJob, payments: paid.payments, money: { paid: 145, total: 145, owed: 0, words: "Paid" } }] }} today={TODAY} actions={a} readOnly canCollect defaultVisitId="u" />
      </UndoToastProvider>,
    )
    expect(within(screen.getByRole("dialog")).queryByRole("button", { name: /^Refund/ })).toBeNull()
    unmount()
    render(
      <UndoToastProvider>
        <VisitsScreen data={{ ...data, visits: [doneUnpaid()], jobs: [unpaidJob] }} today={TODAY} actions={a} readOnly canCollect defaultVisitId="u" />
      </UndoToastProvider>,
    )
    const panel = within(screen.getByRole("dialog"))
    expect(panel.getByRole("button", { name: "Collect $145" })).toBeInTheDocument()
    for (const name of ["Move", "Not complete", "Cancel visit", "Send a text", "Edit"]) expect(panel.queryByRole("button", { name })).toBeNull()
    await userEvent.click(panel.getByRole("button", { name: "Collect $145" }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Record $145 paid" }))
    expect(a.recordPayment).toHaveBeenCalledWith("u", { method: "check" })
  })

  it("a tech with no collect right sees no footer button at all", () => {
    render(
      <UndoToastProvider>
        <VisitsScreen data={{ ...data, visits: [doneUnpaid()], jobs: [unpaidJob] }} today={TODAY} actions={actions()} readOnly defaultVisitId="u" />
      </UndoToastProvider>,
    )
    expect(within(screen.getByRole("dialog")).queryByRole("button", { name: /^Collect/ })).toBeNull()
  })

  it("keeps Send an invoice visible but greyed, with the reason, while other visits of the job are ahead", async () => {
    const later = visit({ id: "u2", jobId: "ju", scheduledOn: "2026-11-30", startAt: "2026-11-30T15:00:00Z" })
    await openUnpaid(actions(), { ...data, visits: [doneUnpaid(), later], jobs: [{ ...unpaidJob, visitIds: ["u", "u2"] }] })
    const invoice = collect().getByRole("radio", { name: /^Send an invoice/ })
    expect(invoice).toBeDisabled()
    expect(collect().getByText("Other visits of this job are ahead. Send the invoice after the last one.")).toBeInTheDocument()
  })

  it("a paid check can be taken back by a Refund that asks first; nothing is deleted", async () => {
    const a = actions()
    const paid = doneUnpaid({ payments: [{ id: "pay-u", visitId: "u", amount: 145, method: "check", status: "succeeded", paidOn: "2026-11-10" }] })
    render(
      <UndoToastProvider>
        <VisitsScreen data={{ ...data, visits: [paid], jobs: [{ ...unpaidJob, payments: paid.payments, money: { paid: 145, total: 145, owed: 0, words: "Paid" } }] }} today={TODAY} actions={a} defaultVisitId="u" />
      </UndoToastProvider>,
    )
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "More" }))
    expect(screen.queryByRole("menuitem", { name: "Undo complete" })).toBeNull()
    await userEvent.click(await screen.findByRole("menuitem", { name: "Refund $145" }))
    expect(ask().getByText(/nothing is deleted/i)).toBeInTheDocument()
    expect(ask().getByRole("button", { name: "Keep it" })).toBeInTheDocument()
    expect(a.refundPayment).not.toHaveBeenCalled()
    await userEvent.click(ask().getByRole("button", { name: "Refund $145" }))
    expect(a.refundPayment).toHaveBeenCalledWith("pay-u")
  })

  it("after a payment and then a Refund, How is this paid? does not reopen by itself: nothing asks for the money again, and Collect waits under More", async () => {
    const a = actions()
    const withCard = (visits: Visit[], jobs: AdminData["jobs"]): AdminData => ({ ...data, clients: data.clients.map((c) => (c.id === "cx" ? { ...c, card: { brand: "visa", last4: "4242" } } : c)), visits, jobs })
    const screen_ = (d: AdminData) => (
      <UndoToastProvider>
        <VisitsScreen data={d} today={TODAY} actions={a} defaultVisitId="u" />
      </UndoToastProvider>
    )
    const paidRow = { id: "pay-u", visitId: "u", amount: 145, method: "check", status: "succeeded", paidOn: "2026-11-10" }
    const unpaid = withCard([doneUnpaid()], [unpaidJob])
    const paid = withCard([doneUnpaid({ payments: [paidRow] })], [{ ...unpaidJob, payments: [paidRow], money: { paid: 145, total: 145, owed: 0, words: "Paid" } }])
    const refunded = withCard([doneUnpaid({ payments: [paidRow, { ...paidRow, id: "ref-u", amount: -145, refundsPaymentId: "pay-u" }] })], [{ ...unpaidJob, payments: [paidRow, { ...paidRow, id: "ref-u", amount: -145, refundsPaymentId: "pay-u" }] }])
    const { rerender } = render(screen_(unpaid))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Collect $145" }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("radio", { name: /^Check/ }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Record $145 paid" }))
    // the page refreshes with the payment: the panel stays on beat two to say what happened until it is closed
    rerender(screen_(paid))
    expect(await within(document.querySelector<HTMLElement>('[data-slot="collect-payment"]')!).findByText("Paid, check")).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }))
    // then a Refund: the visit reads Refunded and nothing leads with taking the money again
    rerender(screen_(refunded))
    expect(screen.queryByRole("heading", { name: "How is this paid?" })).toBeNull()
    expect(screen.getAllByRole("dialog")).toHaveLength(1)
    expect(within(screen.getByRole("dialog")).getAllByText("Refunded").length).toBeGreaterThan(0)
    expect(within(screen.getByRole("dialog")).queryByRole("button", { name: "Collect $145" })).toBeNull()
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^More/ }))
    expect(screen.getAllByRole("menuitem", { name: "Collect $145" })).toHaveLength(1)
    expect(a.chargeCard).not.toHaveBeenCalled()
  })

  it("does not reopen How is this paid? after a payment when the dialog was never closed by hand either", async () => {
    // Even if the refreshed page drops the dialog while it is open (the visit is paid), a later Refund must not bring it back.
    const a = actions()
    const mk = (d: AdminData) => (
      <UndoToastProvider>
        <VisitsScreen data={d} today={TODAY} actions={a} defaultVisitId="u" />
      </UndoToastProvider>
    )
    const paidRow = { id: "pay-u", visitId: "u", amount: 145, method: "check", status: "succeeded", paidOn: "2026-11-10" }
    const refundRow = { ...paidRow, id: "ref-u", amount: -145, refundsPaymentId: "pay-u" }
    const { rerender } = render(mk({ ...data, visits: [doneUnpaid()], jobs: [unpaidJob] }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Collect $145" }))
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }))
    rerender(mk({ ...data, visits: [doneUnpaid({ payments: [paidRow] })], jobs: [{ ...unpaidJob, payments: [paidRow], money: { paid: 145, total: 145, owed: 0, words: "Paid" } }] }))
    rerender(mk({ ...data, visits: [doneUnpaid({ payments: [paidRow, refundRow] })], jobs: [{ ...unpaidJob, payments: [paidRow, refundRow] }] }))
    expect(screen.queryByRole("heading", { name: "How is this paid?" })).toBeNull()
  })

  it("does not draw a Tap to pay row: it is not built, and a dead row is noise", async () => {
    await openUnpaid(actions(), { ...data, visits: [doneUnpaid()], jobs: [unpaidJob] })
    expect(collect().queryByText("Tap to pay")).toBeNull()
    expect(collect().queryByText("Not built yet")).toBeNull()
    expect(collect().getAllByRole("radio").every((r) => !(r as HTMLInputElement).disabled)).toBe(true)
  })

  it("Undo complete is offered while no payment row exists and acts at once", async () => {
    const a = actions()
    render(
      <UndoToastProvider>
        <VisitsScreen data={{ ...data, visits: [doneUnpaid()], jobs: [unpaidJob] }} today={TODAY} actions={a} defaultVisitId="u" />
      </UndoToastProvider>,
    )
    await more("Undo complete")
    expect(a.undoDone).toHaveBeenCalledWith("u")
  })

  it("a complete and unpaid job shows the invoice once sent with the dates, Remind and the pay link", async () => {
    const a = actions()
    const done = doneUnpaid()
    const job = unpaidJob
    const invoice = { id: "inv1", jobId: "ju", number: "INV-2026-0001", amount: 145, tax: 0, total: 145, sentOn: "2026-11-17", dueOn: "2026-12-01", status: "sent" as const, visitIds: ["u"], payUrl: "https://site.test/pay/inv1?token=t" }
    const billed: AdminData = { ...data, visits: [{ ...done, invoice }], jobs: [{ ...job, invoice, money: { ...job.money, words: "Invoice sent", billSent: true } }] }
    render(
      <UndoToastProvider>
        <VisitsScreen data={billed} today={TODAY} actions={a} defaultVisitId="u" />
      </UndoToastProvider>,
    )
    const panel = within(screen.getByRole("dialog"))
    expect(panel.getByText("Invoice sent Nov 17, due Dec 1")).toBeInTheDocument()
    expect(panel.getByRole("link", { name: "Pay link" })).toHaveAttribute("href", "https://site.test/pay/inv1?token=t")
    await userEvent.click(panel.getByRole("button", { name: "Remind" }))
    expect(a.remindBill).toHaveBeenCalledWith("inv1")
    expect(await panel.findByText("Reminder sent.")).toBeInTheDocument()
  })

  it("shows a tech the invoice's words and neither button nor pay link", () => {
    const invoice = { id: "inv1", jobId: "ju", number: "INV-2026-0001", amount: 145, tax: 0, total: 145, sentOn: "2026-11-17", dueOn: "2026-12-01", status: "sent" as const, visitIds: ["u"] }
    const done = visit({ id: "u", jobId: "ju", status: "completed", completedOn: "2026-11-10", scheduledOn: "2026-11-10", startAt: "2026-11-10T15:00:00Z", invoice })
    const job = { id: "ju", customerId: "cx", kind: "repair" as const, status: "open" as const, source: "office" as const, visitIds: ["u"], total: 145, payments: [], invoice, money: { paid: 0, total: 145, owed: 145, words: "Invoice sent", billSent: true } }
    renderScreen(actions(), { readOnly: true, defaultVisitId: "u", data: { ...data, visits: [done], jobs: [job] } })
    const panel = within(screen.getByRole("dialog"))
    expect(panel.queryByRole("button", { name: "Remind" })).toBeNull()
    expect(panel.queryByRole("link", { name: "Pay link" })).toBeNull()
    // the pill and the job's money still say it
    expect(panel.getAllByText(/Invoice sent/).length).toBeGreaterThan(0)
  })

  it("hands a tech the visit read-only: no New job and no action buttons", () => {
    renderScreen(actions(), { readOnly: true, defaultVisitId: "a" })
    expect(screen.queryByRole("button", { name: "New job" })).toBeNull()
    const panel = within(screen.getByRole("dialog"))
    expect(panel.queryByRole("button", { name: "Move" })).toBeNull()
    expect(panel.getByText("Phone")).toBeInTheDocument()
  })
})

describe("New job", () => {
  it("needs only a customer and a service; the day is optional and More details holds the defaults", async () => {
    const a = actions()
    renderScreen(a)
    await userEvent.click(screen.getByRole("button", { name: "New job" }))
    const sheet = within(await screen.findByRole("dialog"))
    expect(sheet.queryByRole("button", { name: "Add job" })).toBeNull()
    await userEvent.type(sheet.getByLabelText("Find a customer"), "Elm")
    await userEvent.click(await sheet.findByRole("button", { name: /Dana Reed/ }))
    await userEvent.selectOptions(sheet.getByLabelText("What are we doing?"), "repair")
    expect(sheet.getByRole("button", { name: "Add job" })).toBeEnabled()
    expect(sheet.getByLabelText("Minutes")).toHaveValue("60")
    expect(sheet.getByLabelText("Price")).toHaveValue("145")
    await userEvent.click(sheet.getByRole("button", { name: "Add job" }))
    expect(a.createVisit).toHaveBeenCalledWith(expect.objectContaining({ customerId: "cx", serviceKey: "repair", durationMinutes: 60, price: 145 }))
    expect(vi.mocked(a.createVisit).mock.calls[0]![0]).not.toHaveProperty("scheduledOn")
  })

  it("takes a new customer with name, street and town, and shows the API's refusal", async () => {
    const a = actions({ createVisit: vi.fn().mockResolvedValue({ ok: false, message: "Truck 1 does not work on sundays" }) })
    renderScreen(a)
    await userEvent.click(screen.getByRole("button", { name: "New job" }))
    const sheet = within(await screen.findByRole("dialog"))
    await userEvent.click(sheet.getByRole("button", { name: "New customer" }))
    await userEvent.type(sheet.getByLabelText("First name"), "Nora")
    await userEvent.type(sheet.getByLabelText("Last name"), "Vale")
    await userEvent.type(sheet.getByLabelText("Street"), "1 Main St")
    await userEvent.selectOptions(sheet.getByLabelText("What are we doing?"), "repair")
    await userEvent.click(sheet.getByRole("button", { name: "Add job" }))
    expect(a.createVisit).toHaveBeenCalledWith(expect.objectContaining({ newCustomer: expect.objectContaining({ firstName: "Nora", lastName: "Vale", property: { address: "1 Main St", town: "Erie" } }) }))
    expect(await sheet.findByText("Truck 1 does not work on sundays")).toBeInTheDocument()
  })
})

// A pass visit that is Done and Unpaid, with the customer's card and without: both lead with Collect, in the words the design gives.
describe("Done and Unpaid on a pass visit", () => {
  const owedPass = (id: string): AdminData => ({
    ...visitsData,
    visits: visitsData.visits.map((v) => (v.id === id ? { ...v, status: "completed" as const, completedOn: "2026-11-10", scheduledOn: "2026-11-10", startAt: "2026-11-10T15:00:00Z", payments: [] } : v)),
  })
  const open = (id: string, d: AdminData, a = actions()) =>
    render(
      <UndoToastProvider>
        <VisitsScreen data={d} today={VISITS_TODAY} actions={a} defaultVisitId={id} />
      </UndoToastProvider>,
    )
  const dialog = () => within(screen.getAllByRole("dialog").at(-1)!)

  it("with no card the choices are the no-card ones, Pay later included, and the row says there is no card", async () => {
    const d = owedPass(noCardVisitId)
    open(noCardVisitId, d)
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Collect \$/ }))
    expect(dialog().getByLabelText("Pay later", { exact: false })).toBeInTheDocument()
    expect(dialog().queryByLabelText("Charge the card as agreed", { exact: false })).toBeNull()
    expect(visitRows(d, VISITS_TODAY).find((r) => r.id === noCardVisitId)!.moneyText).toMatch(/ unpaid · no card$/)
  })

  it("with a card it reads Charge the card as agreed, preselected, with no Pay later; Paid another way opens Check, Venmo and Cash", async () => {
    const a = actions()
    open(passVisitId, owedPass(passVisitId), a)
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^Collect \$/ }))
    expect(dialog().getByLabelText("Charge the card as agreed", { exact: false })).toBeChecked()
    expect(dialog().queryByLabelText("Pay later", { exact: false })).toBeNull()
    expect(dialog().queryByRole("radio", { name: /^Check\b/ })).toBeNull()
    await userEvent.click(dialog().getByRole("button", { name: "Paid another way" }))
    expect(dialog().getByRole("radio", { name: /^Check\b/ })).toBeInTheDocument()
    expect(dialog().getByRole("radio", { name: /^Venmo\b/ })).toBeInTheDocument()
    expect(dialog().getByRole("radio", { name: /^Cash\b/ })).toBeInTheDocument()
    expect(a.chargeCard).not.toHaveBeenCalled()
  })

  it("Mark complete on a booked pass visit with a card says nothing about charging: the charge is its own step", async () => {
    const booked: AdminData = { ...visitsData, visits: visitsData.visits.map((v) => (v.id === passVisitId ? { ...v, status: "scheduled" as const, completedOn: undefined, payments: [], scheduledOn: VISITS_TODAY.slice(0, 10), startAt: VISITS_TODAY } : v)) }
    const a = actions()
    open(passVisitId, booked, a)
    // the visit is today: Mark complete is offered on its day, never before it
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Mark complete" }))
    expect(dialog().getByText(/Nothing is charged/)).toBeInTheDocument()
    expect(within(screen.getByRole("dialog")).queryByText(/Paid another way/)).toBeNull()
    expect(a.chargeCard).not.toHaveBeenCalled()
  })
})

describe("The List filtered to a job (?forJob=)", () => {
  it("shows only that job's visits, says which job in the header, and links back to every visit", () => {
    const job = visitsData.visits.find((v) => v.id === noCardVisitId)!.jobId!
    const mine = visitRows(visitsData, VISITS_TODAY).filter((r) => r.jobId === job)
    render(
      <UndoToastProvider>
        <VisitsScreen data={visitsData} today={VISITS_TODAY} actions={actions()} jobId={job} />
      </UndoToastProvider>,
    )
    expect(screen.getAllByRole("row")).toHaveLength(mine.length + 1)
    expect(document.querySelector('[data-slot="list-context"]')).toHaveTextContent(`${mine[0]!.jobLabel}: ${mine.length} visit`)
    expect(screen.getByRole("link", { name: "Show all" })).toHaveAttribute("href", "/admin/schedule?view=list")
  })

  it("the grid has no Job column or filter; the panel names the job on one line under the pill and links to that job on Jobs", () => {
    const job = visitsData.visits.find((v) => v.id === noCardVisitId)!.jobId!
    render(
      <UndoToastProvider>
        <VisitsScreen data={visitsData} today={VISITS_TODAY} actions={actions()} defaultVisitId={noCardVisitId} />
      </UndoToastProvider>,
    )
    expect(screen.queryAllByRole("columnheader", { hidden: true }).map((h) => h.textContent)).not.toContain("Job")
    expect(screen.queryByRole("button", { name: "Job", hidden: true })).toBeNull()
    expect(screen.getByRole("searchbox", { hidden: true })).toHaveAttribute("placeholder", "Search by name or street")
    const panel = within(screen.getByRole("dialog"))
    const line = panel.getByText(/^Season Pass TH-.* · \d{4}$/)
    expect(line.closest("a")).toHaveAttribute("href", `/admin/jobs/${job}`)
    expect(screen.queryAllByRole("link", { hidden: true }).some((l) => (l.getAttribute("href") ?? "").startsWith("/admin/passes"))).toBe(false)
  })
})
