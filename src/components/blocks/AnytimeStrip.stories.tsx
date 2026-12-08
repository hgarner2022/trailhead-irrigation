import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { AnytimeStrip } from "./AnytimeStrip"
import { WEEK_BLOCKS } from "./scheduler-calendar-fixtures"

// The chips above a column: street, service and length. Empty, one thin line that says Any time.
// No visit of the world has a day and no start any more (Hannah, Dec 3 2026), so the calendar fixtures hold none; these chips are the primitive's own sample, three blocks with their start taken off. The lane is drawn only when a grid is handed such blocks.

const LAPTOP = { viewport: { value: "laptop", isRotated: false } }
const PHONE = { viewport: { value: "phone", isRotated: false } }
const three = WEEK_BLOCKS.slice(0, 3).map((b) => ({ ...b, start: null }))

const meta = {
  title: "Blocks/Scheduler/AnytimeStrip",
  component: AnytimeStrip,
  parameters: { layout: "padded" },
  globals: LAPTOP,
  args: { blocks: three, onSelect: () => {} },
  decorators: [(Story) => <div className="max-w-xl rounded-lg border border-border bg-background p-2"><Story /></div>],
} satisfies Meta<typeof AnytimeStrip>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { name: "Three chips" }
export const Empty: Story = { args: { blocks: [] } }
export const Phone: Story = { globals: PHONE, args: { touch: true } }
