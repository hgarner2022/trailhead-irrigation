import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { CustomerJourneys } from "./CustomerJourneys"

// The customer's nine journeys as numbered steps, with what the journeys audit fixed or left open. A Docs page only: the one story is hidden from the sidebar and kept so the page renders
// under the story tests.

const meta = {
  title: "Journeys/Customer journeys",
  component: CustomerJourneys,
  parameters: {
    layout: "fullscreen",
    docs: {
      page: CustomerJourneys,
      description: { component: "Every customer journey, 1 to 9, as the screens a customer meets in order, each with what to look at and, where the journeys audit found something, Fixed or Open." },
    },
  },
} satisfies Meta<typeof CustomerJourneys>
export default meta
type Story = StoryObj<typeof meta>

/** The page itself: nine journeys, each a numbered list of links. */
export const Page: Story = {
  tags: ["!dev"],
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getAllByRole("heading", { level: 2 })).toHaveLength(9)
    await expect(c.getByRole("heading", { level: 2, name: /^1\. A new customer books a visit/ })).toBeInTheDocument()
    await expect(c.getAllByRole("link").length).toBeGreaterThan(60)
  },
}
