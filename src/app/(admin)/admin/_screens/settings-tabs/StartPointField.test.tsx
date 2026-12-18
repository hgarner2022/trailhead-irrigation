import { describe, expect, it, vi } from "vitest"
import { useState } from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { fixturePlaces } from "@/lib/places/fixture"
import { StartPointField } from "./StartPointField"

/** The field with its saved value held the way the Settings screen holds it: a commit becomes the new value. */
function Host({ initial = "", onCommit }: { initial?: string; onCommit: (v: string) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <StartPointField
        name="Tech Two"
        value={value}
        provider={fixturePlaces}
        onCommit={(v) => {
          onCommit(v)
          setValue(v.trim())
        }}
      />
      <button type="button">elsewhere</button>
    </>
  )
}

describe("StartPointField", () => {
  it("commits the picked address as one line, and the list stays shut over it", async () => {
    const onCommit = vi.fn()
    render(<Host onCommit={onCommit} />)
    const box = screen.getByRole("combobox", { name: "Tech Two start point" })
    await userEvent.type(box, "480 Briggs")
    await userEvent.click(await screen.findByRole("option", { name: /480 Briggs St/ }))
    expect(onCommit).toHaveBeenCalledWith("480 Briggs St, Erie, CO 80516")
    expect(box).toHaveValue("480 Briggs St, Erie, CO 80516")
    await new Promise((r) => setTimeout(r, 400))
    expect(screen.queryByRole("option")).toBeNull()
    // leaving the box after a pick adds nothing
    await userEvent.click(screen.getByRole("button", { name: "elsewhere" }))
    expect(onCommit).toHaveBeenCalledTimes(1)
  })

  it("keeps what was typed when nothing matches (the typed-address fallback), and Clear empties it", async () => {
    const onCommit = vi.fn()
    render(<Host onCommit={onCommit} />)
    await userEvent.type(screen.getByRole("combobox", { name: "Tech Two start point" }), "77 Shop Rd, Mead, CO")
    await userEvent.click(screen.getByRole("button", { name: "elsewhere" }))
    expect(onCommit).toHaveBeenLastCalledWith("77 Shop Rd, Mead, CO")
    await userEvent.click(screen.getByRole("button", { name: "Clear Tech Two start point" }))
    expect(onCommit).toHaveBeenLastCalledWith("")
    expect(screen.getByRole("combobox", { name: "Tech Two start point" })).toHaveValue("")
  })

  it("shows a saved address without opening the list on focus", async () => {
    render(<Host initial="480 Briggs St, Erie, CO 80516" onCommit={vi.fn()} />)
    const box = screen.getByRole("combobox", { name: "Tech Two start point" })
    expect(box).toHaveValue("480 Briggs St, Erie, CO 80516")
    await userEvent.click(box)
    await new Promise((r) => setTimeout(r, 400))
    expect(screen.queryByRole("option")).toBeNull()
  })
})
