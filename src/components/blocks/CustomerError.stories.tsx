import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, fn } from "storybook/test"
import { CustomerError } from "./CustomerError"

// A customer's page that broke on our side: the compass drawing, "Something went wrong", Try again, Text Ryan and Call Ryan (the title approved Nov 30 2026). At 375 and 1280.
const meta = {
  title: "Blocks/CustomerError",
  component: CustomerError,
  parameters: { layout: "fullscreen" },
  args: { onRetry: fn() },
  decorators: [(Story) => <main className="mx-auto max-w-xl container-padding-x py-10"><Story /></main>],
} satisfies Meta<typeof CustomerError>
export default meta
type Story = StoryObj<typeof meta>

const check: Story["play"] = async ({ canvas, userEvent, args }) => {
  await expect(canvas.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument()
  await expect(canvas.getByRole("link", { name: /Call Ryan/ })).toHaveAttribute("href", "tel:9706927270")
  await userEvent.click(canvas.getByRole("button", { name: "Try again" }))
  await expect(args.onRetry).toHaveBeenCalled()
}

export const Phone: Story = { globals: { viewport: { value: "phone", isRotated: false } }, play: check }
export const Laptop: Story = { globals: { viewport: { value: "laptop", isRotated: false } }, play: check }
