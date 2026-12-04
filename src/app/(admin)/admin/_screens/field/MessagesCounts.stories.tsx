import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { minutesAt } from "./field-model"
import { NOW, RYAN_STOPS, STOPS, TODAY, addPhoto, photo } from "./field-fixture"
import { FieldApp } from "./FieldApp"

// A customer's text that waits is shown in THREE places with ONE count (Hannah, Dec 4 2026): the red number on the Messages tab, a Customers row on Home's Needs action ("Nick Larson texted: Gate will be unlocked.", the
// backend's words) and a row of the Activity bell's Today. Opening the thread clears all three. Ryan reads every conversation; a tech only the customers on their own visits. The replies are sample data.
const meta = { title: "Admin/Tech view/Messages, one count", component: FieldApp, args: { stops: STOPS, day: TODAY, now: minutesAt(NOW), photos: [photo(1)], addPhoto } } satisfies Meta<typeof FieldApp>
export default meta
type Story = StoryObj<typeof meta>
const phone = { globals: { viewport: { value: "phone", isRotated: false } } } as const

const tab = (el: HTMLElement) => Number(el.querySelector("[data-slot=tab-count] [aria-hidden]")?.textContent ?? 0)
const texted = (c: ReturnType<typeof within>) => c.queryAllByText(/ texted: /).length

/** Opens Home's Needs action, Customers, and counts the replies there. */
async function onHome(canvas: ReturnType<typeof within>, el: HTMLElement) {
  await userEvent.click(within(el.querySelector("[data-slot=field-tabbar]") as HTMLElement).getByRole("button", { name: /Home/ }))
  await userEvent.click(await canvas.findByRole("button", { name: /Customers/ }))
  return texted(within(await canvas.findByRole("region", { name: "Customers" })))
}
async function onBell(canvas: ReturnType<typeof within>, el: HTMLElement) {
  await userEvent.click(within(el.querySelector("[data-slot=field-tabbar]") as HTMLElement).getByRole("button", { name: /Home/ }))
  await userEvent.click(await canvas.findByRole("button", { name: /^Activity/ }))
  await canvas.findByRole("heading", { level: 1, name: "Activity" })
  return texted(canvas)
}

/** Ryan: three conversations wait (Nick, Josh, and a number no customer has). The tab, Home and the bell say 3; reading Josh's makes all three say 2. */
export const OneCountForRyan: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "tab", tab: "messages" } },
  play: async ({ canvas, canvasElement }) => {
    await waitFor(() => expect(tab(canvasElement)).toBe(3))
    await expect(await onHome(canvas, canvasElement)).toBe(3)
    await expect(await onBell(canvas, canvasElement)).toBe(3)
    await expect(canvas.getByText("Josh Keller texted: Can you come after 5? Nobody is home until then.")).toBeInTheDocument()
    await userEvent.click(canvas.getByText("Josh Keller texted: Can you come after 5? Nobody is home until then."))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Josh Keller" })).toBeInTheDocument()
    await waitFor(() => expect(tab(canvasElement)).toBe(2))
    await expect(await onHome(canvas, canvasElement)).toBe(2)
    await expect(await onBell(canvas, canvasElement)).toBe(2)
  },
}

/** Aaron: only Nick, whose visit he has. One everywhere, and none after he reads it. */
export const OneCountForATech: Story = {
  ...phone,
  args: { start: { at: "tab", tab: "messages" } },
  play: async ({ canvas, canvasElement }) => {
    await waitFor(() => expect(tab(canvasElement)).toBe(1))
    await expect(await onHome(canvas, canvasElement)).toBe(1)
    await expect(await onBell(canvas, canvasElement)).toBe(1)
    await expect(canvas.queryByText(/Josh Keller texted/)).toBeNull()
    await userEvent.click(canvas.getByText("Nick Larson texted: Gate will be unlocked."))
    await expect(await canvas.findByRole("heading", { level: 1, name: "Nick Larson" })).toBeInTheDocument()
    await waitFor(() => expect(tab(canvasElement)).toBe(0))
    await expect(await onBell(canvas, canvasElement)).toBe(0)
  },
}

/** Marking a thread unread brings its three places back. */
export const MarkAsUnreadBringsItBack: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "thread", id: "c19" } },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "More" }))
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole("button", { name: "Mark as unread" }))
    await waitFor(() => expect(tab(canvasElement)).toBe(4))
    await expect(await onHome(canvas, canvasElement)).toBe(4)
  },
}

/** A number no customer has, in the app: titled Unknown with the number under it, no reply box, and New customer opens the app's own sheet with the number already in it. */
export const UnknownNumberNewCustomer: Story = {
  ...phone,
  args: { role: "admin", stops: RYAN_STOPS, start: { at: "thread", id: "unknown-1" } },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Unknown" })).toBeInTheDocument()
    await expect(canvas.getByRole("link", { name: "(970) 555-0177" })).toBeInTheDocument()
    await expect(canvas.queryByRole("textbox")).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "New customer" }))
    await expect(await within(canvasElement.ownerDocument.body).findByDisplayValue("(970) 555-0177")).toBeInTheDocument()
  },
}

/** Ryan's Needs action, Customers: one row per waiting text, the backend's words. */
export const HomeRowsForRyan: Story = { ...phone, args: { role: "admin", stops: RYAN_STOPS, start: { at: "needs", kind: "Customers" } } }
/** The Activity bell: the same rows at the top of Today. */
export const ActivityRowsForRyan: Story = { ...phone, args: { role: "admin", stops: RYAN_STOPS, start: { at: "activity" } } }
