import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { UnscheduledPanel } from "./UnscheduledPanel"
import { sortJobs } from "./unscheduled-model"
import { UNSCHEDULED } from "./scheduler-panels-fixtures"

const XL = "(min-width: 1280px)"
function stub(wide: boolean) {
  vi.stubGlobal("matchMedia", vi.fn((q: string) => ({ matches: wide && (q === XL || q === "(min-width: 1024px)"), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
}
afterEach(() => vi.unstubAllGlobals())

const names = (ids: string[]) => ids.map((id) => UNSCHEDULED.find((j) => j.id === id)!.customer)

describe("sortJobs", () => {
  it("sorts oldest, newest and by name without changing its input", () => {
    expect(sortJobs(UNSCHEDULED, "oldest").map((j) => j.id)).toEqual(["u-1", "u-2", "u-3", "u-4"])
    expect(sortJobs(UNSCHEDULED, "newest").map((j) => j.id)).toEqual(["u-4", "u-3", "u-2", "u-1"])
    expect(sortJobs(UNSCHEDULED, "name").map((j) => j.id)).toEqual(["u-1", "u-2", "u-3", "u-4"])
    expect(names(["u-1"])).toEqual(["Andrea Reyes"])
    expect(UNSCHEDULED[0]!.id).toBe("u-1")
  })
})

describe("sortJobs by town and preference", () => {
  it("sorts Town by town then name, and Preference by the first day of the preference, a visit with none last", () => {
    expect(sortJobs(UNSCHEDULED, "town").map((j) => j.id)).toEqual(["u-1", "u-4", "u-2", "u-3"])
    // Andrea's turn-on (Early May) before Carla's blowout (Mid October); Ben and Dev have no preference and follow by name
    expect(sortJobs(UNSCHEDULED, "preference").map((j) => j.id)).toEqual(["u-1", "u-3", "u-2", "u-4"])
  })
})

describe("UnscheduledPanel preference line", () => {
  it("shows the customer's preference on a Season Pass visit and nothing on the others", () => {
    stub(true)
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED} onSchedule={() => {}} />)
    expect(screen.getByText("Preference: Early May")).toBeInTheDocument()
    expect(screen.getByText("Preference: Mid October")).toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="preference"]')).toHaveLength(2)
  })
  it("offers Town and Preference beside the other sorts once the list is long", async () => {
    stub(true)
    const long = [...UNSCHEDULED, ...[5, 6, 7].map((n) => ({ ...UNSCHEDULED[1]!, id: `u-${n}`, customer: `Zed ${n}` }))]
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={long} onSchedule={() => {}} />)
    await userEvent.click(screen.getByRole("radio", { name: "Preference" }))
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Andrea Reyes")
    await userEvent.click(screen.getByRole("radio", { name: "Town" }))
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Andrea Reyes")
  })
})

describe("UnscheduledPanel docked", () => {
  it("is a non-modal aside with the count in its heading and a row per job", () => {
    stub(true)
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED} onSchedule={() => {}} />)
    const aside = screen.getByRole("complementary", { name: "Unscheduled (4)" })
    expect(aside).toHaveAttribute("data-mode", "docked")
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(within(aside).getAllByRole("listitem")).toHaveLength(4)
  })
  it("keeps one order, oldest first, until the list is long; then sorts by the control and reports Schedule", async () => {
    stub(true)
    const onFind = vi.fn()
    const { unmount } = render(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED} onSchedule={onFind} />)
    expect(screen.queryByRole("radio", { name: "Newest" })).toBeNull()
    unmount()
    const long = [...UNSCHEDULED, ...[5, 6, 7].map((n) => ({ ...UNSCHEDULED[0]!, id: `u-${n}`, customer: `Zed ${n}`, addedOn: `2026-11-${20 + n}` }))]
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={long} onSchedule={onFind} />)
    await userEvent.click(screen.getByRole("radio", { name: "Newest" }))
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Zed 7")
    await userEvent.click(screen.getByRole("button", { name: "Schedule Zed 7" }))
    expect(onFind).toHaveBeenCalledWith(expect.objectContaining({ id: "u-7" }))
  })
  it("offers Schedule all N when there are two or more jobs, and not for one", async () => {
    stub(true)
    const onAll = vi.fn()
    const { unmount } = render(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED} onSchedule={() => {}} onScheduleAll={onAll} />)
    await userEvent.click(screen.getByRole("button", { name: "Schedule all 4" }))
    expect(onAll).toHaveBeenCalledOnce()
    unmount()
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED.slice(0, 1)} onSchedule={() => {}} onScheduleAll={onAll} />)
    expect(screen.queryByRole("button", { name: /^Schedule all/ })).toBeNull()
  })
  it("reports hover and focus on a row, and marks a row draggable only when given drag props", async () => {
    stub(true)
    const onHover = vi.fn()
    const { rerender } = render(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED} onSchedule={() => {}} onHover={onHover} />)
    const row = document.querySelector('[data-job="u-2"]')!
    expect(row).not.toHaveAttribute("data-draggable")
    await userEvent.hover(row)
    expect(onHover).toHaveBeenLastCalledWith("u-2")
    await userEvent.unhover(row)
    expect(onHover).toHaveBeenLastCalledWith(null)
    rerender(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED} onSchedule={() => {}} dragProps={(id) => ({ id: `drag-${id}` })} />)
    expect(document.querySelector('[data-job="u-2"]')).toHaveAttribute("data-draggable", "true")
    expect(document.getElementById("drag-u-2")).not.toBeNull()
  })
  it("says so when every job has a day", () => {
    stub(true)
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={[]} onSchedule={() => {}} />)
    expect(screen.getByText("Every job has a day.")).toBeInTheDocument()
  })
  it("is a plain list: no tabs, no Not notified", () => {
    stub(true)
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED} onSchedule={() => {}} />)
    expect(screen.queryByRole("tab")).toBeNull()
    expect(screen.queryByText(/Not notified|Notify all/)).toBeNull()
  })
})

describe("UnscheduledPanel on a phone", () => {
  it("is a bottom sheet dialog", () => {
    stub(false)
    render(<UnscheduledPanel open onOpenChange={() => {}} jobs={UNSCHEDULED} onSchedule={() => {}} />)
    expect(screen.getByRole("dialog", { name: "Unscheduled (4)" })).toHaveAttribute("data-mode", "sheet")
  })
})
