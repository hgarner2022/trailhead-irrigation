import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { CardLoading } from "./card-loading"

// The card step while Stripe's session is being made: grey shapes where the card form is about to be, so the step is never an empty box.

const meta: Meta<typeof CardLoading> = {
  title: "Customer/Booking form, card loading",
  component: CardLoading,
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-xl bg-cream p-4">
        <Story />
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof CardLoading>

export const Loading: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="card-loading"]')).toHaveAttribute("aria-busy", "true")
  },
}
