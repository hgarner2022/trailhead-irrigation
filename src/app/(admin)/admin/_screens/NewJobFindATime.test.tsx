import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { withFixtureContact } from "@/lib/admin/fixtures/contact"
import { pickDay } from "@/components/blocks/day-calendar-kit"
import type { AdminData } from "@/lib/admin/types"
import type { FoundTimes } from "@/lib/admin/find-times"
import { NewJob } from "./NewJob"
import type { VisitActions } from "./visit-actions-types"

// Find a time inside the live New job sheet: the rows come from `actions.times` (the server's `schedule.findTime`), the recommended one is preselected, a pick fills the day, the time and the person,
// a hand-picked day lists that day's open starts and what it breaks, and with no day the job is still made Unscheduled.

const data = withFixtureContact(snapshot as AdminData)
const TODAY = "2026-11-12T19:56:30Z"
const row = (id: string, day: string, start: string, end: string, personId: string, personName: string, over: object = {}) => ({ id, day, start, end, personId, personName, addedMinutes: 0, score: 5, ...over })

const FOUND: FoundTimes = {
  estimated: true,
  openings: [
    row("a", "2026-11-17", "09:00", "10:00", "p-ryan", "Ryan Garner", { score: 9, addedMinutes: 14 }),
    row("b", "2026-11-18", "13:00", "14:00", "p-two", "Tech Two", { score: 2, addedMinutes: 0, nextTo: "Next to another Erie visit." }),
  ],
  forced: [row("f", "2026-11-19", "09:00", "10:00", "p-ryan", "Ryan Garner", { conflict: "Ryan has Briggs St at 9:00 am." })],
}
const DAY: FoundTimes = { estimated: true, openings: [row("d1", "2026-11-20", "10:30", "11:30", "p-ryan", "Ryan Garner", { addedMinutes: 6 })], forced: [] }

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})

function open(over: Partial<NonNullable<VisitActions["times"]>> = {}) {
  const times = {
    find: vi.fn(async () => ({ ok: true as const, data: FOUND })),
    day: vi.fn(async () => ({ ok: true as const, data: DAY })),
    check: vi.fn(async () => ({ ok: true as const, data: { problems: ["Ryan works until 5:00 pm."] } })),
    ...over,
  }
  const actions = { createVisit: vi.fn(async () => ({ ok: true as const, data: { id: "v1", jobId: "j1" } })), sellPass: vi.fn(), times }
  render(<NewJob data={data} today={TODAY} open onOpenChange={() => undefined} customerId="c100" actions={actions as unknown as VisitActions} />)
  return actions
}
const choose = (value: string) => userEvent.selectOptions(screen.getByLabelText("What are we doing?"), value)
const sent = (a: { createVisit: { mock: { calls: unknown[][] } } }) => a.createVisit.mock.calls[0]![0]

describe("Find a time in New job", () => {
  it("asks the server for the customer's town and the chosen service, then lists the rows with the minutes each adds and marks exactly one Recommended", async () => {
    const actions = open()
    await choose("repair")
    expect(await screen.findByText("+14 min driving")).toBeInTheDocument()
    expect(actions.times.find).toHaveBeenCalledWith(expect.objectContaining({ town: "Erie", serviceKey: expect.stringMatching(/repair/) }))
    expect(screen.getByText("Next to another Erie visit.")).toBeInTheDocument()
    expect(screen.getByText("Drive times are estimates.")).toBeInTheDocument()
    expect(screen.getAllByText("Recommended").filter((el) => el.closest("[data-slot=opening]"))).toHaveLength(1)
    expect(document.querySelector("[data-slot=opening][data-recommended]")).toHaveTextContent("Tech Two")
  })

  it("preselects the recommended row, and a pick fills the day, the time and the person that Add job sends", async () => {
    const actions = open()
    await choose("repair")
    await screen.findByText("+14 min driving")
    await waitFor(() => expect(screen.getByRole("button", { name: /^Day, Wednesday/ })).toBeInTheDocument())
    await userEvent.click(screen.getAllByRole("radio").find((r) => r.textContent?.includes("Ryan Garner"))!)
    await userEvent.click(screen.getByRole("button", { name: "Add job" }))
    await waitFor(() => expect(actions.createVisit).toHaveBeenCalledTimes(1))
    expect(sent(actions)).toMatchObject({ scheduledOn: "2026-11-17", startTime: "09:00", personId: "p-ryan" })
  })

  it("a time that breaks a rule is behind Show all times, says what it breaks, and Add job waits for Book it anyway", async () => {
    const actions = open()
    await choose("repair")
    await userEvent.click(await screen.findByRole("button", { name: /Show all times/ }))
    await userEvent.click(screen.getAllByRole("radio").find((r) => r.textContent?.includes("Ryan has Briggs St at 9:00 am."))!)
    expect(screen.getByRole("button", { name: "Add job" })).toBeDisabled()
    await userEvent.click(screen.getByText("Book it anyway"))
    expect(screen.getByRole("button", { name: "Add job" })).toBeEnabled()
    await userEvent.click(screen.getByRole("button", { name: "Add job" }))
    await waitFor(() => expect(actions.createVisit).toHaveBeenCalledTimes(1))
    // the server refuses such a place until it is told the office saw the problem
    expect(sent(actions)).toMatchObject({ scheduledOn: "2026-11-19", startTime: "09:00", confirm: true })
  })

  it("a day picked by hand that breaks a rule is asked about in the server's words, and the next Add job books it; another day asks again", async () => {
    const actions = open()
    const refused = { ok: false as const, message: "Ryan does not work that day.", conflicts: ["Ryan does not work that day."] }
    actions.createVisit.mockResolvedValueOnce(refused as never).mockResolvedValueOnce(refused as never)
    await choose("repair")
    await screen.findByText("+14 min driving")
    await userEvent.click(screen.getByRole("button", { name: /^Day,/ }))
    await pickDay(screen, userEvent, "2026-11-21")
    await userEvent.click(screen.getByRole("button", { name: "Add job" }))
    expect(await screen.findByText("Ryan does not work that day. Book it anyway?")).toBeInTheDocument()
    expect(actions.createVisit.mock.calls[0]![0 as never]).not.toHaveProperty("confirm")
    // another day: the question is gone and that day is asked about on its own
    await userEvent.click(screen.getByRole("button", { name: /^Day,/ }))
    await pickDay(screen, userEvent, "2026-11-28")
    expect(screen.queryByText(/Book it anyway\?/)).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Add job" }))
    expect(await screen.findByText("Ryan does not work that day. Book it anyway?")).toBeInTheDocument()
    expect(actions.createVisit.mock.calls[1]![0 as never]).not.toHaveProperty("confirm")
    await userEvent.click(screen.getByRole("button", { name: "Add job" }))
    await waitFor(() => expect(actions.createVisit).toHaveBeenCalledTimes(3))
    expect(actions.createVisit.mock.calls[2]![0 as never]).toMatchObject({ scheduledOn: "2026-11-28", confirm: true })
  })

  it("a day picked by hand lists that day's open starts from the server and what the day breaks, and a start picked there is sent", async () => {
    const actions = open()
    await choose("repair")
    await screen.findByText("+14 min driving")
    await userEvent.click(screen.getByRole("button", { name: /^Day,/ }))
    await pickDay(screen, userEvent, "2026-11-20")
    expect(await screen.findByText("Ryan works until 5:00 pm.")).toBeInTheDocument()
    expect(actions.times.day).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-11-20", town: "Erie" }))
    await userEvent.click(await screen.findByRole("radio", { name: /10:30/ }))
    await userEvent.click(screen.getByRole("button", { name: "Add job" }))
    await waitFor(() => expect(actions.createVisit).toHaveBeenCalledTimes(1))
    expect(sent(actions)).toMatchObject({ scheduledOn: "2026-11-20", startTime: "10:30", personId: "p-ryan" })
  })

  it("still makes an Unscheduled job when the day is cleared: no day, no time", async () => {
    const actions = open()
    await choose("repair")
    await screen.findByText("+14 min driving")
    await userEvent.click(screen.getByRole("button", { name: /^Day,/ }))
    await userEvent.click(await screen.findByRole("button", { name: "Clear the day" }))
    await userEvent.click(screen.getByRole("button", { name: "Add job" }))
    await waitFor(() => expect(actions.createVisit).toHaveBeenCalledTimes(1))
    expect(sent(actions)).not.toHaveProperty("scheduledOn")
    expect(sent(actions)).not.toHaveProperty("startTime")
  })

  it("says the API's own words when the search is refused, and Add job still works with no day", async () => {
    const actions = open({ find: vi.fn(async () => ({ ok: false as const, message: "Service not found" })) })
    await choose("repair")
    expect(await screen.findByText("Service not found")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Add job" }))
    await waitFor(() => expect(actions.createVisit).toHaveBeenCalledTimes(1))
  })

  it("shows the no-time-open words when nothing is open", async () => {
    open({ find: vi.fn(async () => ({ ok: true as const, data: { estimated: true, openings: [], forced: [] } })) })
    await choose("repair")
    expect(await screen.findByText("No time open.")).toBeInTheDocument()
  })

  describe("with Jev (docs/JEV.md)", () => {
    const pick = { id: "a", day: "2026-11-17", start: "09:00", end: "10:00", personId: "p-ryan", personName: "Ryan Garner", added: 14 }
    const on = { find: vi.fn(async () => ({ ok: true as const, data: { ...FOUND, jev: true as const } })) }
    const starred = () => document.querySelector("[data-slot=opening][data-recommended]")

    it("moves only the Recommended mark: the picked row and what Add job sends stay as they were", async () => {
      const jev = vi.fn(async () => pick)
      const actions = open({ ...on, jev })
      await choose("repair")
      await waitFor(() => expect(starred()).toHaveTextContent("Ryan Garner"))
      expect(document.querySelectorAll("[data-slot=opening][data-recommended]")).toHaveLength(1)
      expect(document.querySelector("[data-slot=opening][aria-checked=true]")).toHaveTextContent("Tech Two")
      await userEvent.click(screen.getByRole("button", { name: "Add job" }))
      await waitFor(() => expect(actions.createVisit).toHaveBeenCalledTimes(1))
      expect(sent(actions as never)).toMatchObject({ scheduledOn: "2026-11-18", startTime: "13:00", personId: "p-two" })
    })
    it("leaves the engine's mark when Jev has no answer", async () => {
      const jev = vi.fn(async () => null)
      open({ ...on, jev })
      await choose("repair")
      await waitFor(() => expect(jev).toHaveBeenCalled())
      expect(starred()).toHaveTextContent("Tech Two")
    })
    it("is never asked when the server does not say it is on", async () => {
      const jev = vi.fn(async () => pick)
      const fetched = vi.spyOn(globalThis, "fetch")
      open({ jev })
      await choose("repair")
      await screen.findByText("+14 min driving")
      expect(jev).not.toHaveBeenCalled()
      expect(fetched).not.toHaveBeenCalled()
      fetched.mockRestore()
    })
  })
})
