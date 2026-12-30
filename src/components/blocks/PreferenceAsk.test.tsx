import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { TimingDialog } from "./PreferenceAsk"

describe("changing a Preference", () => {
  const press = async (onSave: () => Promise<unknown>) => {
    render(<TimingDialog kind="turn-on" value="recommended" onSave={onSave} />)
    await userEvent.click(screen.getByRole("button", { name: /^Change/ }))
    await userEvent.click(screen.getByRole("button", { name: "Save" }))
  }
  it("says Saved only when it was", async () => {
    await press(vi.fn().mockResolvedValue({ ok: true }))
    expect(await screen.findByRole("heading", { name: /^Saved:/ })).toBeInTheDocument()
  })
  it("shows the refusal and keeps the question when it was refused", async () => {
    await press(vi.fn().mockResolvedValue({ ok: false, message: "The window for this visit has opened; ask us to move it" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("The window for this visit has opened")
    expect(screen.queryByRole("heading", { name: /^Saved:/ })).toBeNull()
  })
})
