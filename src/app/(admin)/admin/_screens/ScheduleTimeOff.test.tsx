import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { ScheduleScreen } from "./ScheduleScreen"

// A person's name at the top of their column is the way into Time off on the live Schedule: an admin presses anyone's, a tech only their own; for everyone else the name is plain text.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  usePathname: () => "/admin/schedule",
  useSearchParams: () => new URLSearchParams(),
}))

beforeEach(() => {
  window.localStorage.clear()
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", vi.fn((q: string) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() })))
})
afterEach(() => vi.unstubAllGlobals())

const TODAY = "2026-11-12T19:56:30Z"
const base = snapshot as AdminData
const data: AdminData = {
  ...base,
  visits: base.visits.map((v) => ({ ...v, jobId: `job_${v.id}` })),
  timeOff: [
    { id: "off_1", personId: "person_truck-2", day: "2026-11-20", startTime: null, endTime: null, note: null },
    { id: "off_2", personId: "person_truck-1", day: "2026-11-21", startTime: null, endTime: null, note: null },
  ],
}
const ok = { ok: true as const, data: { visitsInside: [] as { id: string; label: string }[] } }
const actions = () => ({ add: vi.fn(async () => ok), remove: vi.fn(async () => ({ ok: true as const, data: undefined })) })

const names = (label: RegExp) => screen.queryAllByRole("button", { name: label }).map((b) => b.getAttribute("aria-label"))

describe("Time off from a person's name on the Schedule", () => {
  it("an admin: every person's name is a button, Time off for that person", async () => {
    render(<ScheduleScreen data={data} today={TODAY} defaultTab="week" timeOffActions={actions()} />)
    await waitFor(() => expect(names(/^Time off for /).length).toBeGreaterThan(0))
    const found = new Set(names(/^Time off for /))
    expect(found).toEqual(new Set(["Time off for Ryan Garner", "Time off for Tech Two"]))
  })

  it("a tech: only their own name is a button; the other is plain text", async () => {
    render(<ScheduleScreen data={data} today={TODAY} defaultTab="week" ownPersonId="person_truck-2" timeOffActions={actions()} />)
    await waitFor(() => expect(names(/^Time off for /).length).toBeGreaterThan(0))
    expect(new Set(names(/^Time off for /))).toEqual(new Set(["Time off for Tech Two"]))
    expect(screen.getAllByRole("img", { name: "Ryan Garner" }).length).toBeGreaterThan(0)
  })

  it("without the actions every name stays plain text", async () => {
    render(<ScheduleScreen data={data} today={TODAY} defaultTab="week" />)
    await waitFor(() => expect(screen.getAllByRole("img", { name: "Tech Two" }).length).toBeGreaterThan(0))
    expect(names(/^Time off for /)).toEqual([])
  })

  it("opens the dialog with the person fixed and a tech asks for that day", async () => {
    const a = actions()
    render(<ScheduleScreen data={data} today={TODAY} defaultTab="week" ownPersonId="person_truck-2" timeOffActions={a} />)
    const first = (await screen.findAllByRole("button", { name: "Time off for Tech Two" }))[0]!
    await userEvent.click(first)
    const dialog = await screen.findByRole("dialog", { name: "Request time off" })
    expect(within(dialog).queryByRole("combobox", { name: "Person" })).toBeNull()
    // what the person already has is listed with Remove
    expect(within(dialog).getByRole("button", { name: /^Remove time off .*for Tech Two$/ })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Request time off" }))
    await waitFor(() => expect(a.add).toHaveBeenCalledOnce())
    expect(a.add).toHaveBeenCalledWith(expect.objectContaining({ personId: "person_truck-2", allDay: true }))
  })

  it("Remove in the dialog takes a saved day away", async () => {
    const a = actions()
    render(<ScheduleScreen data={data} today={TODAY} defaultTab="week" timeOffActions={a} />)
    await userEvent.click((await screen.findAllByRole("button", { name: "Time off for Tech Two" }))[0]!)
    const dialog = await screen.findByRole("dialog", { name: "Time off" })
    await userEvent.click(within(dialog).getByRole("button", { name: /^Remove time off .*for Tech Two$/ }))
    await waitFor(() => expect(a.remove).toHaveBeenCalledWith("off_1"))
  })

  it("says the visits inside stay where they are, the way Settings does", async () => {
    const a = actions()
    a.add.mockResolvedValueOnce({ ok: true, data: { visitsInside: [{ id: "v1", label: "Cassie, Erie" }] } })
    render(<ScheduleScreen data={data} today={TODAY} defaultTab="week" timeOffActions={a} />)
    await userEvent.click((await screen.findAllByRole("button", { name: "Time off for Ryan Garner" }))[0]!)
    await userEvent.click(within(await screen.findByRole("dialog", { name: "Time off" })).getByRole("button", { name: "Add time off" }))
    expect(await screen.findByText("1 visit is inside this time. It stays where it is. Cassie, Erie")).toBeInTheDocument()
  })

  it("a band opens the same dialog in edit mode for that day, with Remove; a colleague's band is not pressable for a tech", async () => {
    const a = actions()
    const { unmount } = render(<ScheduleScreen data={data} today={TODAY} defaultTab="week" defaultDay="2026-11-20" timeOffActions={a} />)
    await userEvent.click(await screen.findByRole("button", { name: "Time off: Tech off all day" }))
    const dialog = await screen.findByRole("dialog", { name: "Time off" })
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Remove" }))
    await waitFor(() => expect(a.remove).toHaveBeenCalledWith("off_1"))
    unmount()
    render(<ScheduleScreen data={data} today={TODAY} defaultTab="week" defaultDay="2026-11-20" ownPersonId="person_truck-2" timeOffActions={actions()} />)
    await waitFor(() => expect(document.querySelectorAll('[data-slot="time-off-band"]').length).toBeGreaterThan(0))
    expect(await screen.findByRole("button", { name: "Time off: Tech off all day" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Time off: Ryan off all day" })).toBeNull()
  })
})
