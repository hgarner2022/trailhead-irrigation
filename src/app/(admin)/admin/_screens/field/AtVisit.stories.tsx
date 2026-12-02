import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn, userEvent, within } from "storybook/test"
import { minutesAt } from "./field-model"
import type { VisitActions } from "../visit-actions-types"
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
  args: { stop: byId("f2"), photos: [photo(1), photo(2)], onBack: fn(), onMarkDone: fn(), onMyWay: fn(async () => ({ ok: true as const })), onAddPhoto: addPhoto, onNote: fn(async () => ({ ok: true as const })) },
} satisfies Meta<typeof AtVisitScreen>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

/** The visit at the curb, working: the gate code callout, a quiet contact row, what's included, two photos, Add a note, and Mark done pinned. */
export const AtTheVisit: Story = {
  ...phone,
  args: { initialPhase: "working", notDone: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "206 Coal Creek Dr" })).toBeInTheDocument()
    await expect(canvas.getByText("4512")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Add photo" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Mark done" })).toBeInTheDocument()
    // the footer is Mark done and a quiet Not done beside it, and More (Move or reassign, Edit, Done on another day)
    await expect(canvas.getByRole("button", { name: "Not done" })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "More" }))
    await expect(await within(canvasElement.ownerDocument.body).findByRole("menuitem", { name: "Move or reassign" })).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
  },
}

/** The blowout's checklist from its service template, under What's included; a repair (f3) carries the repair's instead. */
export const WithChecklist: Story = {
  ...phone,
  // a one-off blowout (not a Season Pass visit): its lines may change, so no Season Pass line is under them
  args: { stop: byId("f5"), photos: [] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/A Season Pass changes through its own buttons/)).toBeNull()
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
    // the note is on the first screen as "Last visit" and again in the folded Note and history
    await expect(canvas.getAllByText("Dog in the yard, ring the bell first.")).toHaveLength(2)
    await expect(canvas.getByLabelText("Add a note")).toBeInTheDocument()
  },
}

const markNotDone = fn(async () => ({ ok: true as const, data: { day: null, personId: null, startTime: null } }))
const move = fn(async () => ({ ok: true as const, data: { day: null, personId: null, startTime: null } }))
const notDoneActions = { markNotDone, move, putBack: fn(async () => ({ ok: true as const, data: undefined })) } as unknown as VisitActions

/** Not done is a visible quiet button beside Mark done (decided Dec 2 2026): the reasons are rows; pressing one goes to the calendar. "Something else" asks what happened first. */
export const NotDone: Story = {
  ...phone,
  args: { initialPhase: "working", actions: notDoneActions },
  play: async ({ canvas, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await canvas.findByRole("button", { name: "Not done" }))
    await expect(await body.findByRole("radio", { name: /Could not get in/ })).toBeInTheDocument()
    await userEvent.click(body.getByRole("radio", { name: /Something else/ }))
    await expect(body.getByRole("button", { name: "Pick a new day" })).toBeDisabled()
    await expect(body.getByLabelText("What happened")).toBeInTheDocument()
  },
}

/** Not done is four presses: Not done, a reason, Move and text. The calendar opens on the soonest day with its times above the buttons. */
export const NotDonePickDayTest: Story = {
  ...phone,
  tags: ["!dev", "!autodocs"],
  args: { initialPhase: "working", actions: notDoneActions },
  play: async ({ canvas, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    markNotDone.mockClear()
    await userEvent.click(await canvas.findByRole("button", { name: "Not done" }))
    await userEvent.click(await body.findByRole("radio", { name: /No water on/ }))
    await expect(await body.findByText("Any time")).toBeInTheDocument()
    await userEvent.click(await body.findByRole("button", { name: "Move and text Christopher" }))
    await expect(markNotDone).toHaveBeenCalledWith("f2", "no-water", undefined)
    await expect(move).toHaveBeenCalled()
  },
}

/** Not done, then Later (the quiet button): the reason is written and the visit waits on Unscheduled, first, with the reason. */
export const NotDoneLaterTest: Story = {
  ...phone,
  tags: ["!dev", "!autodocs"],
  args: { initialPhase: "working", actions: notDoneActions },
  play: async ({ canvas, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    markNotDone.mockClear()
    await userEvent.click(await canvas.findByRole("button", { name: "Not done" }))
    await userEvent.click(await body.findByRole("radio", { name: /Could not get in/ }))
    await userEvent.click(await body.findByRole("button", { name: "Later" }))
    await expect(markNotDone).toHaveBeenCalledWith("f2", "could-not-get-in", undefined)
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
