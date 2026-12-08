import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { homeOffers } from "@/app/(account)/account/_screens/home-offers-model"
import { CATALOGUE } from "@/lib/booking/services"
import { OfferCard } from "./OfferCard"

// The offers are the model's, on the default catalogue in April: the spring turn-on and repair.
const [turnOn, repair] = homeOffers({ today: "2027-04-02", catalogue: CATALOGUE, jobs: [] }).offers

const meta = {
  title: "Blocks/OfferCard",
  component: OfferCard,
  parameters: { layout: "padded" },
  args: turnOn!,
  decorators: [(Story) => <div className="max-w-md bg-stone p-4"><Story /></div>],
} satisfies Meta<typeof OfferCard>
export default meta
type Story = StoryObj<typeof meta>

/** The whole card is one link to the service's page; no button inside it. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const link = canvas.getByRole("link", { name: /Spring turn-on/ })
    await expect(link).toHaveAttribute("href", "/spring-turn-on")
    await expect(canvas.queryByRole("button")).toBeNull()
  },
}

/** Repair: a price with no zone rule. */
export const Repair: Story = { args: repair! }

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
