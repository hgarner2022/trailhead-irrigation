import { beforeAll, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NewJob } from "../NewJob"
import { bookedLine } from "../NewJobService"
import type { VisitActions } from "../visit-actions-types"
import { BookJob, fieldBestTimes } from "./BookJob"
import { WALK_DATA, WALK_TODAY } from "../design/walkthrough/walk-new-job"
import { WALK_PEOPLE } from "../design/walkthrough/visits-data"

// A job booked in the field is the job the office would have booked: same sheet, same call, same input (matrix rows J1 to J9).

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})

const mk = () => ({ createVisit: vi.fn(async () => ({ ok: true as const, data: { id: "v1", jobId: "j1" } })), sellPass: vi.fn(), cancel: vi.fn(async () => ({ ok: true as const })) })

// the office picks the service in a select; the phone picks it from rows with their prices (Dec 2 2026)
async function pickRepair() {
  const select = screen.queryByRole("combobox", { name: "What are we doing?" })
  if (select) return userEvent.selectOptions(select, "repair")
  await userEvent.click((await screen.findAllByRole("radio", { name: /repair/i }))[0]!)
}

async function book(render1: (actions: VisitActions) => void) {
  const a = mk()
  render1(a as unknown as VisitActions)
  await pickRepair()
  await userEvent.click(screen.getByRole("button", { name: /^(Add job|Book and text Andrea)$/ }))
  await waitFor(() => expect(a.createVisit).toHaveBeenCalled())
  return (a.createVisit.mock.calls as unknown as Record<string, unknown>[][])[0]![0]!
}

describe("Book a job in the field", () => {
  it("makes the same job record as the office's New job ", async () => {
    const office = await book((actions) => render(<NewJob data={WALK_DATA} today={WALK_TODAY} open onOpenChange={() => undefined} customerId="andrea" actions={actions} bestTimes={fieldBestTimes} />))
    cleanup()
    const field = await book((actions) => render(<BookJob open onOpenChange={() => undefined} customerId="andrea" role="tech" onOpenJob={() => undefined} actions={actions} />))
    expect(field).toEqual(office)
  })

  it("uses the real catalogue: Season Pass first, then Repair, Spring turn-on, Fall blowout, one entry per service", async () => {
    render(<BookJob open onOpenChange={() => undefined} customerId="andrea" role="tech" onOpenJob={() => undefined} actions={mk() as unknown as VisitActions} />)
    const names = (await screen.findAllByRole("radio")).map((o) => (o.textContent ?? "").replace(/\$.*$/, "").replace(/Quote$/, ""))
    expect(names.slice(0, 4)).toEqual(["Season Pass", expect.stringMatching(/repair/i), expect.stringMatching(/turn-on/i), expect.stringMatching(/blowout/i)])
    expect(names.filter((n) => /turn-on/i.test(n ?? ""))).toHaveLength(1)
  })

  it("no day: the line says nothing is sent; the confirmation words are the office's", () => {
    render(<NewJob data={WALK_DATA} today={WALK_TODAY} open onOpenChange={() => undefined} customerId="andrea" initial={{ choice: "repair" }} field={{}} />)
    expect(screen.getByText(/Unscheduled, nothing is sent/)).toBeInTheDocument()
    expect(bookedLine("", "Andrea")).toBe("Booked, unscheduled. Nothing was sent.")
    expect(bookedLine("2026-12-08", "Amy")).toBe("Booked Tue, Dec 8. Texted Amy.")
    expect(bookedLine("2026-12-08", "Amy", "email")).toBe("Booked Tue, Dec 8. Emailed Amy.")
    expect(bookedLine("2026-12-08", "Amy", "both")).toBe("Booked Tue, Dec 8. Texted and emailed Amy.")
    expect(bookedLine("2026-12-08", "Amy", null)).toBe("Booked Tue, Dec 8.")
  })

  it("Who starts as the signed-in person", async () => {
    render(<NewJob data={WALK_DATA} today={WALK_TODAY} open onOpenChange={() => undefined} customerId="andrea" initial={{ choice: "repair" }} field={{ personId: WALK_PEOPLE[1]!.id }} />)
    expect(await screen.findByLabelText("Who")).toHaveValue(WALK_PEOPLE[1]!.id)
  })

  it("a service with no price leads with New quote and makes no job", async () => {
    const a = mk()
    const q = vi.fn()
    render(<BookJob open onOpenChange={() => undefined} customerId="andrea" role="tech" onOpenJob={() => undefined} onNewQuote={q} actions={a as unknown as VisitActions} />)
    await userEvent.click(await screen.findByRole("radio", { name: /lights/i }))
    expect(screen.queryByRole("button", { name: "Add job" })).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "New quote" }))
    expect(q).toHaveBeenCalled()
    expect(a.createVisit).not.toHaveBeenCalled()
  })

  it("the buttons are 48 points", async () => {
    render(<BookJob open onOpenChange={() => undefined} customerId="andrea" role="tech" onOpenJob={() => undefined} actions={mk() as unknown as VisitActions} />)
    await pickRepair()
    expect(screen.getByRole("button", { name: /^Book/ }).className).toContain("h-(--control-lg)")
  })
})
