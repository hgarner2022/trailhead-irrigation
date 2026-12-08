import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { KnownAddress } from "./KnownAddress"

// Under a picked address that is a property we hold (docs/DESIGN.md, "Known customer"): the On file mark and one sentence, and nothing about who lives there.
const PHONE = { viewport: { value: "phone", isRotated: false } }
const LAPTOP = { viewport: { value: "laptop", isRotated: false } }

const meta = {
  title: "Blocks/KnownAddress",
  component: KnownAddress,
  parameters: { layout: "padded" },
  render: () => (
    <div className="mx-auto max-w-xl p-2">
      <p className="type-body text-foreground">480 Briggs St, Erie, CO 80516</p>
      <KnownAddress />
    </div>
  ),
} satisfies Meta<typeof KnownAddress>
export default meta
type Story = StoryObj<typeof meta>

/** A known address says so, and shows no name, phone, email or card. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("On file")).toBeInTheDocument()
    await expect(canvas.getByText("We have worked at this address before.")).toBeInTheDocument()
    await expect(canvas.queryByText(/Andrea|Welcome back|ending/)).not.toBeInTheDocument()
  },
}

/** A new address: nothing is drawn under it. */
export const Empty: Story = {
  render: () => (
    <div className="mx-auto max-w-xl p-2">
      <p className="type-body text-foreground">12 Pine Ct, Erie, CO 80516</p>
    </div>
  ),
}

export const Phone: Story = { globals: PHONE }
export const Laptop: Story = { globals: LAPTOP }
