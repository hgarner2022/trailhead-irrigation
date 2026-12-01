import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { pickDay } from "@/components/blocks/day-calendar-kit"
import { OFFERS } from "./field-app-fixture"
import { HISTORY, NOW, STOPS, TODAY, addPhoto, byId, photo } from "./field-fixture"
import { AtVisitScreen } from "./AtVisitScreen"
import { FieldApp } from "./FieldApp"

// At the visit, "I'm here" (Storybook only): Christopher Bishop's Season Pass blowout at 206 Coal Creek Dr. Directions, Call, Text and On my way are
// one row at the top, the gate code is the largest thing under it, then what's included, the photos and a note; Mark done is pinned at the bottom
// with Not done beside it. No new words; the screen reader's "On my way, sent". Decided Nov 30
// 2026: after On my way the row keeps its four tiles (the sent tile stays, drawn as sent) and the four words stay at 14px.

const meta = {
  title: "Admin/Tech view/At the visit",
  component: AtVisitScreen,
  args: { stop: byId("f2"), photos: [photo(1), photo(2)], onBack: fn(), onMarkDone: fn(), onMyWay: fn(async () => ({ ok: true as const })), onNotDone: fn(async () => ({ ok: true as const })), onAddPhoto: addPhoto, onNote: fn(async () => ({ ok: true as const })) },
} satisfies Meta<typeof AtVisitScreen>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

/** The visit at the curb, working: the gate code callout, a quiet contact row, what's included, two photos, Add a note, and Mark done pinned. */
export const AtTheVisit: Story = {
  ...phone,
  args: { initialPhase: "working", notDone: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "206 Coal Creek Dr" })).toBeInTheDocument()
    await expect(canvas.getByText("4512")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Add photo" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Mark done" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Not done" })).toBeInTheDocument()
  },
}

/** The blowout's checklist from its service template, under What's included; a repair (f3) carries the repair's instead. */
export const WithChecklist: Story = {
  ...phone,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: "Checklist · 0 of 4" })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("checkbox", { name: "Blow out every zone" }))
    await expect(canvas.getByRole("heading", { name: "Checklist · 1 of 4" })).toBeInTheDocument()
  },
}

/** The same visit at laptop width: a calm column in the middle with the bottom bar the same width. */
export const AtTheVisitLaptop: Story = { ...laptop }

/** Before On my way the bar says On my way; once the text has gone it says Mark done. */
export const OnMyWaySent: Story = {
  ...phone,
  args: { onMyWaySent: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "On my way" })).toBeNull()
    await expect(await canvas.findByRole("button", { name: "Mark done" })).toBeInTheDocument()
  },
}

/** A repair with someone who must be home, no gate code and the contact on site. */
export const MustBeHome: Story = { ...phone, args: { stop: byId("f3"), photos: [], initialPhase: "working" } }

/** Notes and history is the office's block: the visit's story (Ryan's note on the repair, the day text), and one box to add a note. */
export const WritingANote: Story = {
  ...phone,
  args: { stop: byId("f3"), photos: [], initialPhase: "working", history: HISTORY.f3 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Dog in the yard, ring the bell first.")).toBeInTheDocument()
    await expect(canvas.getByLabelText("Add a note")).toBeInTheDocument()
  },
}

/** Not done (approved Dec 1 2026): "Why", the four reasons, none chosen, and "Pick a new day" off until one is. */
export const NotDone: Story = {
  ...phone,
  args: { notDone: true, initialNotDone: true, initialPhase: "working", offers: OFFERS },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole("radio", { name: "Could not get in" })).toHaveAttribute("aria-checked", "false")
    await expect(body.getByRole("button", { name: "Pick a new day" })).toBeDisabled()
    await userEvent.click(body.getByRole("radio", { name: "Something else" }))
    await expect(body.getByLabelText("What happened")).toBeInTheDocument()
    await expect(body.getByRole("button", { name: "Pick a new day" })).toBeDisabled()
  },
}

/** Not done, then Pick a new day, then Move and text the customer: the reason is written, the day moves and the date text goes. */
export const NotDonePickDayTest: Story = {
  ...phone,
  tags: ["!dev", "!autodocs"],
  args: { notDone: true, initialNotDone: true, initialPhase: "working", offers: OFFERS, onNotDone: fn(async () => ({ ok: true as const })), onMoveNotDone: fn(async () => ({ ok: true as const })) },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole("radio", { name: "No water on" }))
    await userEvent.click(body.getByRole("button", { name: "Pick a new day" }))
    await expect(args.onNotDone).toHaveBeenCalledWith("no-water", undefined)
    await pickDay(body, userEvent, "2026-11-13")
    await userEvent.click(await body.findByRole("button", { name: "Move and text the customer" }))
    await expect(args.onMoveNotDone).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-11-13" }), true)
  },
}

/** Not done, then Later: the reason is written and the visit waits on Unscheduled, first, with the reason. */
export const NotDoneLaterTest: Story = {
  ...phone,
  tags: ["!dev", "!autodocs"],
  args: { notDone: true, initialNotDone: true, initialPhase: "working", offers: OFFERS, onNotDone: fn(async () => ({ ok: true as const })), onLaterNotDone: fn() },
  play: async ({ canvasElement, args }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole("radio", { name: "Could not get in" }))
    await userEvent.click(body.getByRole("button", { name: "Pick a new day" }))
    await userEvent.click(await body.findByRole("button", { name: "Later" }))
    await expect(args.onNotDone).toHaveBeenCalledWith("could-not-get-in", undefined)
    await expect(args.onLaterNotDone).toHaveBeenCalled()
  },
}

/** A Season Pass visit (this one is) is not done the same way; the model returns it to the pass's visit list with the reason (tested in `not-done-flow.test.ts`). */
/** A visit already done and paid, opened from the list: the money word under the title and no buttons at the bottom. */
export const AlreadyDone: Story = { ...phone, args: { stop: byId("f1"), photos: [] } }

/** After Mark done the visit turns to "How is this paid?" with the card on file chosen (this walks it in the clickable view). */
export const AfterMarkDone: Story = {
  ...phone,
  render: () => <FieldApp stops={STOPS} day={TODAY} now={minutesAt(NOW)} photos={[photo(1)]} addPhoto={addPhoto} start={{ at: "visit", id: "f2" }} />,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Mark done" }))
    const ui = within(canvasElement.ownerDocument.body)
    await userEvent.click((await ui.findAllByRole("button", { name: "Mark done" })).at(-1)!)
    await expect(await canvas.findByRole("heading", { name: "How is this paid?" })).toBeInTheDocument()
    await expect(canvas.getByRole("radio", { name: "Charge the card as agreed" })).toBeChecked()
  },
}
