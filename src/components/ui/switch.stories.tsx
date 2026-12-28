import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Label } from "./label"
import { Switch } from "./switch"

const meta = { title: "UI/Switch", component: Switch, args: { checked: true, onCheckedChange: () => {} } } satisfies Meta<typeof Switch>
export default meta
type Story = StoryObj<typeof meta>

function Row({ id, label, start }: { id: string; label: string; start: boolean }) {
  const [on, setOn] = useState(start)
  return (
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor={id}>{label}</Label>
      <Switch id={id} checked={on} onCheckedChange={setOn} />
    </div>
  )
}

export const Default: Story = {
  render: () => (
    <div className="m-6 grid max-w-sm gap-2">
      <Row id="offers" label="Tips and offers by email" start />
      <Row id="texts" label="Marketing text" start={false} />
    </div>
  ),
}
