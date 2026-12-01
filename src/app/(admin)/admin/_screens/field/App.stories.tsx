import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { NOW, STOPS, TODAY, addPhoto, photo } from "./field-fixture"
import { FieldApp } from "./FieldApp"

// The app's other doors and sheets (Storybook only; nothing is sent): quick create, Book a job, Send a quote, Ryan's Schedule with the people picker (Hannah, Dec 1 2026: the only difference between a tech and Ryan is which schedule they
// see), Customers, More, the Jobs phone list and the Inbox. The walkthrough story in Admin / Tech view / Walkthrough walks a visit; these open each surface directly.

const meta = {
  title: "Admin/Tech view/App",
  component: FieldApp,
  args: { stops: STOPS, day: TODAY, now: minutesAt(NOW), photos: [photo(1)], addPhoto },
} satisfies Meta<typeof FieldApp>
export default meta
type Story = StoryObj<typeof meta>

const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const
const body = (el: HTMLElement) => within(el.ownerDocument.body)

/** "+" in the header opens three rows: Book a job, Send a quote, New customer. */
export const QuickCreate: Story = {
  ...phone,
  args: { startSheet: "menu" },
  play: async ({ canvasElement }) => {
    const b = body(canvasElement)
    for (const name of ["Book a job", "Send a quote", "New customer"]) await expect(await b.findByRole("button", { name })).toBeInTheDocument()
  },
}

/** Book a job: find the customer in one box, pick the service (its price is in the row), the day and time, then "Book and text". */
export const BookAJob: Story = {
  ...phone,
  args: { startSheet: "book", startCustomer: "c1" },
  play: async ({ canvasElement }) => {
    const b = body(canvasElement)
    await expect(await b.findByRole("heading", { name: "Book a job" })).toBeInTheDocument()
    await expect(b.getByRole("button", { name: "Book and text Amy" })).toBeDisabled()
    await userEvent.click(b.getByRole("radio", { name: /Fall blowout/ }))
    await expect(b.getByRole("radio", { name: /Fall blowout/ })).toHaveAttribute("aria-checked", "true")
  },
}

/** Send a quote starts the field quote flow: Customer is step 1 of 4 (see Quote flow). */
export const SendAQuote: Story = {
  ...phone,
  args: { start: { at: "quote" } },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Customer" })).toBeInTheDocument()
  },
}

/** Ryan's Schedule: ONE People button (the admin's PeopleMenu: Me and Everyone shortcuts, a checkbox list); Everyone shows Tech Two's days. A tech's Schedule has no control. */
export const RyanSchedule: Story = {
  ...phone,
  args: { role: "owner", start: { at: "tab", tab: "schedule" } },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: /People/ }))
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole("button", { name: "Everyone" }))
    await userEvent.click(body.getByRole("button", { name: "Done" }))
    await expect(await canvas.findByText("418 Aspen Ct")).toBeInTheDocument()
  },
}
export const TechSchedule: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "schedule" } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: /People/ })).toBeNull()
  },
}

export const Customers: Story = { ...phone, args: { start: { at: "tab", tab: "customers" } } }
export const More: Story = { ...phone, args: { role: "owner", start: { at: "tab", tab: "more" } } }
export const MoreForATech: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "more" } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Settings" })).toBeNull()
    await expect(canvas.getByRole("button", { name: "Jobs" })).toBeInTheDocument()
  },
}
export const Inbox: Story = { ...phone, args: { start: { at: "inbox" } } }

/** The first example of the Everything door tuned for a phone: one search box, one Filter button, short cards with one pill and one line. */
export const JobsPhoneList: Story = {
  ...phone,
  args: { start: { at: "jobs" } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole("button", { name: /Columns|Export/ })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Filter" }))
    await userEvent.click(await body(canvasElement).findByRole("checkbox", { name: "Done" }))
    await userEvent.click(body(canvasElement).getByRole("button", { name: "Done" }))
  },
}
