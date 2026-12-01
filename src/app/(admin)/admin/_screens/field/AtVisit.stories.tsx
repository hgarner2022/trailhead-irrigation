import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { NOW, STOPS, TODAY, addPhoto, byId, photo } from "./field-fixture"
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
  args: { initialPhase: "working" },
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

/** Before On my way the bar says On my way; once the text has gone it says Arrived, and Arrived turns it into Mark done. */
export const OnMyWaySent: Story = {
  ...phone,
  args: { onMyWaySent: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "On my way" })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Arrived" }))
    await expect(await canvas.findByRole("button", { name: "Mark done" })).toBeInTheDocument()
  },
}

/** A repair with someone who must be home, no gate code and the contact on site. */
export const MustBeHome: Story = { ...phone, args: { stop: byId("f3"), photos: [], initialPhase: "working" } }

/** Add a note: one box the keyboard's microphone can fill, with Save and Cancel at 56px. */
export const WritingANote: Story = { ...phone, args: { initialNote: true } }

/** Not done: a bottom sheet with the four reasons as big rows; Something else opens a box. */
export const NotDone: Story = {
  ...phone,
  args: { initialNotDone: true, initialPhase: "working" },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole("radio", { name: "Could not get in" })).toHaveAttribute("aria-checked", "true")
    await userEvent.click(body.getByRole("radio", { name: "Something else" }))
    await expect(body.getByLabelText("What happened")).toBeInTheDocument()
  },
}

/** A visit already done and paid, opened from the list: the money word under the title and no buttons at the bottom. */
export const AlreadyDone: Story = { ...phone, args: { stop: byId("f1"), photos: [] } }

/** After Mark done the visit turns to "How is this paid?" with the card on file chosen (this walks it in the clickable view). */
export const AfterMarkDone: Story = {
  ...phone,
  render: () => <FieldApp stops={STOPS} day={TODAY} now={minutesAt(NOW)} photos={[photo(1)]} addPhoto={addPhoto} start={{ at: "visit", id: "f2" }} />,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Mark done" }))
    await expect(await canvas.findByRole("heading", { name: "How is this paid?" })).toBeInTheDocument()
    await expect(canvas.getByRole("radio", { name: "Charge the card as agreed" })).toHaveAttribute("aria-checked", "true")
  },
}
