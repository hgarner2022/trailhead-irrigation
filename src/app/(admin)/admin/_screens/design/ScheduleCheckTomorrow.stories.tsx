import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { CheckTomorrowPrototype } from "./CheckTomorrowPrototype"
import { DesignShell } from "./DesignShell"
import { TOMORROW, checkWorld } from "./town-hint-world"

// PROTOTYPE for review (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 7): a note on tomorrow when it has a tight gap or doubles back, and "Check tomorrow" with the day as booked and
// an order that drives less. It changes nothing: there is no button that moves a visit. Sample data; one person, Monday to Friday, 10:00 am to 6:00 pm, from Erie.

const meta = {
  title: "Screens/Schedule prototype/Check tomorrow",
  component: CheckTomorrowPrototype,
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "wide", isRotated: false } },
  args: { world: checkWorld(), view: "day", day: TOMORROW, toastSeconds: 0 },
  render: (args) => (
    <DesignShell current="schedule">
      <CheckTomorrowPrototype {...args} />
    </DesignShell>
  ),
} satisfies Meta<typeof CheckTomorrowPrototype>
export default meta
type Story = StoryObj<typeof meta>

const body = () => within(document.body)
const phone = (s: Story): Story => ({ ...s, name: `${s.name ?? ""}, phone`, globals: { viewport: { value: "phone", isRotated: false } } })

export const Note: Story = {
  name: "The note on tomorrow",
  play: async () => {
    await expect(await body().findByText("Tomorrow: 1 tight gap, doubles back twice.")).toBeInTheDocument()
  },
}
export const NotePhone: Story = phone(Note)

export const Open: Story = {
  name: "Check tomorrow open",
  play: async () => {
    await userEvent.click(await body().findByRole("button", { name: "Check tomorrow" }))
    await expect(await body().findByText("Suggested order")).toBeInTheDocument()
    await expect(body().getByText("Back to Erie")).toBeInTheDocument()
  },
}
export const OpenPhone: Story = phone(Open)

/** Nothing to flag: no note. The panel, opened from outside, says so. */
export const Clear: Story = {
  name: "A day with nothing to flag",
  args: { world: checkWorld(false), open: true },
  play: async () => {
    await expect(await body().findByText("No tight gaps or doubling back.")).toBeInTheDocument()
    await expect(body().queryByRole("button", { name: "Check tomorrow" })).toBeNull()
    await expect(body().queryByText("Suggested order")).toBeNull()
  },
}
export const ClearPhone: Story = phone(Clear)
