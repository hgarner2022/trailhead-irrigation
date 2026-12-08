import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Unstyled } from "@storybook/addon-docs/blocks"
import { expect, within } from "storybook/test"
import { AdminSystem } from "./AdminSystem"

// The admin half of the Design system. A Docs page only: the one story is hidden from the sidebar and kept so the page renders under the story tests.
// Unstyled: Storybook's docs CSS would otherwise shrink every paragraph to 14px and the type roles would not show.
const Docs = () => (
  <Unstyled>
    <AdminSystem />
  </Unstyled>
)

const meta = {
  title: "Design system/Admin",
  component: AdminSystem,
  parameters: { layout: "fullscreen", docs: { page: Docs, description: { component: "The admin's components, zero and no-match states, errors, dialogs and panels, each live, with one line on when to use it." } } },
} satisfies Meta<typeof AdminSystem>
export default meta
type Story = StoryObj<typeof meta>

/** The page itself. */
export const Page: Story = {
  tags: ["!dev"],
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await expect(c.getByRole("heading", { level: 2, name: "Dialogs and panels" })).toBeInTheDocument()
    await expect(c.getByRole("heading", { level: 3, name: "AdminErrorState, not found" })).toBeInTheDocument()
    await expect(c.getByRole("heading", { level: 2, name: "Roles" })).toBeInTheDocument()
  },
}
