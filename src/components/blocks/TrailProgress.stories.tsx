import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent } from "storybook/test"
import { FlowShell } from "./FlowShell"
import { TrailProgress } from "./TrailProgress"

// The step bar as a trail: a waypoint per step climbing to a summit, the walked stretch in orange, a small dog that trots
// the curve when the step changes and the sun coming up behind the peak. For review (Hannah, Dec 31 2026); the live
// booking form still draws the plain bar.
const meta = {
  title: "Blocks/TrailProgress",
  component: TrailProgress,
  args: { step: 2, total: 7 },
  decorators: [(Story) => <div className="mx-auto w-full max-w-(--page-form) bg-background p-4">{Story()}</div>],
} satisfies Meta<typeof TrailProgress>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar", { name: "Booking progress" })).toHaveAttribute("aria-valuetext", "Step 2 of 7")
  },
}

export const FirstStep: Story = { args: { step: 1 } }

/** The last step: the dog is on the summit, the sun is up and its rays are out. */
export const Summit: Story = { args: { step: 7 } }

/** Six steps, as a booking that opens on its service. */
export const SixSteps: Story = { args: { step: 4, total: 6 } }

function Walk({ total }: { total: number }) {
  const [step, setStep] = useState(2)
  const names = ["Address", "Service", "Details", "Day and time", "Contact", "Card", "Review"]
  return (
    <FlowShell question={names[step - 1] ?? "Review"} step={step} total={total} progress="trail" onBack={() => setStep((s) => Math.max(1, s - 1))} onNext={() => setStep((s) => Math.min(total, s + 1))}>
      <p className="type-body text-muted-foreground">Press Continue and Back to walk the trail.</p>
    </FlowShell>
  )
}

/** In the booking form's own frame: Continue and Back walk the dog along the trail. */
export const InTheBookingForm: Story = {
  parameters: { layout: "fullscreen" },
  decorators: [(Story) => Story()],
  render: () => <Walk total={7} />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(canvas.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Step 3 of 7")
    await expect(canvas.queryByText("Step 3 of 7")).not.toBeInTheDocument()
  },
}

export const InTheBookingFormPhone: Story = {
  ...InTheBookingForm,
  globals: { viewport: { value: "phone", isRotated: false } },
}
