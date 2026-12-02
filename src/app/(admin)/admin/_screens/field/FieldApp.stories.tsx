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

/** Walk a stop: On my way, Open visit, Mark done (the office's dialog), Charge, then the next visit is one press away (Close opens it, decided Nov 30 2026). */
export const Phone: Story = {
  ...phone,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "On my way" }))
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole("button", { name: "Send and start" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Open visit" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Mark done" }))
    const ui = within(canvasElement.ownerDocument.body)
    await userEvent.click((await ui.findAllByRole("button", { name: "Mark done" })).at(-1)!)
    await userEvent.click(await canvas.findByRole("button", { name: "Charge $95" }))
    await expect(await canvas.findByText("Paid, card")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Close" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "153 Weld County Rd 5" })).toBeInTheDocument()
  },
}

/** One shell, the field's four places (`FIELD_TABS`): My day, Schedule, Messages and the More sheet; "+" and search are in the top bar, not the bar. */
export const TechNavigation: Story = {
  ...phone,
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("navigation", { name: "Main" })
    await expect(within(bar).getAllByRole("link").map((a) => a.textContent)).toEqual(["My day", "Schedule", "Messages"])
    await expect(within(bar).getByRole("button", { name: /More/ })).toBeInTheDocument()
    await userEvent.click(within(bar).getByRole("link", { name: "Schedule" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
    await userEvent.click(within(canvas.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "My day" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument()
  },
}

/** The same walk at laptop width, in one centred column. */
export const Laptop: Story = { ...laptop }
