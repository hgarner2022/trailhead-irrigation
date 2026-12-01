import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { CHECKLISTS } from "@/lib/checklists"
import { Checklist, checklistItems, repairChecklist } from "./Checklist"

describe("Checklist", () => {
  it("shows the progress in the title and updates it when a box is ticked", async () => {
    render(<Checklist items={repairChecklist(2)} />)
    expect(screen.getByRole("heading", { name: "Checklist · 2 of 5" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("checkbox", { name: "Price anything bigger first" }))
    expect(screen.getByRole("heading", { name: "Checklist · 3 of 5" })).toBeInTheDocument()
  })

  it("opens a note on an item and has an Add photo on each", async () => {
    render(<Checklist items={repairChecklist(0)} />)
    expect(screen.getAllByRole("button", { name: /Add a photo to/ })).toHaveLength(5)
    await userEvent.click(screen.getByRole("button", { name: "Add a note to Find the problem" }))
    expect(screen.getByRole("textbox", { name: "Note for Find the problem" })).toBeInTheDocument()
  })

  it("says where to set one up when the service has none", () => {
    render(<Checklist items={[]} />)
    expect(screen.getByText("No checklist for this service yet. Set one up in Settings › Services.")).toBeInTheDocument()
  })

  it("takes its items from the service's template: a turn-on's differ from a repair's", () => {
    render(<Checklist items={checklistItems(CHECKLISTS["turn-on"]!, 1)} />)
    expect(screen.getByRole("heading", { name: "Checklist · 1 of 5" })).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: "Inspect the backflow preventer" })).toBeChecked()
    expect(screen.queryByRole("checkbox", { name: "Find the problem" })).toBeNull()
  })
})
