import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Bell } from "lucide-react"
import { expect, fn, userEvent, within } from "storybook/test"
import { FieldAppFrame } from "./FieldAppFrame"
import { FieldHeader } from "./FieldHeader"

// The phone app's frame: the header (Home has More at the left and the Activity bell at the right), the one tab bar, the round "+" and More's sheet. It is a phone column of at most 430 px on any viewport and never draws the office's rail.
const meta = {
  title: "Admin/Tech view/Blocks/FieldAppFrame",
  component: FieldAppFrame,
  parameters: { layout: "fullscreen" },
  args: {
    role: "admin",
    tab: "home",
    messages: 3,
    onTab: fn(),
    onCreate: fn(),
    activity: { count: 4, onOpen: fn() },
    user: { name: "Ryan Garner", initials: "RG" },
    more: { rows: [{ id: "notifications", label: "Notifications", icon: Bell, onSelect: fn() }], onSignOut: fn() },
    children: <FieldHeader title="Good morning, Ryan" line="Thursday, November 12" />,
  },
} satisfies Meta<typeof FieldAppFrame>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

export const Default: Story = {
  ...phone,
  play: async ({ canvas, args, canvasElement }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Good morning, Ryan" })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Create" }))
    await expect(args.onCreate).toHaveBeenCalled()
    await userEvent.click(canvas.getByRole("button", { name: /^Activity/ }))
    await expect(args.activity!.onOpen).toHaveBeenCalled()
    await expect(canvasElement.querySelector('[data-slot="sidebar"]')).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "More" }))
    await expect(await within(canvasElement.ownerDocument.body).findByRole("button", { name: /Notifications/ })).toBeInTheDocument()
  },
}
/** Away from Home the header has no More and no bell, and a screen that pins its own bar (the stop) has no "+". */
export const Schedule: Story = { ...phone, args: { role: "tech", tab: "schedule", onCreate: undefined, children: <FieldHeader title="Schedule" line="Thursday, November 12" /> }, play: async ({ canvas }) => { await expect(canvas.queryByRole("button", { name: "More" })).toBeNull(); await expect(canvas.queryByRole("button", { name: /^Activity/ })).toBeNull(); await expect(canvas.queryByRole("button", { name: "Create" })).toBeNull() } }
/** At a laptop's width the app is still one phone column, centred. */
export const Phone: Story = {
  globals: { viewport: { value: "desktop", isRotated: false } },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector<HTMLElement>('[data-slot="field-app"]')!
    await expect(frame.getBoundingClientRect().width).toBeLessThanOrEqual(430)
  },
}
