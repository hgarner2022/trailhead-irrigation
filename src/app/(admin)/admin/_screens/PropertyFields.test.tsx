import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { Yard } from "@/lib/admin/types"
import type { VisitActions } from "./visit-actions-types"
import { PropertyFields, yardChanges } from "./PropertyFields"

const yard: Yard = { zones: 8, controller: "Rachio 3", gateCode: "4471", mustBeHome: false, contactName: "Dana", contactPhone: "+19705550123" }
const actionsWith = (updateProperty: VisitActions["updateProperty"]) => ({ updateProperty }) as VisitActions

describe("PropertyFields", () => {
  it("saves only what changed, then says it is done", async () => {
    const updateProperty = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    const onDone = vi.fn()
    render(<PropertyFields propertyId="p1" yard={yard} actions={actionsWith(updateProperty)} onDone={onDone} onCancel={vi.fn()} />)
    const zones = screen.getByLabelText("Zones")
    await userEvent.clear(zones)
    await userEvent.type(zones, "10")
    await userEvent.clear(screen.getByLabelText("Controller"))
    await userEvent.click(screen.getByLabelText("Must be home"))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(updateProperty).toHaveBeenCalledWith("p1", { zones: 10, controller: null, mustBeHome: true })
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  })

  it("keeps the form open and shows the API's words when a save is refused", async () => {
    const updateProperty = vi.fn().mockResolvedValue({ ok: false, message: "Zones must be 16 or fewer" })
    const onDone = vi.fn()
    render(<PropertyFields propertyId="p1" yard={yard} actions={actionsWith(updateProperty)} onDone={onDone} onCancel={vi.fn()} />)
    await userEvent.type(screen.getByLabelText("Gate code"), "9")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Zones must be 16 or fewer")
    expect(onDone).not.toHaveBeenCalled()
  })

  it("Cancel throws the edits away", async () => {
    const updateProperty = vi.fn()
    const onCancel = vi.fn()
    render(<PropertyFields propertyId="p1" yard={yard} actions={actionsWith(updateProperty)} onDone={vi.fn()} onCancel={onCancel} />)
    await userEvent.type(screen.getByLabelText("Gate code"), "9")
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(updateProperty).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalled()
  })
})

describe("yardChanges", () => {
  it("is empty when nothing changed", () => {
    const draft = { zones: "8", controller: "Rachio 3", backflowLocation: "", gateCode: "4471", mustBeHome: false, accessNote: "", contactName: "Dana", contactPhone: "+19705550123", notes: "" }
    expect(yardChanges(yard, draft)).toEqual({})
  })
})
