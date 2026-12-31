import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { DesignShell } from "./DesignShell"
import { SchedulePrototype } from "./SchedulePrototype"
import { townHintWorld } from "./town-hint-world"

// PROTOTYPE for review (docs/plans/2026-12-28-scheduling-efficiency-research.md, step 6): a waiting visit's row names the soonest day that already has work in its city and offers it. It only
// suggests: Recommended is unchanged, and nothing is placed until a person presses Schedule in the dialog. Sample data; one person, Monday to Friday, 10:00 am to 6:00 pm, from Erie.

const meta = {
  title: "Screens/Schedule prototype/City hint",
  component: SchedulePrototype,
  parameters: { layout: "fullscreen" },
  globals: { viewport: { value: "wide", isRotated: false } },
  args: { world: townHintWorld(), townHint: true, panels: { unscheduled: true }, day: "2027-04-19", toastSeconds: 0 },
  render: (args) => (
    <DesignShell current="schedule">
      <SchedulePrototype {...args} />
    </DesignShell>
  ),
} satisfies Meta<typeof SchedulePrototype>
export default meta
type Story = StoryObj<typeof meta>

const body = () => within(document.body)
const phone = (s: Story): Story => ({ ...s, name: `${s.name ?? ""}, phone`, globals: { viewport: { value: "phone", isRotated: false } } })

export const Rows: Story = {
  name: "Unscheduled, a day already in the city",
  play: async () => {
    await expect((await body().findAllByText(/already on /)).length).toBeGreaterThan(0)
    await expect(body().queryByRole("button", { name: /^Schedule all/ })).toBeNull()
  },
}
export const RowsPhone: Story = phone(Rows)

/** The city line pressed: the one Schedule dialog, on a time of that day. */
export const Offered: Story = {
  name: "That day, offered",
  play: async () => {
    await userEvent.click((await body().findAllByRole("button", { name: /already on .*, schedule / }))[0]!)
    const dialog = within(await body().findByRole("dialog", { name: "Schedule visit" }))
    await expect(await within(await dialog.findByRole("radiogroup", { name: "Openings" })).findAllByRole("radio", { checked: true })).toHaveLength(1)
  },
}
export const OfferedPhone: Story = phone(Offered)
