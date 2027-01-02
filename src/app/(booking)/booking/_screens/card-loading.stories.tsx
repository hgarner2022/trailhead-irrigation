import { useEffect, useRef, useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, waitFor } from "storybook/test"
import { CardLoading } from "@/app/(booking)/booking/_screens/card-loading"
import { useFrameDrawn } from "@/app/(booking)/booking/_screens/StripeCard"

// The card step while the card form is on its way: grey shapes where the form is about to be, so the step is never an empty box.

const meta: Meta<typeof CardLoading> = {
  title: "Customer/Booking form, card loading",
  component: CardLoading,
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-xl bg-cream p-4">
        <Story />
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof CardLoading>

/** While the session is made. */
export const Loading: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="card-loading"]')).toHaveAttribute("aria-busy", "true")
  },
}

/** A stand-in for Stripe's frame: tall and blank, then its real height once the form is in, as measured on the live form. */
function OverFrame({ after }: { after: number }) {
  const box = useRef<HTMLDivElement>(null)
  const drawn = useFrameDrawn(box)
  const [height, setHeight] = useState(620)
  useEffect(() => {
    const t = setTimeout(() => setHeight(860), after)
    return () => clearTimeout(t)
  }, [after])
  return (
    <div ref={box} data-drawn={drawn || undefined} className="relative overflow-hidden rounded-lg bg-background p-2 shadow-sm">
      <iframe title="Stand-in for Stripe's card form" srcDoc={height === 860 ? "<p style='font:16px sans-serif'>Stripe's card form</p>" : ""} style={{ display: "block", width: "100%", height, border: 0 }} />
      {drawn ? null : <CardLoading className="pointer-events-none absolute inset-0 rounded-none shadow-none" />}
    </div>
  )
}

/** Over Stripe's frame until the frame has drawn its form. */
export const OverStripeFrame: Story = {
  render: () => <OverFrame after={1500} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="card-loading"]')).not.toBeNull()
    await waitFor(() => expect(canvasElement.querySelector('[data-slot="card-loading"]')).toBeNull(), { timeout: 4000 })
  },
}
