import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { ChangeMark } from "./ChangeMark"

const meta = {
  title: "Blocks/ChangeMark",
  component: ChangeMark,
  parameters: { layout: "padded", docs: { description: { component: "A change against an earlier figure: an arrow, the amount and the percent. The arrow and the spoken word carry the direction; the colour says whether it is good for the business." } } },
  args: { amount: 200, percent: 20 },
} satisfies Meta<typeof ChangeMark>
export default meta
type Story = StoryObj<typeof meta>

/** More money in than the month before: up, and good. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const mark = canvasElement.querySelector("[data-slot=change-mark]")!
    await expect(mark).toHaveAttribute("data-state", "up")
    await expect(mark.textContent).toBe("up $200·, 20%")
  },
}

/** Less money in: down, in the warning colour, with the arrow pointing down. */
export const Down: Story = { args: { amount: -1145, percent: -20 } }

/** More past due than before: up, and not good. */
export const UpIsBad: Story = { args: { amount: 290, percent: 39, goodWhen: "down" } }

/** Against a month with nothing in it there is an amount and no percent. */
export const NoPercent: Story = { args: { amount: 435, percent: null } }

/** A count, not dollars. */
export const Count: Story = { args: { amount: -1, percent: -4, unit: "count" } }

/** The same figure as before. */
export const Same: Story = { args: { amount: 0, percent: 0 } }

/** Nothing to compare against. */
export const Empty: Story = {
  args: { amount: null },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("No comparison")).toBeVisible()
  },
}

/** The month is not over, so no number is given. */
export const Pending: Story = { args: { amount: -930, percent: -28, pending: "Month not over" } }

/** In a narrow cell it stays on one line. */
export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } }, args: { amount: -1145, percent: -20 } }
