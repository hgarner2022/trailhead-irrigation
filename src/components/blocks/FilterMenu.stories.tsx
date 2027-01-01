import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { useState } from "react"
import { FilterMenu, type FilterMenuProps } from "./FilterMenu"

const opt = (...v: string[]) => v.map((x) => ({ value: x, label: x }))
const FILTERS = [
  { id: "service", label: "Service", options: opt("Repair", "Fall blowout", "Spring turn-on"), value: [] },
  { id: "town", label: "City", options: opt("Erie", "Longmont"), value: ["Erie"] },
]

function Held({ filters }: FilterMenuProps) {
  const [held, setHeld] = useState(filters)
  return <FilterMenu filters={held} onFilter={(id, value) => setHeld((h) => h.map((f) => (f.id === id ? { ...f, value } : f)))} />
}

const meta = { title: "Blocks/FilterMenu", component: FilterMenu, args: { filters: FILTERS, onFilter: () => undefined }, render: (args) => <Held {...args} /> } satisfies Meta<typeof FilterMenu>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** one choice everywhere: nothing to narrow, so there is no button */
export const Empty: Story = { args: { filters: [{ id: "town", label: "City", options: opt("Erie"), value: [] }] } }
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
