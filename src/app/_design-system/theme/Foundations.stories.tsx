import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, within } from "storybook/test"
import { Foundations, UNGROUPED } from "./Foundations"

// Every design token, read from src/app/tokens.css and drawn live.
const meta = { title: "Design system/Foundations", component: Foundations, parameters: { layout: "fullscreen" } } satisfies Meta<typeof Foundations>
export default meta
type Story = StoryObj<typeof meta>

/** Colour, fonts, type sizes and roles, weights, letter spacing, corners, shadows, spacing, control heights and motion. */
export const Page: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    for (const name of ["Colour", "Fonts", "Type sizes", "Type roles", "Corners", "Shadows", "Spacing", "Control heights", "Motion"]) await expect(c.getByRole("heading", { level: 2, name })).toBeInTheDocument()
    // every token of the file has a home on the page
    await expect(UNGROUPED).toEqual([])
    for (const name of ["primary", "font-display", "text-sm", "type-title", "shadow-md", "control-touch", "spacing", "motion-fast"]) await expect(canvasElement.querySelector(`[data-token="${name}"]`)).not.toBeNull()
  },
}
