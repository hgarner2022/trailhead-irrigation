import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { AdminErrorState } from "./AdminErrorState"

const meta = {
  title: "Blocks/Admin error pages",
  component: AdminErrorState,
  parameters: { layout: "padded" },
} satisfies Meta<typeof AdminErrorState>
export default meta
type Story = StoryObj<typeof meta>

/** A screen that failed to read its data: one line and Try again. */
export const LoadFailed: Story = {
  args: { kind: "error", onRetry: () => {} },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("This page could not load.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Try again" })).toBeInTheDocument()
  },
}

/** An address that is not a page: one line and Back to Home. */
export const NotFound: Story = {
  args: { kind: "not-found" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("That page is not here.")).toBeInTheDocument()
    await expect(canvas.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/admin")
  },
}

export const LoadFailedPhone: Story = { ...LoadFailed, globals: { viewport: { value: "phone", isRotated: false } } }
export const LoadFailedLaptop: Story = { ...LoadFailed, globals: { viewport: { value: "laptop", isRotated: false } } }
export const NotFoundPhone: Story = { ...NotFound, globals: { viewport: { value: "phone", isRotated: false } } }
