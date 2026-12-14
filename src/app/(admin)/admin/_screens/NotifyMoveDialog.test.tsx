import { describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NotifyMoveDialog } from "./NotifyMoveDialog"
import type { NotifyPreview, VisitActions } from "./visit-actions-types"

// Notify the customer opens the message already written (decision D5); nothing is sent until Send.

const TEXT = "your spring turn-on moved to Tue, May 18 at 10:30 am. Doesn't work? Pick another day: https://site.test/account/visits/v1?t=1.abc"
const preview = (over: Partial<NotifyPreview> = {}): NotifyPreview => ({ channel: "sms", text: TEXT, subject: null, editable: true, optOut: false, reason: null, ...over })
const actionsOf = (p: NotifyPreview) =>
  ({ notifyPreview: vi.fn().mockResolvedValue({ ok: true, data: p }), notifyMove: vi.fn().mockResolvedValue({ ok: true, data: { channel: p.channel ?? "sms" } }) }) as unknown as VisitActions & { notifyMove: ReturnType<typeof vi.fn> }

describe("NotifyMoveDialog", () => {
  it("shows the ready message with the link, and sends exactly the words shown", async () => {
    const a = actionsOf(preview())
    const sent = vi.fn()
    render(<NotifyMoveDialog visitId="v1" who="Dana" actions={a} open onOpenChange={() => undefined} onSent={sent} />)
    const box = await screen.findByRole("textbox")
    await waitFor(() => expect(box).toHaveValue(TEXT))
    await userEvent.click(screen.getByRole("button", { name: "Send" }))
    await waitFor(() => expect(a.notifyMove).toHaveBeenCalledWith("v1", TEXT))
    await waitFor(() => expect(sent).toHaveBeenCalled())
  })

  it("lets the person edit a text before Send", async () => {
    const a = actionsOf(preview())
    render(<NotifyMoveDialog visitId="v1" who="Dana" actions={a} open onOpenChange={() => undefined} />)
    const box = await screen.findByRole("textbox")
    await waitFor(() => expect(box).toHaveValue(TEXT))
    await userEvent.type(box, " Thanks.")
    await userEvent.click(screen.getByRole("button", { name: "Send" }))
    await waitFor(() => expect(a.notifyMove).toHaveBeenCalledWith("v1", `${TEXT} Thanks.`))
  })

  it("an email is shown as it will go and cannot be edited", async () => {
    const a = actionsOf(preview({ channel: "email", editable: false, subject: "Your visit moved" }))
    render(<NotifyMoveDialog visitId="v1" who="Dana" actions={a} open onOpenChange={() => undefined} />)
    const box = await screen.findByRole("textbox")
    expect(box).toHaveAttribute("readonly")
    await userEvent.click(screen.getByRole("button", { name: "Send" }))
    await waitFor(() => expect(a.notifyMove).toHaveBeenCalledWith("v1", undefined))
  })

  it("says why a customer cannot be told, and offers no Send", async () => {
    const a = actionsOf(preview({ channel: null, text: "", editable: false, reason: "This customer replied STOP, so no texts can go until they reply START." }))
    render(<NotifyMoveDialog visitId="v1" who="Dana" actions={a} open onOpenChange={() => undefined} />)
    expect(await screen.findByText(/replied STOP/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled()
  })
})
