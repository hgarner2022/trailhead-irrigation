import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { NOW, STOPS, TODAY, addPhoto, photo } from "./field-fixture"
import { FieldApp } from "./FieldApp"

// The app, clickable (Storybook only; nothing is sent). Four tabs, the same for a tech and for Ryan: My day, Schedule, Customers, More; "+" in the header opens quick create. A visit opens from the day and has the sticky action
// bar, no tabs, and "‹ Today" (docs/plans/2026-12-01-field-app-design.md).

const meta = {
  title: "Admin/Tech view/Walkthrough",
  component: FieldApp,
  args: { stops: STOPS, day: TODAY, now: minutesAt(NOW), photos: [photo(1)], addPhoto },
} satisfies Meta<typeof FieldApp>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

/** The hot path is FOUR presses a stop (decided Dec 2 2026, was seven): On my way (it texts at once and opens the stop; the Undo line is at the bottom), Mark complete (no dialog), Charge $115, then Next. The play counts them. */
export const Phone: Story = {
  ...phone,
  play: async ({ canvas, canvasElement }) => {
    let presses = 0
    const press = async (name: string | RegExp) => (presses++, userEvent.click(await canvas.findByRole("button", { name })))
    await press("On my way")
    await expect(await within(canvasElement.ownerDocument.body).findByText(/Texted Christopher\./)).toBeInTheDocument()
    await press("Mark complete")
    await press("Charge $115")
    await expect(await canvas.findByText("$115 paid")).toBeInTheDocument()
    await expect(canvas.getByText("Card. Receipt texted to Christopher.")).toBeInTheDocument()
    // once a payment exists Undo complete is refused, so the toast that offered it is gone
    await expect(within(canvasElement.ownerDocument.body).queryByRole("button", { name: "Undo" })).toBeNull()
    await press("Next visit: 153 Weld County Rd 5")
    await expect(await canvas.findByRole("heading", { level: 1, name: "153 Weld County Rd 5" })).toBeInTheDocument()
    await expect(presses).toBe(4)
  },
}

/** One shell, the decided bar (`fieldTabSpec`): Home, Schedule, Search, Messages; Schedule opens on today and "Today" in the day strip snaps back from any day. */
export const TechNavigation: Story = {
  ...phone,
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("navigation", { name: "Main" })
    await expect(within(bar).getAllByRole("button")).toHaveLength(4)
    await userEvent.click(within(bar).getByRole("button", { name: /Messages/ }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Messages" })).toBeInTheDocument()
    await userEvent.click(within(canvas.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Schedule" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
    await expect(canvas.getByText("Next visit")).toBeInTheDocument()
  },
}

/** The same walk at laptop width, in one centred column. */
export const Laptop: Story = { ...laptop }
