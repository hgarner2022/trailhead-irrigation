import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { StepField } from "./StepField"

// A step's problem under its own field (docs/DESIGN.md, "Errors under the field"): the control is outlined, the message is under it in the field's own words, and there is no
// summary box. The words are the booking form's own ("Pick a service.").
const PHONE = { viewport: { value: "phone", isRotated: false } }
const LAPTOP = { viewport: { value: "laptop", isRotated: false } }

const meta = {
  title: "Blocks/StepField",
  component: StepField,
  parameters: { layout: "padded" },
  args: {
    error: "Pick a service.",
    children: <p className="rounded-lg border border-border bg-card p-6 type-body text-muted-foreground">The service cards go here (ServicePicker has no error state of its own).</p>,
  },
  render: (args) => (
    <div className="mx-auto max-w-xl p-2">
      <StepField {...args} />
    </div>
  ),
} satisfies Meta<typeof StepField>
export default meta
type Story = StoryObj<typeof meta>

/** A press of Continue with nothing chosen: outlined, the message under it, marked for the flow's focus rule. */
export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Pick a service.")
    await expect(canvasElement.querySelector("[data-slot=step-field]")).toHaveAttribute("data-invalid", "true")
  },
}

/** Nothing is wrong: no outline and no message. */
export const Empty: Story = {
  args: { error: undefined },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("alert")).not.toBeInTheDocument()
    await expect(canvasElement.querySelector("[data-slot=step-field]")).not.toHaveAttribute("data-invalid")
  },
}

export const Phone: Story = { globals: PHONE }
export const Laptop: Story = { globals: LAPTOP }
