import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"
import { FilterMenu } from "./FilterMenu"

const opt = (...v: string[]) => v.map((x) => ({ value: x, label: x }))

describe("FilterMenu", () => {
  it("opens a menu of checkboxes and leaves out a filter with one choice", async () => {
    const onFilter = vi.fn()
    render(<FilterMenu filters={[{ id: "service", label: "Service", options: opt("Repair", "Fall blowout"), value: [] }, { id: "town", label: "City", options: opt("Erie"), value: [] }]} onFilter={onFilter} />)
    await userEvent.click(screen.getByRole("button", { name: "Filter" }))
    expect(screen.queryByText("City")).toBeNull()
    await userEvent.click(screen.getByRole("checkbox", { name: "Repair" }))
    expect(onFilter).toHaveBeenCalledWith("service", ["Repair"])
  })
  it("draws no button when nothing can be narrowed", () => {
    render(<FilterMenu filters={[{ id: "town", label: "City", options: opt("Erie"), value: [] }]} onFilter={vi.fn()} />)
    expect(screen.queryByRole("button")).toBeNull()
  })
})
