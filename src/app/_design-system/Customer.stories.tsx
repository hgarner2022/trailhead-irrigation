import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Unstyled } from "@storybook/addon-docs/blocks"
import { expect, within } from "storybook/test"
import { CustomerSystem } from "./CustomerSystem"

// The two Design system pages. Docs pages only: the one story of each is hidden from the sidebar and kept so the page renders under the story tests.
// Unstyled: Storybook's docs CSS would otherwise shrink every paragraph to 14px and the type roles would not show.
const Docs = () => (
  <Unstyled>
    <CustomerSystem />
  </Unstyled>
)

const customer = {
  title: "Design system/Customer",
  component: CustomerSystem,
  parameters: { layout: "fullscreen", docs: { page: Docs, description: { component: "The customer's components, zero states, errors and not-found screens, each live, with one line on when to use it." } } },
} satisfies Meta<typeof CustomerSystem>
export default customer
type Story = StoryObj<typeof customer>

/** The page itself. */
export const Page: Story = {
  tags: ["!dev"],
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getByRole("heading", { level: 2, name: "Zero states" })).toBeInTheDocument()
    await expect(c.getByRole("heading", { level: 3, name: "EmptyState, compass" })).toBeInTheDocument()
    await expect(c.getByRole("heading", { level: 3, name: "PayNotFound" })).toBeInTheDocument()
  },
}
