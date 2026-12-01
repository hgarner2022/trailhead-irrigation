import { useState } from "react"
import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ChecklistEditor } from "./ChecklistEditor"

function Harness({ start }: { start: string[] }) {
  const [items, setItems] = useState(start)
  return <ChecklistEditor name="Repair" items={items} onChange={setItems} />
}

describe("ChecklistEditor", () => {
  it("shows the empty state with one action, then adds the first item", async () => {
    render(<Harness start={[]} />)
    expect(screen.getByText("No checklist yet.")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Add item" }))
    await userEvent.type(screen.getByRole("textbox", { name: "New Repair checklist item" }), "Run every zone{Enter}")
    expect(screen.getByRole("textbox", { name: "Repair checklist item 1" })).toHaveValue("Run every zone")
  })

  it("renames, reorders and removes", async () => {
    render(<Harness start={["one", "two"]} />)
    await userEvent.click(screen.getByRole("button", { name: "Move two up" }))
    expect((screen.getAllByRole("textbox", { name: /checklist item \d$/ }) as HTMLInputElement[]).map((i) => i.value)).toEqual(["two", "one"])
    const first = screen.getByRole("textbox", { name: "Repair checklist item 1" })
    await userEvent.clear(first)
    await userEvent.type(first, "2nd{Enter}")
    expect(screen.getByRole("textbox", { name: "Repair checklist item 1" })).toHaveValue("2nd")
    await userEvent.click(screen.getByRole("button", { name: "Remove 2nd" }))
    expect(screen.queryByRole("textbox", { name: "Repair checklist item 2" })).toBeNull()
    expect(screen.getByRole("button", { name: "Move one up" })).toBeDisabled()
  })
})
