import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { AuditGuide } from "./AuditGuide"

// The audit of Nov 30 2026. A Docs page only: the one story is hidden from the sidebar and kept so the page renders under the story tests.

const meta = {
  title: "Audit/Nov 30 2026",
  component: AuditGuide,
  parameters: {
    layout: "fullscreen",
    docs: {
      page: AuditGuide,
      description: { component: "Your questions answered, what needs deciding, and the findings by area, from six specialist reviews." },
    },
  },
} satisfies Meta<typeof AuditGuide>
export default meta
type Story = StoryObj<typeof meta>

/** The page itself. */
export const Page: Story = { tags: ["!dev"] }
