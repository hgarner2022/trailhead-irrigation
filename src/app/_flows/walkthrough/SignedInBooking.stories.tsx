import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { CustomerPhone } from "./CustomerPhone"

// The signed-in customer's short booking in the walk (Hannah, Dec 1 2026): the empty Home offers services; a tap on a service card opens the booking with it chosen, on Day. "Book a visit" opens it on
// Service. The first-time customer's full path is the Book a visit step's "First time" situation. Hidden from the sidebar; the Walkthrough loads the phone.
const meta = { title: "Customer/Signed-in booking walk", component: CustomerPhone, tags: ["!dev", "!autodocs"], parameters: { layout: "fullscreen" } } satisfies Meta<typeof CustomerPhone>
export default meta
type Story = StoryObj<typeof meta>
const phone = { viewport: { value: "phone", isRotated: false } }
const laptop = { viewport: { value: "laptop", isRotated: false } }
const where = (el: HTMLElement) => el.querySelector("[data-slot=flow-screen]")?.getAttribute("data-where")

const play: Story["play"] = async ({ canvasElement }) => {
  const c = within(canvasElement)
  window.postMessage({ walk: "cmd", cmd: "go", step: "empty" }, "*")
  await userEvent.click(await c.findByRole("link", { name: /^Spring turn-on/ }))
  await waitFor(() => expect(where(canvasElement)).toBe("book"))
  await expect(await c.findByRole("heading", { name: "Day" })).toBeInTheDocument()
  await userEvent.click((await c.findAllByRole("radio", { name: /\d:\d\d [ap]m/ }))[0]!)
  await userEvent.click(await c.findByRole("button", { name: "Continue" }))
  await userEvent.click(await c.findByRole("button", { name: "Confirm and book" }))
  await expect(await c.findByRole("article", { name: /booked/ })).toBeInTheDocument()
}

/** From Home: tap a service card, pick a time, confirm. */
export const FromHomePhone: Story = { name: "From Home, phone", globals: phone, render: () => <CustomerPhone start="empty" />, play }
export const FromHomeLaptop: Story = { name: "From Home, laptop", globals: laptop, render: () => <CustomerPhone start="empty" />, play }

/** The Book a visit button opens on Service. */
export const BookAVisit: Story = {
  name: "Book a visit",
  globals: phone,
  render: () => <CustomerPhone start="empty" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement)
    await userEvent.click(await c.findByRole("link", { name: "Book a visit" }))
    await expect(await c.findByRole("heading", { name: "Service" })).toBeInTheDocument()
    await expect(c.queryByRole("combobox", { name: "Street address" })).toBeNull()
  },
}
