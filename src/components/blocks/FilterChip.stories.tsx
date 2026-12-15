import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { FilterChip, type FilterChipProps } from "./FilterChip"

// The one filter chip: the DataGrid's toolbar draws it with the chosen values written out and a clear button; a narrow panel (the Schedule's Unscheduled list) draws it with a count.
const TOWNS = [
  { value: "Erie", label: "Erie", count: 11 },
  { value: "Lafayette", label: "Lafayette", count: 8 },
  { value: "Longmont", label: "Longmont", count: 9 },
]

function Held(args: FilterChipProps) {
  const [chosen, setChosen] = useState<string[]>([...args.chosen])
  return <FilterChip {...args} chosen={chosen} onChange={setChosen} />
}

const meta = {
  title: "Blocks/FilterChip",
  component: FilterChip,
  args: { label: "Town", options: TOWNS, chosen: [], onChange: () => {} },
  render: (args) => <Held {...args} />,
} satisfies Meta<typeof FilterChip>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** Chosen, as a grid shows it: the values after the label, and a clear button. */
export const ChosenValues: Story = { args: { chosen: ["Erie", "Longmont"] } }
/** Chosen, as a narrow panel shows it: how many, and each choice says how many rows it holds. */
export const ChosenCount: Story = {
  args: { chosen: ["Erie"], summary: "count" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Town, 1 chosen" }))
    const menu = within(await within(document.body).findByRole("menu"))
    await userEvent.click(menu.getByRole("menuitemcheckbox", { name: /Longmont/ }))
    // the menu stays open, and the chip counts both
    await expect(menu.getByRole("menuitemcheckbox", { name: /Erie/ })).toBeChecked()
    await expect(canvas.getByRole("button", { name: "Town, 2 chosen", hidden: true })).toBeInTheDocument()
  },
}
