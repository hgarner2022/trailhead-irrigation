import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { SettingsChange } from "@/lib/admin/types"
import { ChangeLog } from "./ChangeLog"

const changes: SettingsChange[] = [
  { id: "sc1", at: "2026-11-05T16:20:00Z", who: "Hannah", field: "Truck 2 working days", from: "Mon to Fri", to: "Mon to Sat" },
  { id: "sc2", at: "2026-11-06T22:05:00Z", who: "Ryan", field: "Buffer, first two weeks", from: "25%", to: "20%" },
  { id: "sc3", at: "2026-11-11T20:30:00Z", who: "Hannah", field: "Day-before text", from: "Off", to: "On" },
]

const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[data-slot="change-log"] tbody tr'))
const cells = (row: HTMLElement) => Array.from(row.querySelectorAll("td")).map((c) => c.textContent)

describe("ChangeLog", () => {
  it("lists every change newest first with who, when, the field and both values", () => {
    render(<ChangeLog changes={changes} />)
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Date", "Who", "Change"])
    expect(rows().map(cells)).toEqual([
      ["Nov 11, 1:30 pm", "Hannah", "Day-before text from Off to On"],
      ["Nov 6, 3:05 pm", "Ryan", "Buffer, first two weeks from 25% to 20%"],
      ["Nov 5, 9:20 am", "Hannah", "Truck 2 working days from Mon to Fri to Mon to Sat"],
    ])
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument()
    expect(rows()[0].querySelector("time")).toHaveAttribute("dateTime", "2026-11-11T20:30:00Z")
  })

  it("shows the empty state with no changes", () => {
    render(<ChangeLog changes={[]} />)
    expect(rows()).toHaveLength(0)
    expect(document.querySelector('[data-slot="empty-state"]')).toHaveTextContent("No changes yet")
  })

  it("shows five changes a page and pages through the rest", async () => {
    const user = userEvent.setup()
    const many: SettingsChange[] = Array.from({ length: 7 }, (_, i) => ({ id: `m${i}`, at: `2026-11-0${i + 1}T18:00:00Z`, who: "Hannah", field: `Field ${i + 1}`, from: "a", to: "b" }))
    render(<ChangeLog changes={many} />)
    expect(rows().map((r) => r.querySelector(".font-medium")?.textContent)).toEqual(["Field 7", "Field 6", "Field 5", "Field 4", "Field 3"])
    expect(screen.getByText("Showing 1 to 5 of 7")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled()
    await user.click(screen.getByRole("button", { name: "Next" }))
    expect(rows().map((r) => r.querySelector(".font-medium")?.textContent)).toEqual(["Field 2", "Field 1"])
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
  })

  it("puts the later entry first when two share a minute", () => {
    const same: SettingsChange[] = [
      { id: "a", at: "2026-11-12T19:56:30Z", who: "Hannah", field: "First", from: "1", to: "2" },
      { id: "b", at: "2026-11-12T19:56:30Z", who: "Hannah", field: "Second", from: "2", to: "3" },
    ]
    render(<ChangeLog changes={same} />)
    expect(rows().map((r) => r.querySelector(".font-medium")?.textContent)).toEqual(["Second", "First"])
  })
})
