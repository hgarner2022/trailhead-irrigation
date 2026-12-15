import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { useState } from "react"
import { expect } from "storybook/test"
import { MarketingSwitches } from "./MarketingSwitches"

function Demo({ email }: { email: boolean }) {
  const [on, setOn] = useState(email)
  return (
    <div className="max-w-3xl">
      <MarketingSwitches email={on} onEmail={setOn} />
    </div>
  )
}

// Account Details, "Marketing": the one switch, Tips and offers by email. On from the start (the booking is the opt-in); turning it off is the withdrawal.
const meta = {
  title: "Screens/Marketing switches",
  component: MarketingSwitches,
  parameters: { layout: "padded" },
  args: { email: true, onEmail: () => {} },
  render: (args) => <Demo email={args.email} />,
} satisfies Meta<typeof MarketingSwitches>
export default meta
type Story = StoryObj<typeof meta>

export const On: Story = {}
export const Off: Story = { args: { email: false } }
export const TurnedOff: Story = {
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("switch", { name: "Tips and offers by email" })
    await expect(toggle).toHaveAttribute("aria-checked", "true")
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute("aria-checked", "false")
  },
}
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
