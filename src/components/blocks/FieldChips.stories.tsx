import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent } from "storybook/test"
import { FieldChips } from "./FieldChips"

// One row of single-choice chips with counts (docs/plans/2026-12-02-field-app-holistic-design.md, 5.7): All and Unread on Messages, the sections of Needs action.
const meta = { title: "Blocks/Field chips", component: FieldChips, args: { label: "Messages", value: "all", onChange: () => undefined, items: [{ value: "all", label: "All" }, { value: "unread", label: "Unread", count: 3 }] }, render: function Render(args) { const [v, setV] = useState(args.value); return <FieldChips {...args} value={v} onChange={setV} /> } } satisfies Meta<typeof FieldChips>
export default meta
type Story = StoryObj<typeof meta>

export const Chips: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Unread/ }))
    await expect(canvas.getByRole("button", { name: /Unread/ })).toHaveAttribute("aria-pressed", "true")
  },
}
