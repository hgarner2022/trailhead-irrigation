import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { NOW, STOPS, TODAY, addPhoto, photo } from "./field-fixture"
import { FieldApp } from "./FieldApp"

// The tech's field view, clickable (Storybook only; nothing is sent). The bottom bar is the tech's whole navigation: Home (My day, the tech's Home)
// and Schedule (the next days). Customers, Jobs, Requests, Quotes, Invoices, Reports and Settings are the office's and are not in it; Sign out stays
// in the account menu. A visit opens from the day and has no bar, only "‹ Today". This two-item bar for a tech was decided Nov 30 2026.

const meta = {
  title: "Admin/Tech view/Walkthrough",
  component: FieldApp,
  args: { stops: STOPS, day: TODAY, now: minutesAt(NOW), photos: [photo(1)], addPhoto },
} satisfies Meta<typeof FieldApp>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const laptop = { globals: { viewport: { value: "laptop", isRotated: false } } } as const

/** Walk a stop: On my way, Open visit, Mark done, Charge, then the next visit is one press away (Open visit, decided Nov 30 2026). */
export const Phone: Story = {
  ...phone,
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "On my way" }))
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole("button", { name: "Send text" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Open visit" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Mark done" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Charge $95" }))
    await expect(await canvas.findByText("Paid, card")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Open visit" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "153 Weld County Rd 5" })).toBeInTheDocument()
  },
}

/** The bar: Home is My day, Schedule is the week; nothing else is the tech's. */
export const TechNavigation: Story = {
  ...phone,
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("navigation", { name: "Main" })
    await expect(within(bar).getAllByRole("button")).toHaveLength(2)
    await userEvent.click(within(bar).getByRole("button", { name: "Schedule" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Schedule" })).toBeInTheDocument()
    await userEvent.click(within(canvas.getByRole("navigation", { name: "Main" })).getByRole("button", { name: "Home" }))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Today" })).toBeInTheDocument()
  },
}

/** The same walk at laptop width, in one centred column. */
export const Laptop: Story = { ...laptop }
