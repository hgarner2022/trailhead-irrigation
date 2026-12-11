import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { CHECKLISTS } from "@/lib/checklists"
import { fakeChecklistActions, PLACEHOLDER_PHOTO, rowsFor, VISIT } from "./checklist-fixture"
import { VisitChecklist } from "./VisitChecklist"

// The live visit checklist (docs/DATA_MODEL.md `checklist_item`) as the job page and the visit panel draw it, with in-memory actions: the same card the
// prototype shows, read when it mounts, ticking at once, a note saved after the last keystroke, a photo for one item. Nothing is sent anywhere.

function Frame({ rows, listRefusal, tickRefusal, tech, bare }: { rows?: ReturnType<typeof rowsFor>; listRefusal?: string; tickRefusal?: { id: string; message: string }; tech?: boolean; bare?: boolean }) {
  // one set of actions per story, held for as long as the story is on screen
  const [fake] = useState(() => fakeChecklistActions({ rows, listRefusal, tickRefusal }))
  return (
    <div className="max-w-3xl bg-cream p-4 md:p-6">
      <VisitChecklist visitId={VISIT} actions={fake.actions} tech={tech} bare={bare} photoUrl={PLACEHOLDER_PHOTO} send={async (file, visitId) => `photos/${visitId}/${file.name}`} />
    </div>
  )
}

const meta = { title: "Screens/Visit checklist", component: Frame, parameters: { layout: "fullscreen" } } satisfies Meta<typeof Frame>
export default meta
type Story = StoryObj<typeof meta>
const wide = { globals: { viewport: { value: "wide", isRotated: false } } } as const
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

/** A repair with one step ticked by Ryan: "Checklist · 1 of 5", the card read when it mounted. */
export const InProgress: Story = { args: {}, ...wide, play: async () => expect(await within(document.body).findByRole("heading", { name: "Checklist · 1 of 5" })).toBeInTheDocument() }
export const InProgressPhone: Story = { args: {}, ...phone }

/** Ticking a box counts at once. */
export const Tick: Story = {
  args: {},
  ...wide,
  play: async ({ userEvent }) => {
    const body = within(document.body)
    await userEvent.click(await body.findByRole("checkbox", { name: "Find the problem" }))
    await expect(await body.findByRole("heading", { name: "Checklist · 2 of 5" })).toBeInTheDocument()
  },
}

/** A refused tick puts the box back and says why, in the API's words. */
export const Refused: Story = {
  args: { tickRefusal: { id: "item-2", message: "This visit was canceled" } },
  ...wide,
  play: async ({ userEvent }) => {
    const body = within(document.body)
    await userEvent.click(await body.findByRole("checkbox", { name: "Fix small problems where we can" }))
    await expect(await body.findByRole("alert")).toHaveTextContent("This visit was canceled")
    await expect(body.getByRole("checkbox", { name: "Fix small problems where we can" })).not.toBeChecked()
  },
}

/** An item with a note and a photo. */
export const NoteAndPhoto: Story = {
  args: { rows: rowsFor(CHECKLISTS.repair!, 2).map((r, n) => (n === 1 ? { ...r, note: "Broken head on zone 3.", photos: [{ id: "photo-a" }, { id: "photo-b" }] } : r)) },
  ...wide,
}

/** Inside the visit panel the card is bare: a quiet heading, no card of its own. */
export const InPanelPhone: Story = { args: { bare: true }, ...phone }

/** A service with no checklist says where to set one up (an admin can open Settings). */
export const Empty: Story = { args: { rows: [] }, ...wide }

/** A technician cannot open Settings, so an empty checklist draws nothing at all. */
export const EmptyForATech: Story = { args: { rows: [], tech: true }, ...wide, play: async () => expect(within(document.body).queryByText(/No checklist/)).toBeNull() }

/** The read failed: the API's words and a way to ask again. */
export const CouldNotLoad: Story = { args: { listRefusal: "Visit not found" }, ...wide }
