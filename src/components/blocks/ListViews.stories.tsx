import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent } from "storybook/test"
import { ViewTabs, type ViewTabsProps } from "./ListViews"

const tabs = [
  { id: "open", label: "Open", count: 12 },
  { id: "complete", label: "Complete", count: 40 },
  { id: "all", label: "All", count: 52 },
]

function Held(props: ViewTabsProps) {
  const [value, setValue] = useState(props.value)
  return <ViewTabs {...props} value={value} onChange={setValue} />
}

const meta = { title: "Blocks/ListViews", component: ViewTabs, args: { tabs, value: "open", onChange: () => undefined }, render: (args) => <Held {...args} /> } satisfies Meta<typeof ViewTabs>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("tab", { name: /^Complete/ }))
    await expect(canvas.getByRole("tab", { name: /^Complete/ })).toHaveAttribute("aria-selected", "true")
  },
}
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
