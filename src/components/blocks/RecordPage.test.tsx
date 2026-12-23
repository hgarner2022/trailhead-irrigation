import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { RecordPage } from "./RecordPage"

describe("RecordPage", () => {
  it("has the title as the one h1 with the badge beside it, the actions in their own region and the aside labelled", () => {
    const { container } = render(
      <RecordPage title="Andrea Reyes" subtitle="Repair" badges={<span>Scheduled</span>} band={<p>band</p>} aside={<p>aside</p>} actions={<button type="button">Move</button>}>
        <p>main</p>
      </RecordPage>,
    )
    expect(screen.getByRole("heading", { level: 1, name: "Andrea Reyes" })).toBeInTheDocument()
    expect(container.querySelector("[data-slot=record-page-badges]")).toHaveTextContent("Scheduled")
    expect(screen.getByRole("button", { name: "Move" }).parentElement).toHaveAttribute("data-slot", "record-page-actions")
    expect(container.querySelector("[data-slot=record-page-main]")).toHaveTextContent("main")
    expect(screen.getByRole("complementary")).toHaveTextContent("aside")
  })

  it("names the browser tab while it is open, puts it back when it is left, and leaves alone a tab the next page has named", () => {
    document.title = "Jobs | Trailhead admin"
    const first = render(<RecordPage title="Repair" tab="Repair for Andrea Reyes" />)
    expect(document.title).toBe("Repair for Andrea Reyes")
    first.unmount()
    expect(document.title).toBe("Jobs | Trailhead admin")
    const second = render(<RecordPage title="Repair" tab="Repair for Andrea Reyes" />)
    document.title = "INV-2026-0002"
    second.unmount()
    expect(document.title).toBe("INV-2026-0002")
  })

  it("draws no actions region and no aside without them", () => {
    const { container } = render(<RecordPage title="Andrea Reyes" />)
    expect(container.querySelector("[data-slot=record-page-actions]")).toBeNull()
    expect(container.querySelector("aside")).toBeNull()
  })
})
