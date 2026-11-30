import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { FlowShell } from "./FlowShell"
import { StepField } from "./StepField"

// The frame of the booking form: the logo (a link to the site), Close at the top right, one card in a 640px column with a real progress bar (Step 3 of 6), the question, the body and Back and Continue as a pair at the card's foot (fixed to the bottom of a phone).
const meta = {
  title: "Blocks/FlowShell",
  component: FlowShell,
  parameters: { layout: "fullscreen" },
  args: {
    question: "Where is the yard?",
    step: 3,
    total: 6,
    onBack: () => {},
    onNext: () => {},
    children: <p className="text-base text-muted-foreground">The one input for this step goes here.</p>,
  },
} satisfies Meta<typeof FlowShell>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Where is the yard?" })).toBeInTheDocument()
    await expect(canvas.getByRole("link", { name: /Trailhead Lawn & Irrigation, back to the website/ })).toHaveAttribute("href", "/")
    await expect(canvas.getByRole("link", { name: "Close the booking form" })).toHaveAttribute("href", "/")
    await expect(canvas.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Step 3 of 6")
    await expect(canvas.getByRole("button", { name: "Continue" })).toBeEnabled()
  },
}

/** The first step: no Back. */
export const Empty: Story = { args: { step: 1, question: "What can we do for you?" } }

/** Continue is never off for a missing answer and nothing stands above it (Hannah, Nov 25 2026); only the optional legal line can. */
export const WithLegal: Story = {
  args: { question: "Contact", legal: <p className="basis-full text-sm text-muted-foreground">By continuing, you agree to the booking terms.</p> },
}

export const Phone: Story = {
  globals: { viewport: { value: "phone", isRotated: false } },
}

/** The last screen: no button bar. */
export const Done: Story = { args: { done: true, question: "Booked", step: 6 } }

/** Something is wrong with the step: the message sits under its own field (StepField), never in a box at the top of the card (docs/DESIGN.md, "Errors under the field"). */
export const ProblemUnderTheField: Story = {
  args: {
    question: "Service",
    children: (
      <StepField error="Pick a service.">
        <p className="type-body text-muted-foreground">The service cards go here.</p>
      </StepField>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Pick a service.")
    await expect(canvas.queryByText(/before you continue/)).not.toBeInTheDocument()
  },
}

/** Close asks first: it is a button when the flow passes `onClose`. */
export const CloseAsksFirst: Story = {
  args: { onClose: () => {} },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Close the booking form" })).toBeInTheDocument()
  },
}
