import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { ToastProvider } from "@/components/blocks/Toast"
import { UndoToastProvider } from "@/components/blocks/Toast"
import { AtVisitScreen } from "./AtVisitScreen"
import { fieldActions } from "./field-actions"
import { PEOPLE } from "./field-app-fixture"
import { HISTORY, byId } from "./field-fixture"
import type { FieldStop } from "./field-model"

// Finishing a visit with the office's own pieces (Dec 1 2026, parity matrix V4 to V9, V16, V19, V21, C1, C2, T1): the footer is `visitBar` through `VisitFooter` (Undo complete, Move, Not complete, Edit, Cancel visit, Refund), the lines are
// the office's `PageLines`, the message is the office's `MessageDialog`, Edit property is the customer panel's fields. The actions answer in memory the way the API would, in the API's own words.

function Harness({ initial, started = true, who = "Ryan", admin = false }: { initial: FieldStop; started?: boolean; /** the signed-in person's first name */ who?: string; /** Ryan, an admin: he may edit the property and reassign; a tech may not */ admin?: boolean }) {
  const [stop, setStop] = useState(initial)
  const [gone, setGone] = useState(false)
  if (gone) return <p className="p-4">The visit left today.</p>
  return (
    <UndoToastProvider>
      <ToastProvider>
        <AtVisitScreen
          stop={stop}
          people={PEOPLE}
          who={who}
          history={HISTORY[stop.id]}
          initialPhase={started ? "working" : "before"}
          canReassign={admin}
          actions={fieldActions({ stop, update: (over) => setStop((s) => ({ ...s, ...over })), drop: () => setGone(true) })}
          onPrice={(price) => setStop((s) => ({ ...s, price }))}
        />
      </ToastProvider>
    </UndoToastProvider>
  )
}

const meta = { title: "Admin/Tech view/Finish a visit", component: Harness } satisfies Meta<typeof Harness>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const body = (el: HTMLElement) => within(el.ownerDocument.body)
const doneUnpaid = (id: string): FieldStop => ({ ...byId(id), done: true, money: "owed", moneyWord: `$${byId(id).price} unpaid` })
const donePaid = (id: string): FieldStop => ({ ...byId(id), done: true, money: "paid", moneyWord: "Paid, Venmo" })

/** Done and unpaid: Collect leads, and Undo complete is under More while no payment row exists; it puts the visit back to Mark complete with ten seconds of Undo. */
export const UndoDone: Story = {
  ...phone,
  args: { initial: doneUnpaid("f2") },
  play: async ({ canvasElement }) => {
    const ui = body(canvasElement)
    await expect(await ui.findByRole("button", { name: "Collect $115" })).toBeInTheDocument()
    await userEvent.click(ui.getByRole("button", { name: "More" }))
    await userEvent.click(await ui.findByRole("menuitem", { name: "Undo complete" }))
    await expect(await ui.findByRole("button", { name: "Mark complete" })).toBeInTheDocument()
  },
}

/** Done and paid: Undo complete is gone (a payment row exists), Refund is a row under More and the visit reads unpaid again; nothing is deleted. */
export const RefundRow: Story = {
  ...phone,
  args: { initial: donePaid("f2") },
  play: async ({ canvasElement }) => {
    const ui = body(canvasElement)
    await userEvent.click(await ui.findByRole("button", { name: "More" }))
    await expect(ui.queryByRole("menuitem", { name: "Undo complete" })).toBeNull()
    await userEvent.click(await ui.findByRole("menuitem", { name: "Refund $115" }))
    await userEvent.click(await ui.findByRole("button", { name: "Refund $115" }))
    await expect(await ui.findByRole("button", { name: "Collect $115" })).toBeInTheDocument()
  },
}

/** Cancel visit asks first; a job holding a payment is refused in the API's words and nothing changes. */
export const CancelRefused: Story = {
  ...phone,
  args: { initial: { ...byId("f2"), money: "paid", moneyWord: "Paid, Venmo" } },
  play: async ({ canvasElement }) => {
    const ui = body(canvasElement)
    await userEvent.click(await ui.findByRole("button", { name: "More" }))
    await userEvent.click(await ui.findByRole("menuitem", { name: "Cancel visit" }))
    await userEvent.click(await ui.findByRole("button", { name: "Cancel and text the customer" }))
    await expect(await ui.findByText("This job has a payment. Refund it first.")).toBeInTheDocument()
  },
}

/** "Move" (under More): the day on the calendar and one button that says who is told, "Move and text the customer"; "Without texting" is the quiet way. */
export const MoveTheVisit: Story = {
  ...phone,
  args: { initial: byId("f2") },
  play: async ({ canvasElement }) => {
    const ui = body(canvasElement)
    await userEvent.click(await ui.findByRole("button", { name: "More" }))
    await userEvent.click(await ui.findByRole("menuitem", { name: "Move" }))
    await expect(await ui.findByRole("button", { name: "Move and text the customer" })).toBeInTheDocument()
    await expect(ui.getByRole("button", { name: "More ways to move" })).toBeInTheDocument()
  },
}

/** A repair by the hour: the price is changed on the spot with the office's line editor, and the total follows. */
export const EditThePrice: Story = {
  ...phone,
  args: { initial: byId("f3") },
  play: async ({ canvasElement, canvas }) => {
    const ui = body(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: "Edit Sprinkler repair" }))
    const price = await ui.findByLabelText(/Price each/)
    await userEvent.clear(price)
    await userEvent.type(price, "217")
    await userEvent.click(ui.getByRole("button", { name: "Save" }))
    await expect((await canvas.findAllByText("$217")).length).toBeGreaterThan(0)
  },
}

/** Edit property is Ryan's (an admin's): a tech has no Edit on the yard (owner decision, Dec 4 2026). */
export const TechHasNoEditProperty: Story = {
  ...phone,
  args: { initial: byId("f2") },
  play: async ({ canvas }) => {
    await canvas.findByText("4512")
    await expect(canvas.queryByRole("button", { name: "Edit property" })).not.toBeInTheDocument()
  },
}

/** Edit property from the visit, as Ryan: a new gate code found at the gate is saved and the callout shows it. */
export const EditProperty: Story = {
  ...phone,
  args: { initial: byId("f2"), admin: true },
  play: async ({ canvasElement, canvas }) => {
    const ui = body(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: "Edit property" }))
    const code = await ui.findByLabelText("Gate code")
    await userEvent.clear(code)
    await userEvent.type(code, "9021")
    await userEvent.click(ui.getByRole("button", { name: "Save" }))
    await expect(await canvas.findByText("9021")).toBeInTheDocument()
  },
}

/** On my way has no sheet: one press texts at once, with the line at the bottom ("Texted Christopher. Undo"), and "Start without notifying" is under More. */
export const OnMyWayNamesYou: Story = {
  ...phone,
  args: { initial: byId("f2"), started: false },
  play: async ({ canvas, canvasElement }) => {
    const ui = body(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: "More" }))
    await expect(await ui.findByRole("menuitem", { name: "Start without notifying" })).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    await userEvent.click(await canvas.findByRole("button", { name: "On my way" }))
    await expect(await ui.findByText(/Texted Christopher\./)).toBeInTheDocument()
    await expect(ui.getByRole("button", { name: "Undo" })).toBeInTheDocument()
    await expect(await canvas.findByRole("button", { name: "Mark complete" })).toBeInTheDocument()
  },
}
