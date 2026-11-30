import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { DataGridEmpty } from "./DataGridEmpty"

const meta = {
  title: "Blocks/DataGridEmpty",
  component: DataGridEmpty,
  parameters: { layout: "padded" },
  args: { hasData: false, noMatchTitle: "No jobs match.", emptyTitle: "No jobs yet", emptyLine: "Jobs appear here as work is sold.", onClear: () => {} },
} satisfies Meta<typeof DataGridEmpty>
export default meta
type Story = StoryObj<typeof meta>

/** Rows exist but the search and filters hide every one: the no-match title and Clear filters. */
export const Default: Story = {
  args: { hasData: true },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("No jobs match.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Clear filters" })).toBeInTheDocument()
  },
}

/** No rows at all: the empty title and its one line. */
export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("No jobs yet")).toBeInTheDocument()
  },
}

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } } }
export const Laptop: Story = { globals: { viewport: { value: "laptop", isRotated: false } } }
