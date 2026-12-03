import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { Briefcase } from "lucide-react"
import { expect, fn, userEvent, within } from "storybook/test"
import { FieldAppFrame } from "./FieldAppFrame"
import { FieldHeader } from "./FieldHeader"

// The phone app's frame: the header (title, search, "+"), the one tab bar and, for Ryan, the More sheet. It is a phone column of at most 430 px on any viewport and never draws the office's rail.
const meta = {
  title: "Admin/Tech view/Blocks/FieldAppFrame",
  component: FieldAppFrame,
  parameters: { layout: "fullscreen" },
  args: {
    role: "admin",
    tab: "schedule",
    needs: 3,
    onTab: fn(),
    onCreate: fn(),
    user: { name: "Ryan", initials: "RG" },
    search: { onSearch: async () => [], onOpen: fn() },
    more: { rows: [{ id: "jobs", label: "Customers", icon: Briefcase, count: 2, onSelect: fn() }] },
    children: <FieldHeader title="Schedule" line="Thursday, November 12" />,
  },
} satisfies Meta<typeof FieldAppFrame>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

export const Default: Story = {
  ...phone,
  play: async ({ canvas, args, canvasElement }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Search" })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Create" }))
    await expect(args.onCreate).toHaveBeenCalled()
    await expect(canvasElement.querySelector('[data-slot="sidebar"]')).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "More" }))
    await expect(await within(canvasElement.ownerDocument.body).findByRole("button", { name: /Customers/ })).toBeInTheDocument()
  },
}
/** A tech: Schedule and Needs action, his account in the header, no More. */
export const Empty: Story = { ...phone, args: { role: "tech", more: undefined, needs: 0 }, play: async ({ canvas }) => { await expect(canvas.queryByRole("button", { name: "More" })).toBeNull(); await expect(canvas.getByRole("button", { name: /Account/ })).toBeInTheDocument() } }
/** At a laptop's width the app is still one phone column, centred. */
export const Phone: Story = {
  globals: { viewport: { value: "desktop", isRotated: false } },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector<HTMLElement>('[data-slot="field-app"]')!
    await expect(frame.getBoundingClientRect().width).toBeLessThanOrEqual(430)
  },
}
