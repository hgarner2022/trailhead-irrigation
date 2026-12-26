import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { PASS_SELL_WORDS, PassSellCard } from "./PassSellCard"

// The Season Pass offer for a customer who holds none (Hannah, Dec 26 2026: "professional minimalism, but make it look and sound nice"): one heading, one sentence,
// the three shared benefits, ONE price, one button, and the pass itself as the picture from a tablet up. Known zones give the customer's own price; unknown, the
// smallest yard's. Each at 375 and 1280, and the second wording for the heading and sentence beside the first.
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

const meta = {
  title: "Blocks/PassSellCard",
  component: PassSellCard,
  parameters: { layout: "fullscreen" },
  decorators: [(Story) => <div className="min-h-svh bg-stone p-4 md:p-8"><div className="mx-auto max-w-5xl"><Story /></div></div>],
  args: { firstName: "Dana", season: 2027 },
} satisfies Meta<typeof PassSellCard>
export default meta
type Story = StoryObj<typeof meta>

/** The account knows the yard: 7 zones is $145 for the turn-on (up to 8) and $105 for the blowout ($95 up to 6, then $10), so $250, and nothing else about price. */
export const KnownZonesLaptop: Story = {
  ...laptop,
  args: { zones: 7 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Your yard, 7 zones")).toBeInTheDocument()
    await expect(canvas.getByText("$250")).toBeInTheDocument()
    await expect(canvas.getAllByRole("link")).toHaveLength(1)
    await expect(canvas.getByRole("link", { name: "Get a Season Pass" })).toHaveAttribute("href", "/season-pass")
  },
}
export const KnownZonesPhone: Story = { ...phone, args: { zones: 7 } }

/** The yard is not known (no zones on the property, or two properties): the smallest yard's price, said as "From". */
export const UnknownZonesLaptop: Story = {
  ...laptop,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Up to 6 zones")).toBeInTheDocument()
    await expect(canvas.getByText("$240")).toBeInTheDocument()
  },
}
export const UnknownZonesPhone: Story = { ...phone }

/** On account Home with nothing booked: the button is an outline, because Book a visit is that page's one filled button. */
export const OutlineButton: Story = {
  ...laptop,
  args: { zones: 7, buttonVariant: "outline" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Get a Season Pass" })).toHaveClass("border-border")
  },
}

/** The second wording offered: the website's own Season Pass heading. */
export const WordingBLaptop: Story = {
  ...laptop,
  args: { zones: 7, wording: "b" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { name: PASS_SELL_WORDS.b.heading })).toBeInTheDocument()
  },
}
export const WordingBPhone: Story = { ...phone, args: { zones: 7, wording: "b" } }
