import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { Visit } from "@/lib/admin/types"
import type { VisitActions } from "./visit-actions-types"
import { TextsPausedProvider } from "./texts-paused"
import { CancelVisitDialog } from "./VisitEditText"

// Cancel visit, the second half of "Visit canceled by us": the customer is told only by the button that says so. The same split button as Move: "Cancel and text the
// customer" and, under the caret, "Cancel without texting"; the optional line goes in the message, so the quiet way is off while one is typed. The wording follows the
// way the message would go (a text, or an email when there is no mobile or texts are paused), and a customer nobody can reach gets the plain Cancel. Fake actions only.

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
})

const visit: Visit = { id: "a", clientId: "cx", clientName: "Dana Reed", town: "Erie", kind: "repair", status: "scheduled", isPass: false, jobberUrl: "", jobId: "jx", scheduledOn: "2026-11-24", startAt: "2026-11-24T15:00:00Z", price: 145, minutes: 120 }
const ok = { ok: true as const, data: undefined }
const open = (client: { id: string; phone?: string; email?: string } | undefined, opts: { paused?: boolean; contactHidden?: boolean } = {}) => {
  const cancel = vi.fn().mockResolvedValue(ok)
  render(
    <TextsPausedProvider value={opts.paused ?? false}>
      <CancelVisitDialog visit={visit} client={client} contactHidden={opts.contactHidden} actions={{ cancel } as unknown as VisitActions} open onOpenChange={() => undefined} />
    </TextsPausedProvider>,
  )
  return { cancel, dialog: within(screen.getByRole("dialog")) }
}
const caret = () => userEvent.click(screen.getByRole("button", { name: "More ways to cancel" }))

describe("the Cancel visit dialog", () => {
  it("texts the customer only from 'Cancel and text the customer', with the optional line", async () => {
    const { cancel, dialog } = open({ id: "cx", phone: "+13035550111", email: "dana@example.com" })
    expect(dialog.queryByRole("button", { name: "Cancel visit" })).toBeNull()
    await userEvent.type(dialog.getByLabelText("A line for the text"), "Rain on Tuesday")
    await userEvent.click(dialog.getByRole("button", { name: "Cancel and text the customer" }))
    expect(cancel).toHaveBeenCalledWith("a", undefined, { notify: true, note: "Rain on Tuesday" })
  })

  it("'Cancel without texting' is under the caret, sends nothing to the customer and is off while a line is typed", async () => {
    const { cancel, dialog } = open({ id: "cx", phone: "+13035550111" })
    await caret()
    await userEvent.click(await screen.findByRole("menuitem", { name: "Cancel without texting" }))
    expect(cancel).toHaveBeenCalledWith("a", undefined, undefined)
    await userEvent.keyboard("{Escape}")
    await userEvent.type(dialog.getByLabelText("A line for the text"), "Hi")
    await caret()
    expect(await screen.findByRole("menuitem", { name: "Cancel without texting" })).toHaveAttribute("aria-disabled", "true")
  })

  it("keeps the money sentence and the destructive Keep it", () => {
    const { dialog } = open({ id: "cx", phone: "+13035550111" })
    expect(dialog.getByText(/Cancel Dana Reed's sprinkler repair on Tue, Nov 24\?/)).toBeInTheDocument()
    expect(dialog.getByText(/\$145 will not be charged/)).toBeInTheDocument()
    expect(dialog.getByRole("button", { name: "Keep it" })).toBeInTheDocument()
  })

  it("says email, never text, when the customer has no mobile", async () => {
    const { cancel, dialog } = open({ id: "cx", email: "dana@example.com" })
    expect(dialog.queryByText(/text/i, { selector: "button" })).toBeNull()
    expect(dialog.getByText("Goes by email to dana@example.com.")).toBeInTheDocument()
    await userEvent.type(dialog.getByLabelText("A line for the email"), "Rain")
    await userEvent.click(dialog.getByRole("button", { name: "Cancel and email the customer" }))
    expect(cancel).toHaveBeenCalledWith("a", undefined, { notify: true, note: "Rain" })
    await caret()
    expect(await screen.findByRole("menuitem", { name: "Cancel without emailing" })).toBeInTheDocument()
  })

  it("while texts are paused it says email and uses the Send a text dialog's own words about it", () => {
    const { dialog } = open({ id: "cx", phone: "+13035550111", email: "dana@example.com" }, { paused: true })
    expect(dialog.getByText("Texts are paused. This goes by email to dana@example.com.")).toBeInTheDocument()
    expect(dialog.getByRole("button", { name: "Cancel and email the customer" })).toBeInTheDocument()
  })

  it("has no choice, only the plain Cancel visit, when the customer has neither a mobile nor an email", async () => {
    const { cancel, dialog } = open({ id: "cx" })
    expect(dialog.queryByLabelText(/A line for/)).toBeNull()
    expect(dialog.queryByRole("button", { name: "More ways to cancel" })).toBeNull()
    await userEvent.click(dialog.getByRole("button", { name: "Cancel visit" }))
    expect(cancel).toHaveBeenCalledWith("a", undefined, undefined)
  })

  it("offers the text to a tech, whose data carries no phone: the API decides", () => {
    const { dialog } = open({ id: "cx" }, { contactHidden: true })
    expect(dialog.getByRole("button", { name: "Cancel and text the customer" })).toBeInTheDocument()
  })

  // One cancel on a job with one visit (Dec 26 2026): the same dialog cancels the whole job through `jobs.cancel`, told or not the same way.
  describe("for a job's only visit (wholeJob)", () => {
    const openWhole = (client: { id: string; phone?: string; email?: string } | undefined, held = 0) => {
      const cancel = vi.fn().mockResolvedValue(ok)
      const cancelJob = vi.fn().mockResolvedValue(ok)
      render(
        <TextsPausedProvider value={false}>
          <CancelVisitDialog visit={visit} client={client} actions={{ cancel } as unknown as VisitActions} wholeJob={{ jobId: "jx", held, cancel: cancelJob }} open onOpenChange={() => undefined} />
        </TextsPausedProvider>,
      )
      return { cancel, cancelJob, dialog: within(screen.getByRole("dialog")) }
    }

    it("cancels the job, not the visit, with the same title, money sentence, text choice and line", async () => {
      const { cancel, cancelJob, dialog } = openWhole({ id: "cx", phone: "+13035550111" })
      expect(dialog.getByText(/Cancel Dana Reed's sprinkler repair on Tue, Nov 24\?/)).toBeInTheDocument()
      expect(dialog.getByText(/\$145 will not be charged/)).toBeInTheDocument()
      await userEvent.type(dialog.getByLabelText("A line for the text"), "Rain on Tuesday")
      await userEvent.click(dialog.getByRole("button", { name: "Cancel and text the customer" }))
      expect(cancelJob).toHaveBeenCalledWith("jx", { notify: true, note: "Rain on Tuesday" })
      expect(cancel).not.toHaveBeenCalled()
    })

    it("cancels quietly from under the caret", async () => {
      const { cancelJob } = openWhole({ id: "cx", phone: "+13035550111" })
      await caret()
      await userEvent.click(await screen.findByRole("menuitem", { name: "Cancel without texting" }))
      expect(cancelJob).toHaveBeenCalledWith("jx", undefined)
    })

    it("reads Cancel job when nobody can be told", async () => {
      const { cancelJob, dialog } = openWhole({ id: "cx" })
      await userEvent.click(dialog.getByRole("button", { name: "Cancel job" }))
      expect(cancelJob).toHaveBeenCalledWith("jx", undefined)
    })

    it("says why it cannot when the job holds a payment, with only Keep it", () => {
      const { dialog } = openWhole({ id: "cx", phone: "+13035550111" }, 145)
      expect(dialog.getByText("This job has a payment. Refund it first.")).toBeInTheDocument()
      expect(dialog.queryByRole("button", { name: /^Cancel / })).toBeNull()
      expect(dialog.queryByLabelText("A line for the text")).toBeNull()
      expect(dialog.getByRole("button", { name: "Keep it" })).toBeInTheDocument()
    })
  })
})
