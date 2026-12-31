import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeAll, describe, expect, it, vi } from "vitest"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Pass } from "@/lib/admin/types"
import { seasonTiming } from "@/lib/settings/season-windows"
import { AddInspectionDialog } from "./AddInspectionDialog"
import { pickDay, pickTime } from "./day-calendar-kit"

// The dialog shows only the days it is handed (the server's open times on the live page), asks a day and a time or a Preference by the saved timing, sends what was picked, and stays open with
// the API's words when the time was taken a moment ago.

const pass = (snapshot.passes as Pass[])[3]!
const TAKEN = "That day is not one of the days on offer; pick another."
const days = [
  { day: "2027-07-06", times: [{ start: "09:00" }, { start: "10:30", best: true }] },
  { day: "2027-07-08", times: [{ start: "13:00" }] },
]

beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  Element.prototype.scrollIntoView = () => {}
})

describe("AddInspectionDialog", () => {
  it("offers only the days it is given and sends the day and the time picked", async () => {
    const onAdd = vi.fn(async () => ({ ok: true }))
    const user = userEvent.setup()
    render(<AddInspectionDialog pass={pass} voice="customer" today="2027-06-20" days={days} onAdd={onAdd} />)
    await user.click(screen.getByRole("button", { name: "Add mid-season inspection" }))
    const dialog = within(await screen.findByRole("dialog"))
    await pickDay(dialog, user, "2027-07-08")
    await pickTime(dialog, user, "13:00")
    await user.click(dialog.getByRole("button", { name: "Add it" }))
    expect(onAdd).toHaveBeenCalledWith(pass.id, { day: "2027-07-08", start: "13:00" })
    expect(await screen.findByText("Thursday, July 8 at 1:00 pm")).toBeInTheDocument()
  })

  it("stays open with the refusal when the time was just taken", async () => {
    const onAdd = vi.fn(async () => ({ ok: false, message: TAKEN }))
    const user = userEvent.setup()
    render(<AddInspectionDialog pass={pass} voice="customer" today="2027-06-20" days={days} onAdd={onAdd} />)
    await user.click(screen.getByRole("button", { name: "Add mid-season inspection" }))
    const dialog = within(await screen.findByRole("dialog"))
    await pickTime(dialog, user, "09:00")
    await user.click(dialog.getByRole("button", { name: "Add it" }))
    expect(await dialog.findByRole("alert")).toHaveTextContent(TAKEN)
    expect(dialog.getByRole("heading", { name: "Add the mid-season inspection?" })).toBeInTheDocument()
  })

  it("asks a Preference when the saved timing puts July further out than its exact-day rule", async () => {
    const onAdd = vi.fn()
    const user = userEvent.setup()
    // June 20 is within the seed's two weeks; with five days saved it is a Preference
    render(<AddInspectionDialog pass={pass} voice="customer" today="2027-06-20" days={days} timing={seasonTiming({ seasonPass: { exactWithinDays: 5 } })} onAdd={onAdd} />)
    await user.click(screen.getByRole("button", { name: "Add mid-season inspection" }))
    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.queryByRole("grid")).toBeNull()
    await user.click(dialog.getByRole("button", { name: "Add it" }))
    expect(onAdd).toHaveBeenCalledWith(pass.id, { preference: "recommended" })
  })
})
