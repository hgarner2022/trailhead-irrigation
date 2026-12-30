import { useState } from "react"
import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SaveBar } from "./SaveBar"

describe("SaveBar", () => {
  it("draws nothing when nothing changed and nothing was said", () => {
    const { container } = render(<SaveBar count={0} onSave={vi.fn()} onDiscard={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("counts the changes and calls Save and Discard", async () => {
    const onSave = vi.fn()
    const onDiscard = vi.fn()
    render(<SaveBar count={3} onSave={onSave} onDiscard={onDiscard} />)
    expect(screen.getByRole("status")).toHaveTextContent("3 unsaved changes")
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
    await userEvent.click(screen.getByRole("button", { name: "Discard" }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onDiscard).toHaveBeenCalledTimes(1)
  })

  it("saves on the first press while a box still holds the last edit: the bar does not move under the mouse, and the edit is in what is saved", async () => {
    const saved = vi.fn()
    const atPress = vi.fn()
    // a field that writes its edit when it is left, as every box in Settings does
    function Screen() {
      const [lines, setLines] = useState(["Tech Two name"])
      return (
        <>
          <input aria-label="Email" onBlur={(e) => setLines(["Tech Two name", `email ${e.target.value}`])} />
          <SaveBar count={lines.length} lines={lines} onSave={() => saved(lines)} onDiscard={vi.fn()} />
        </>
      )
    }
    render(<Screen />)
    await userEvent.type(screen.getByLabelText("Email"), "tech@example.com")
    const save = screen.getByRole("button", { name: "Save" })
    save.addEventListener("mouseup", () => atPress(screen.getAllByRole("listitem").length))
    await userEvent.click(save)
    expect(atPress).toHaveBeenCalledWith(1)
    expect(saved).toHaveBeenCalledExactlyOnceWith(["Tech Two name", "email tech@example.com"])
  })

  it("says one change in the singular", () => {
    render(<SaveBar count={1} onSave={vi.fn()} onDiscard={vi.fn()} />)
    expect(screen.getByRole("status")).toHaveTextContent("1 unsaved change")
    expect(screen.getByRole("status")).not.toHaveTextContent("changes")
  })

  it("lists the problems and turns Save off while there are any, or while saving", () => {
    const { rerender } = render(<SaveBar count={1} problems={["Give every person a name before saving."]} onSave={vi.fn()} onDiscard={vi.fn()} />)
    expect(screen.getByText("Give every person a name before saving.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled()
    rerender(<SaveBar count={1} pending onSave={vi.fn()} onDiscard={vi.fn()} />)
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled()
  })

  it("shows the outcome with no buttons once the changes are saved, and a refusal beside the count", () => {
    const { rerender } = render(<SaveBar count={0} message="Saved just now" onSave={vi.fn()} onDiscard={vi.fn()} />)
    expect(screen.getByRole("status")).toHaveTextContent("Saved just now")
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
    rerender(<SaveBar count={2} message="Keep at least one admin." failed onSave={vi.fn()} onDiscard={vi.fn()} />)
    expect(screen.getByRole("status")).toHaveTextContent("2 unsaved changes Keep at least one admin.")
  })

  it("asks before the page is left with changes waiting, and not otherwise", () => {
    const { rerender } = render(<SaveBar count={1} onSave={vi.fn()} onDiscard={vi.fn()} />)
    const leave = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(leave)
    expect(leave.defaultPrevented).toBe(true)
    rerender(<SaveBar count={0} onSave={vi.fn()} onDiscard={vi.fn()} />)
    const stay = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(stay)
    expect(stay.defaultPrevented).toBe(false)
  })

  it("lists the unsaved edits in words under the count, and folds a long list into 'and N more'", () => {
    const { rerender } = render(<SaveBar count={1} lines={["Ryan Garner most repairs per day from 4 to 5"]} onSave={() => {}} onDiscard={() => {}} />)
    expect(screen.getByRole("status")).toHaveTextContent("1 unsaved change")
    expect(screen.getByRole("list", { name: "Unsaved changes" })).toHaveTextContent("Ryan Garner most repairs per day from 4 to 5")
    rerender(<SaveBar count={7} lines={Array.from({ length: 7 }, (_, i) => `Setting ${i + 1} from a to b`)} onSave={() => {}} onDiscard={() => {}} />)
    expect(screen.getAllByRole("listitem")).toHaveLength(6)
    expect(screen.getByText("and 2 more")).toBeInTheDocument()
  })
})
