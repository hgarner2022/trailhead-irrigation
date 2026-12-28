import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { PhotoFrame, PhotoGrid } from "./PhotoGrid"

const PHONE = { viewport: { value: "phone", isRotated: false } }
const SRC = "/images/sprinkler-spray-head-lawn.jpg"

const tiles = (ratio: "4/3" | "square", href?: string) =>
  [1, 2, 3, 4, 5].map((n) => (
    <li key={n}>
      <PhotoFrame ratio={ratio} href={href} label={href ? `Open photo ${n}` : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SRC} alt={`Photo ${n} of 5`} />
      </PhotoFrame>
    </li>
  ))

const meta = {
  title: "Blocks/PhotoGrid",
  component: PhotoGrid,
  parameters: { layout: "padded" },
} satisfies Meta<typeof PhotoGrid>
export default meta
type Story = StoryObj<typeof meta>

/** Three across from `sm`, 4 to 3: the booking form's picker and the customer's "What we did". */
export const Default: Story = { render: () => <PhotoGrid aria-label="Photos">{tiles("4/3")}</PhotoGrid> }

/** Four across from `md`, square, each a link that opens the picture: the office's visit photos. */
export const WideSquareLinks: Story = { render: () => <PhotoGrid wide aria-label="Photos">{tiles("square", SRC)}</PhotoGrid> }

/** Two across on a phone. */
export const Phone: Story = { globals: PHONE, render: () => <PhotoGrid aria-label="Photos">{tiles("4/3")}</PhotoGrid> }
